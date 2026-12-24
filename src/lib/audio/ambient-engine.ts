import type { AmbientChannelId } from "@/lib/constants/atmosphere";

interface ChannelNodes {
  gain: GainNode;
  cleanup: () => void;
}

/**
 * Procedural Web Audio synthesizer for study ambient sounds + Pomodoro chime.
 * Zero external audio assets required; starts lazily on user interaction.
 */
class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private channels = new Map<AmbientChannelId, ChannelNodes>();
  private noiseBuffer: AudioBuffer | null = null;
  private brownBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private getBrownNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.brownBuffer) return this.brownBuffer;
    const length = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = Math.max(-1, Math.min(1, lastOut * 3.2));
    }
    this.brownBuffer = buffer;
    return buffer;
  }

  private createChannel(id: AmbientChannelId): ChannelNodes | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return null;

    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.masterGain);

    const stoppables: { stop: () => void }[] = [];
    let intervalId: number | null = null;

    if (id === "white") {
      const src = ctx.createBufferSource();
      src.buffer = this.getWhiteNoiseBuffer(ctx);
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 3200;

      const trim = ctx.createGain();
      trim.gain.value = 0.14;

      src.connect(filter);
      filter.connect(trim);
      trim.connect(gain);
      src.start();
      stoppables.push(src);
    } else if (id === "brown") {
      const src = ctx.createBufferSource();
      src.buffer = this.getBrownNoiseBuffer(ctx);
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 480;

      const trim = ctx.createGain();
      trim.gain.value = 0.32;

      src.connect(filter);
      filter.connect(trim);
      trim.connect(gain);
      src.start();
      stoppables.push(src);
    } else if (id === "rain") {
      const src = ctx.createBufferSource();
      src.buffer = this.getWhiteNoiseBuffer(ctx);
      src.loop = true;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.value = 1150;
      bandpass.Q.value = 0.65;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 2600;

      const trim = ctx.createGain();
      trim.gain.value = 0.28;

      src.connect(bandpass);
      bandpass.connect(lowpass);
      lowpass.connect(trim);
      trim.connect(gain);
      src.start();
      stoppables.push(src);
    } else if (id === "wind") {
      const src = ctx.createBufferSource();
      src.buffer = this.getBrownNoiseBuffer(ctx);
      src.loop = true;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.value = 340;
      bandpass.Q.value = 2.4;

      const lfo = ctx.createOscillator();
      lfo.type = "sine";
      lfo.frequency.value = 0.14;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 130;
      lfo.connect(lfoGain);
      lfoGain.connect(bandpass.frequency);

      const trim = ctx.createGain();
      trim.gain.value = 0.35;

      src.connect(bandpass);
      bandpass.connect(trim);
      trim.connect(gain);
      src.start();
      lfo.start();
      stoppables.push(src, lfo);
    } else if (id === "fireplace") {
      const src = ctx.createBufferSource();
      src.buffer = this.getBrownNoiseBuffer(ctx);
      src.loop = true;

      const low = ctx.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 240;

      const trim = ctx.createGain();
      trim.gain.value = 0.35;

      src.connect(low);
      low.connect(trim);
      trim.connect(gain);
      src.start();
      stoppables.push(src);

      // Gentle random wood crackles
      intervalId = window.setInterval(() => {
        if (!this.ctx || gain.gain.value < 0.02 || document.hidden) return;
        if (Math.random() > 0.42) return;
        const now = this.ctx.currentTime;
        const popSrc = this.ctx.createBufferSource();
        popSrc.buffer = this.getWhiteNoiseBuffer(this.ctx);
        const hp = this.ctx.createBiquadFilter();
        hp.type = "bandpass";
        hp.frequency.value = 1800 + Math.random() * 2200;
        hp.Q.value = 3;
        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(0.18 + Math.random() * 0.14, now + 0.006);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

        popSrc.connect(hp);
        hp.connect(env);
        env.connect(gain);
        popSrc.start(now);
        popSrc.stop(now + 0.055);
      }, 280);
    }

    const node: ChannelNodes = {
      gain,
      cleanup: () => {
        if (intervalId !== null) window.clearInterval(intervalId);
        for (const s of stoppables) {
          try {
            s.stop();
          } catch {
            // ignore
          }
        }
        try {
          gain.disconnect();
        } catch {
          // ignore
        }
      },
    };
    this.channels.set(id, node);
    return node;
  }

  public syncVolumes(
    volumes: Record<AmbientChannelId, number>,
    enabled: boolean
  ) {
    const anyActive =
      enabled && Object.values(volumes).some((v) => v > 0.005);

    if (!anyActive && !this.ctx) {
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    (Object.keys(volumes) as AmbientChannelId[]).forEach((id) => {
      const target = enabled ? Math.max(0, Math.min(1, volumes[id])) : 0;
      let ch = this.channels.get(id);
      if (target > 0.005 && !ch) {
        ch = this.createChannel(id) ?? undefined;
      }
      if (ch) {
        ch.gain.gain.cancelScheduledValues(now);
        ch.gain.gain.setTargetAtTime(target, now, 0.08);
      }
    });
  }

  public playChime(kind: "work_done" | "break_done" = "work_done") {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes =
      kind === "work_done"
        ? [523.25, 659.25, 783.99, 1046.5] // C5 E5 G5 C6
        : [587.33, 659.25, 880.0]; // D5 E5 A5

    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.16);
      gain.gain.linearRampToValueAtTime(0.14, now + idx * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.95);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 1.0);
    });
  }

  public dispose() {
    this.channels.forEach((ch) => ch.cleanup());
    this.channels.clear();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

export const ambientEngine = new AmbientSoundEngine();
