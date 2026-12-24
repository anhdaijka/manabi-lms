"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import { RichFuriganaMarkdown } from "@/components/shared/rich-furigana-markdown";
import { cn } from "@/lib/utils";

interface AudioPlayerProps {
  src: string;
  title?: string;
  transcript?: string;
  className?: string;
}

const SPEEDS = [0.75, 1, 1.25];

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function AudioPlayer({
  src,
  title,
  transcript,
  className,
}: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
    } else {
      void audio.play();
    }
  }

  function skip(delta: number) {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(
      0,
      Math.min(audio.duration || 0, audio.currentTime + delta)
    );
  }

  function handleSeek(e: React.ChangeEvent<HTMLInputElement>) {
    const audio = audioRef.current;
    if (!audio) return;
    const next = Number(e.target.value);
    audio.currentTime = next;
    setCurrentTime(next);
  }

  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card p-4 shadow-xs space-y-3",
        className
      )}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
      />

      {title && (
        <p className="text-sm font-semibold text-foreground">{title}</p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? "Tạm dừng" : "Phát"}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
        >
          {isPlaying ? (
            <Pause className="h-5 w-5" />
          ) : (
            <Play className="h-5 w-5 ml-0.5" />
          )}
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => skip(-5)}
            aria-label="Lùi 5 giây"
            className="inline-flex h-10 items-center gap-1 rounded-lg border border-border px-2 text-xs font-medium text-muted-foreground hover:bg-muted/70"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            5s
          </button>
          <button
            type="button"
            onClick={() => skip(5)}
            aria-label="Tua 5 giây"
            className="inline-flex h-10 items-center gap-1 rounded-lg border border-border px-2 text-xs font-medium text-muted-foreground hover:bg-muted/70"
          >
            5s
            <RotateCw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex-1 min-w-[140px] flex items-center gap-2">
          <span className="text-xs font-mono text-muted-foreground w-10 text-right">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={currentTime}
            onChange={handleSeek}
            aria-label="Thanh tiến độ audio"
            className="flex-1 accent-emerald-600 h-2 cursor-pointer"
          />
          <span className="text-xs font-mono text-muted-foreground w-10">
            {formatTime(duration)}
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-0.5">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              className={cn(
                "rounded-md px-2 py-1 text-xs font-medium transition-colors min-h-8",
                speed === s
                  ? "bg-card text-emerald-700 dark:text-emerald-300 shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>

      {transcript && transcript.trim().length > 0 && (
        <div className="border-t border-border/70 pt-2">
          <button
            type="button"
            onClick={() => setShowTranscript((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 min-h-9"
          >
            {showTranscript ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
            {showTranscript ? "Ẩn lời thoại (Transcript)" : "Xem lời thoại (Transcript)"}
          </button>
          {showTranscript && (
            <div className="mt-2 rounded-lg bg-muted/50 p-3.5 border border-border/70">
              <RichFuriganaMarkdown markdown={transcript} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
