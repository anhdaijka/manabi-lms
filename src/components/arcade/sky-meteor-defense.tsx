"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  Flame,
  Heart,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  Volume2,
  Zap,
} from "lucide-react";
import {
  buildRuneCraftingChallenge,
  type GameVocabItem,
} from "@/lib/games/curriculum-extractor";
import { PIXEL_ART_ASSETS } from "@/lib/constants/mascots";
import { ambientEngine } from "@/lib/audio/ambient-engine";
import { speakText } from "@/lib/audio/tts";
import type { SubjectType, TtsLang } from "@/lib/schemas/contracts";
import {
  useStudyAtmosphere,
  type AwardXpResult,
} from "@/components/atmosphere/study-atmosphere-provider";
import { PixelPet } from "@/components/atmosphere/pixel-pet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface SkyMeteorDefenseProps {
  pool: GameVocabItem[];
  onExit: () => void;
}

interface MeteorEntity {
  uid: number;
  item: GameVocabItem;
  x: number; // normalized 0.14..0.86
  y: number; // normalized 0.04..0.84
  speed: number;
  radius: number;
}

interface LaserEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  color: string;
}

interface ParticleEffect {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

function subjectToTtsLang(subject: SubjectType): TtsLang {
  switch (subject) {
    case "japanese":
      return "ja-JP";
    case "chinese":
      return "zh-CN";
    case "korean":
      return "ko-KR";
    case "english":
      return "en-US";
    default:
      return "vi-VN";
  }
}

const TOTAL_METEORS_TO_WIN = 12;

export function SkyMeteorDefense({ pool, onExit }: SkyMeteorDefenseProps) {
  const {
    selectedPetId,
    activeMascot,
    petStage,
    activePetAccessory,
    awardXp,
    triggerPetReaction,
    dailyGameXpUsed,
    dailyGameXpCap,
  } = useStudyAtmosphere();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const meteorsRef = useRef<MeteorEntity[]>([]);
  const lasersRef = useRef<LaserEffect[]>([]);
  const particlesRef = useRef<ParticleEffect[]>([]);
  const popupsRef = useRef<FloatingPopup[]>([]);
  const uidRef = useRef(1);
  const spawnTimerRef = useRef(0);
  const freezeUntilRef = useRef(0);
  const slowUntilRef = useRef(0);
  const shieldActiveRef = useRef(false);
  const spawnedCountRef = useRef(0);
  const poolIndexRef = useRef(0);
  const lockedUidRef = useRef<number | null>(null);
  const runningRef = useRef(true);

  const [gameState, setGameState] = useState<"playing" | "victory" | "gameover">(
    "playing"
  );
  const [hearts, setHearts] = useState(5);
  const [shieldActive, setShieldActive] = useState(false);
  const [destroyedCount, setDestroyedCount] = useState(0);
  const [unchartedHits, setUnchartedHits] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [fever, setFever] = useState(0);
  const [lockedMeteor, setLockedMeteor] = useState<MeteorEntity | null>(null);
  const [selectedTileIds, setSelectedTileIds] = useState<string[]>([]);
  const [typedInput, setTypedInput] = useState("");
  const [shakeError, setShakeError] = useState(false);
  const [frostActive, setFrostActive] = useState(false);
  const [xpReward, setXpReward] = useState<AwardXpResult | null>(null);

  const [shuffledPool] = useState(() => {
    const arr = pool.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  });

  const activeChallenge = useMemo(() => {
    if (!lockedMeteor) return null;
    return buildRuneCraftingChallenge(lockedMeteor.item, shuffledPool);
  }, [lockedMeteor, shuffledPool]);

  const pickNextItem = useCallback((): GameVocabItem => {
    const item = shuffledPool[poolIndexRef.current % shuffledPool.length];
    poolIndexRef.current += 1;
    return item;
  }, [shuffledPool]);

  const spawnMeteor = useCallback(() => {
    if (spawnedCountRef.current >= TOTAL_METEORS_TO_WIN) return;
    const item = pickNextItem();
    const uid = uidRef.current++;
    spawnedCountRef.current += 1;
    const baseSpeed =
      item.masteryTier === "uncharted"
        ? 0.045
        : item.masteryTier === "current"
          ? 0.052
          : 0.056;
    const entity: MeteorEntity = {
      uid,
      item,
      x: 0.16 + Math.random() * 0.68,
      y: 0.06,
      speed: baseSpeed + Math.min(0.025, spawnedCountRef.current * 0.0018),
      radius: item.masteryTier === "uncharted" ? 28 : 24,
    };
    meteorsRef.current.push(entity);
    if (!lockedUidRef.current) {
      lockedUidRef.current = entity.uid;
      setLockedMeteor(entity);
      setSelectedTileIds([]);
      setTypedInput("");
    }
  }, [pickNextItem]);

  const spawnExplosion = useCallback(
    (nx: number, ny: number, color: string, label: string) => {
      for (let i = 0; i < 18; i += 1) {
        const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.3;
        const spd = 0.08 + Math.random() * 0.22;
        particlesRef.current.push({
          x: nx,
          y: ny,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          size: 4 + Math.floor(Math.random() * 4),
          color: i % 3 === 0 ? "#FEF08A" : color,
          life: 1,
        });
      }
      lasersRef.current.push({
        x1: 0.5,
        y1: 0.9,
        x2: nx,
        y2: ny,
        life: 1,
        color,
      });
      popupsRef.current.push({
        x: nx,
        y: ny - 0.04,
        text: label,
        color,
        life: 1,
      });
    },
    []
  );

  const finishMatch = useCallback(
    (outcome: "victory" | "gameover", finalScore: number, cleared: number, unchartedCount: number) => {
      if (!runningRef.current) return;
      runningRef.current = false;
      setGameState(outcome);
      if (outcome === "victory") {
        ambientEngine.playGameFx("victory");
      } else {
        ambientEngine.playGameFx("miss");
      }
      const baseXp =
        outcome === "victory"
          ? 28 + Math.min(18, Math.round(unchartedCount * 5))
          : Math.max(10, Math.round(cleared * 2.2));
      void awardXp("minigame_defense", baseXp, {
        score: finalScore,
        reason:
          outcome === "victory"
            ? `Phá tan mưa sao băng cùng ${activeMascot.name}!`
            : `Hoàn thành lượt luyện tập Phòng Thủ Sao Băng!`,
        metadata: { cleared, unchartedCount, outcome },
      }).then((res) => {
        setXpReward(res);
      });
    },
    [awardXp, activeMascot.name]
  );

  const destroyMeteor = useCallback(
    (targetUid: number, viaUltimate = false) => {
      const idx = meteorsRef.current.findIndex((m) => m.uid === targetUid);
      if (idx === -1) return;
      const target = meteorsRef.current[idx];
      meteorsRef.current.splice(idx, 1);

      const color =
        target.item.masteryTier === "uncharted"
          ? "#FACC15"
          : target.item.masteryTier === "current"
            ? "#38BDF8"
            : "#34D399";

      const nextCombo = combo + 1;
      const points = Math.round(
        100 * target.item.xpMultiplier * (1 + Math.min(nextCombo, 6) * 0.15)
      );
      const nextScore = score + points;
      const nextDestroyed = destroyedCount + 1;
      const nextUncharted =
        unchartedHits + (target.item.masteryTier === "uncharted" ? 1 : 0);

      const label =
        target.item.masteryTier === "uncharted"
          ? `+${points} ★x1.8`
          : `+${points}`;

      spawnExplosion(target.x, target.y, color, label);
      ambientEngine.playGameFx(
        target.item.masteryTier === "uncharted" ? "crit" : "hit"
      );
      if (!viaUltimate) {
        speakText(target.item.term, subjectToTtsLang(target.item.subjectType));
      }

      setScore(nextScore);
      setCombo(nextCombo);
      setDestroyedCount(nextDestroyed);
      setUnchartedHits(nextUncharted);
      if (!viaUltimate) {
        setFever((f) => Math.min(100, f + 22));
      }

      // Auto-lock next lowest meteor
      if (meteorsRef.current.length > 0) {
        const lowest = meteorsRef.current.reduce((a, b) =>
          b.y > a.y ? b : a
        );
        lockedUidRef.current = lowest.uid;
        setLockedMeteor({ ...lowest });
      } else {
        lockedUidRef.current = null;
        setLockedMeteor(null);
      }
      setSelectedTileIds([]);
      setTypedInput("");

      if (nextDestroyed >= TOTAL_METEORS_TO_WIN) {
        finishMatch("victory", nextScore, nextDestroyed, nextUncharted);
      } else if (
        meteorsRef.current.length === 0 &&
        spawnedCountRef.current < TOTAL_METEORS_TO_WIN
      ) {
        spawnMeteor();
      }
    },
    [
      combo,
      score,
      destroyedCount,
      unchartedHits,
      spawnExplosion,
      finishMatch,
      spawnMeteor,
    ]
  );

  // Reset / start match
  const resetMatch = useCallback(() => {
    meteorsRef.current = [];
    lasersRef.current = [];
    particlesRef.current = [];
    popupsRef.current = [];
    spawnedCountRef.current = 0;
    spawnTimerRef.current = 0;
    freezeUntilRef.current = 0;
    slowUntilRef.current = 0;
    shieldActiveRef.current = false;
    lockedUidRef.current = null;
    runningRef.current = true;

    setGameState("playing");
    setHearts(5);
    setShieldActive(false);
    setDestroyedCount(0);
    setUnchartedHits(0);
    setScore(0);
    setCombo(0);
    setFever(0);
    setLockedMeteor(null);
    setSelectedTileIds([]);
    setTypedInput("");
    setFrostActive(false);
    setXpReward(null);

    spawnMeteor();
  }, [spawnMeteor]);

  // Spawn initial meteor on mount
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (meteorsRef.current.length === 0 && runningRef.current) {
        spawnMeteor();
      }
    }, 120);
    return () => window.clearTimeout(t);
  }, [spawnMeteor]);

  // Main 60fps HTML5 Canvas Loop
  useEffect(() => {
    let animId = 0;
    let lastTime = performance.now();

    function frame(now: number) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.max(300, Math.round(rect.width));
        const h = Math.max(240, Math.round(rect.height));

        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }

        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, w, h);

          const isFrozen = now < freezeUntilRef.current;
          const isSlowed = now < slowUntilRef.current;

          if (runningRef.current) {
            // Spawn cadence
            spawnTimerRef.current += dt;
            const maxConcurrent = 3;
            if (
              spawnTimerRef.current >= 3.3 &&
              meteorsRef.current.length < maxConcurrent &&
              spawnedCountRef.current < TOTAL_METEORS_TO_WIN
            ) {
              spawnTimerRef.current = 0;
              spawnMeteor();
            }

            // Advance meteors
            const speedMult = isFrozen ? 0.04 : isSlowed ? 0.45 : 1;
            const escaped: MeteorEntity[] = [];
            for (const m of meteorsRef.current) {
              m.y += m.speed * speedMult * dt;
              if (m.y >= 0.86) {
                escaped.push(m);
              }
            }

            if (escaped.length > 0) {
              for (const esc of escaped) {
                const i = meteorsRef.current.findIndex(
                  (x) => x.uid === esc.uid
                );
                if (i !== -1) meteorsRef.current.splice(i, 1);

                if (shieldActiveRef.current) {
                  shieldActiveRef.current = false;
                  setShieldActive(false);
                  ambientEngine.playGameFx("combo");
                  popupsRef.current.push({
                    x: esc.x,
                    y: 0.82,
                    text: "LÁ CHẮN!",
                    color: "#34D399",
                    life: 1,
                  });
                } else {
                  ambientEngine.playGameFx("miss");
                  setCombo(0);
                  popupsRef.current.push({
                    x: esc.x,
                    y: 0.82,
                    text: "-1 ❤️",
                    color: "#FB7185",
                    life: 1,
                  });
                  setHearts((prev) => {
                    const next = Math.max(0, prev - 1);
                    if (next <= 0) {
                      finishMatch(
                        "gameover",
                        score,
                        destroyedCount,
                        unchartedHits
                      );
                    }
                    return next;
                  });
                }

                if (lockedUidRef.current === esc.uid) {
                  if (meteorsRef.current.length > 0) {
                    const lowest = meteorsRef.current.reduce((a, b) =>
                      b.y > a.y ? b : a
                    );
                    lockedUidRef.current = lowest.uid;
                    setLockedMeteor({ ...lowest });
                  } else {
                    lockedUidRef.current = null;
                    setLockedMeteor(null);
                  }
                  setSelectedTileIds([]);
                  setTypedInput("");
                }

                // Re-spawn replacement meteor so wave can still complete
                if (
                  spawnedCountRef.current < TOTAL_METEORS_TO_WIN &&
                  meteorsRef.current.length === 0 &&
                  runningRef.current
                ) {
                  spawnMeteor();
                } else if (
                  spawnedCountRef.current >= TOTAL_METEORS_TO_WIN &&
                  meteorsRef.current.length === 0 &&
                  runningRef.current
                ) {
                  // Allow remaining meteors to finish smoothly
                  spawnedCountRef.current = Math.max(
                    0,
                    spawnedCountRef.current - 1
                  );
                  spawnMeteor();
                }
              }
            }
          }

          // Subtle protective barrier line near watchtower
          ctx.fillStyle = shieldActiveRef.current
            ? "rgba(52, 211, 153, 0.45)"
            : "rgba(148, 163, 184, 0.25)";
          ctx.fillRect(0, h * 0.86, w, 3);

          // Frost overlay if Kitsune frozen
          if (isFrozen) {
            ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
            ctx.fillRect(0, 0, w, h);
          }

          // Draw meteors (pixel-art blocks + crisp readable badges)
          for (const m of meteorsRef.current) {
            const cx = m.x * w;
            const cy = m.y * h;
            const isLocked = m.uid === lockedUidRef.current;

            const fillMain =
              m.item.masteryTier === "uncharted"
                ? "#F59E0B"
                : m.item.masteryTier === "current"
                  ? "#0EA5E9"
                  : "#10B981";
            const fillBright =
              m.item.masteryTier === "uncharted"
                ? "#FDE047"
                : m.item.masteryTier === "current"
                  ? "#7DD3FC"
                  : "#6EE7B7";

            // Pixel meteor fire tail
            ctx.fillStyle = `${fillBright}66`;
            ctx.fillRect(cx - 8, cy - m.radius - 18, 16, 16);
            ctx.fillStyle = `${fillMain}44`;
            ctx.fillRect(cx - 5, cy - m.radius - 30, 10, 12);

            // Pixel rock body
            ctx.fillStyle = "#0F172A";
            ctx.fillRect(
              cx - m.radius - 2,
              cy - m.radius + 4,
              (m.radius + 2) * 2,
              (m.radius - 4) * 2
            );
            ctx.fillStyle = fillMain;
            ctx.fillRect(
              cx - m.radius,
              cy - m.radius + 2,
              m.radius * 2,
              (m.radius - 2) * 2
            );
            ctx.fillStyle = fillBright;
            ctx.fillRect(cx - m.radius + 4, cy - m.radius + 6, 8, 8);

            // Lock-on targeting reticle
            if (isLocked) {
              ctx.strokeStyle = "#FACC15";
              ctx.lineWidth = 2.5;
              const r = m.radius + 8;
              ctx.strokeRect(cx - r, cy - r, r * 2, r * 2);
            }

            // Crisp readable word pill beneath meteor
            const hasDistinctReading =
              m.item.reading.toLowerCase() !== m.item.term.toLowerCase();
            const displayLabel = hasDistinctReading
              ? m.item.term
              : m.item.meaning;

            ctx.font = "700 13px ui-sans-serif, system-ui, sans-serif";
            const textW = Math.min(180, ctx.measureText(displayLabel).width + 20);
            const pillX = Math.max(8, Math.min(w - textW - 8, cx - textW / 2));
            const pillY = cy + m.radius + 6;

            ctx.fillStyle = isLocked
              ? "rgba(15, 23, 42, 0.94)"
              : "rgba(15, 23, 42, 0.78)";
            ctx.fillRect(pillX, pillY, textW, 24);
            ctx.strokeStyle = isLocked ? "#FACC15" : fillBright;
            ctx.lineWidth = isLocked ? 2 : 1;
            ctx.strokeRect(pillX, pillY, textW, 24);

            ctx.fillStyle = "#FFFFFF";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(displayLabel, pillX + textW / 2, pillY + 12, textW - 10);

            if (m.item.masteryTier === "uncharted") {
              ctx.font = "700 10px ui-monospace, monospace";
              ctx.fillStyle = "#FDE047";
              ctx.fillText("★ x1.8 XP", cx, cy - m.radius - 8);
            }
          }

          // Draw lasers
          for (let i = lasersRef.current.length - 1; i >= 0; i -= 1) {
            const l = lasersRef.current[i];
            l.life -= dt * 3.8;
            if (l.life <= 0) {
              lasersRef.current.splice(i, 1);
              continue;
            }
            ctx.save();
            ctx.globalAlpha = Math.max(0, l.life);
            ctx.strokeStyle = l.color;
            ctx.lineWidth = 6 * l.life;
            ctx.beginPath();
            ctx.moveTo(l.x1 * w, l.y1 * h);
            ctx.lineTo(l.x2 * w, l.y2 * h);
            ctx.stroke();
            ctx.strokeStyle = "#FFFFFF";
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }

          // Draw pixel explosion particles
          for (let i = particlesRef.current.length - 1; i >= 0; i -= 1) {
            const p = particlesRef.current[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt * 1.9;
            if (p.life <= 0) {
              particlesRef.current.splice(i, 1);
              continue;
            }
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.life);
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x * w, p.y * h, p.size, p.size);
            ctx.restore();
          }

          // Draw floating score popups
          for (let i = popupsRef.current.length - 1; i >= 0; i -= 1) {
            const pop = popupsRef.current[i];
            pop.y -= 0.09 * dt;
            pop.life -= dt * 1.2;
            if (pop.life <= 0) {
              popupsRef.current.splice(i, 1);
              continue;
            }
            ctx.save();
            ctx.globalAlpha = Math.max(0, pop.life);
            ctx.font = "800 15px ui-monospace, monospace";
            ctx.textAlign = "center";
            ctx.fillStyle = "#0F172A";
            ctx.fillText(pop.text, pop.x * w + 1, pop.y * h + 1);
            ctx.fillStyle = pop.color;
            ctx.fillText(pop.text, pop.x * w, pop.y * h);
            ctx.restore();
          }

          ctx.restore();
        }
      }

      animId = window.requestAnimationFrame(frame);
    }

    animId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(animId);
  }, [spawnMeteor, finishMatch, score, destroyedCount, unchartedHits]);

  function handleCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    if (gameState !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    let closest: MeteorEntity | null = null;
    let bestDist = 0.14;
    for (const m of meteorsRef.current) {
      const d = Math.hypot(m.x - nx, m.y - ny);
      if (d < bestDist) {
        bestDist = d;
        closest = m;
      }
    }
    if (closest) {
      lockedUidRef.current = closest.uid;
      setLockedMeteor({ ...closest });
      setSelectedTileIds([]);
      setTypedInput("");
    }
  }

  function handleRuneTap(tileId: string) {
    if (!lockedMeteor || !activeChallenge || gameState !== "playing") return;
    if (selectedTileIds.includes(tileId)) {
      setSelectedTileIds((prev) => prev.filter((id) => id !== tileId));
      return;
    }

    const nextIds = [...selectedTileIds, tileId];
    const targetLen = activeChallenge.correctTokens.length;

    if (nextIds.length < targetLen) {
      setSelectedTileIds(nextIds);
      return;
    }

    // Check assembled sequence
    const assembled = nextIds
      .map(
        (id) =>
          activeChallenge.shuffledTiles.find((t) => t.id === id)?.text ?? ""
      )
      .join("")
      .replace(/\s+/g, "")
      .toLowerCase();

    const expected = activeChallenge.correctTokens
      .join("")
      .replace(/\s+/g, "")
      .toLowerCase();

    if (assembled === expected) {
      destroyMeteor(lockedMeteor.uid);
    } else {
      ambientEngine.playGameFx("miss");
      triggerPetReaction("dizzy", 1400);
      setCombo(0);
      setShakeError(true);
      window.setTimeout(() => {
        setShakeError(false);
        setSelectedTileIds([]);
      }, 360);
    }
  }

  function handleKeyboardSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!lockedMeteor || !activeChallenge || gameState !== "playing") return;
    const cleaned = typedInput.trim().replace(/\s+/g, "").toLowerCase();
    const expected = activeChallenge.answerDisplay
      .trim()
      .replace(/\s+/g, "")
      .toLowerCase();
    const altTerm = lockedMeteor.item.term
      .trim()
      .replace(/\s+/g, "")
      .toLowerCase();

    if (cleaned && (cleaned === expected || cleaned === altTerm)) {
      destroyMeteor(lockedMeteor.uid);
    } else {
      ambientEngine.playGameFx("miss");
      triggerPetReaction("dizzy", 1400);
      setShakeError(true);
      window.setTimeout(() => setShakeError(false), 360);
    }
  }

  function triggerMascotUltimate() {
    if (fever < 100 || gameState !== "playing") return;
    setFever(0);
    ambientEngine.playGameFx("level_up");

    if (selectedPetId === "mochi") {
      setHearts((h) => Math.min(5, h + 1));
      if (meteorsRef.current[0]) {
        destroyMeteor(meteorsRef.current[0].uid, true);
      }
    } else if (selectedPetId === "kitsune") {
      freezeUntilRef.current = performance.now() + 5000;
      setFrostActive(true);
      window.setTimeout(() => setFrostActive(false), 5000);
    } else if (selectedPetId === "bao") {
      shieldActiveRef.current = true;
      setShieldActive(true);
      if (meteorsRef.current[0]) {
        destroyMeteor(meteorsRef.current[0].uid, true);
      }
    } else if (selectedPetId === "hoot") {
      slowUntilRef.current = performance.now() + 6500;
      if (meteorsRef.current[0]) {
        destroyMeteor(meteorsRef.current[0].uid, true);
      }
    } else if (selectedPetId === "sora") {
      const targets = meteorsRef.current.slice(0, 3).map((m) => m.uid);
      for (const uid of targets) {
        destroyMeteor(uid, true);
      }
    } else {
      // Koro: wipe 2 meteors with crit boost
      const targets = meteorsRef.current.slice(0, 2).map((m) => m.uid);
      for (const uid of targets) {
        destroyMeteor(uid, true);
      }
    }
  }

  return (
    <div className="space-y-4">
      {/* Top Game HUD */}
      <div className="clay-card flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onExit}
            className="gap-1.5"
          >
            <ArrowLeft className="h-4 w-4" />
            Rời trận
          </Button>
          <div>
            <p className="font-heading text-sm font-extrabold text-foreground">
              Phòng Thủ Sao Băng
            </p>
            <p className="text-xs font-mono text-muted-foreground tabular-nums">
              {destroyedCount}/{TOTAL_METEORS_TO_WIN} sao băng
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Hearts */}
          <div className="flex items-center gap-1 rounded-xl border border-border bg-muted/40 px-2.5 py-1.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Heart
                key={i}
                className={cn(
                  "h-4 w-4 transition-transform",
                  i < hearts
                    ? "fill-rose-500 text-rose-500"
                    : "text-muted-foreground/30"
                )}
              />
            ))}
            {shieldActive && (
              <Shield className="ml-1 h-4 w-4 fill-emerald-400 text-emerald-500" />
            )}
          </div>

          <Badge
            variant="secondary"
            className="gap-1 font-mono text-xs tabular-nums px-2.5 py-1"
          >
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            Combo x{Math.max(1, combo)}
          </Badge>

          <Badge className="gap-1 font-mono text-xs tabular-nums px-2.5 py-1">
            <Trophy className="h-3.5 w-3.5" />
            {score.toLocaleString("vi-VN")}
          </Badge>
        </div>
      </div>

      {/* 2D Pixel Sky Arena */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-slate-950 shadow-lg">
        <div className="relative h-[340px] sm:h-[390px] w-full select-none">
          <Image
            src={PIXEL_ART_ASSETS.arcadeSky}
            alt="Đấu trường sao băng pixel"
            fill
            priority
            referrerPolicy="no-referrer"
            className="object-cover opacity-80 pixel-art"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/35 via-transparent to-slate-950/75" />

          {/* Live 60fps HTML5 Canvas */}
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="relative z-10 h-full w-full cursor-crosshair"
          />

          {/* Bottom-center Mascot Watchtower */}
          <div className="pointer-events-none absolute bottom-2 left-1/2 z-20 -translate-x-1/2 flex flex-col items-center">
            <div className="rounded-2xl border border-white/25 bg-slate-900/75 p-1.5 backdrop-blur-sm shadow-lg">
              <PixelPet
                petId={selectedPetId}
                stage={petStage}
                accessory={activePetAccessory}
                size={46}
                excited={combo >= 2 || fever >= 100}
              />
            </div>
          </div>

          {frostActive && (
            <div className="pointer-events-none absolute top-3 left-1/2 z-20 -translate-x-1/2 rounded-full bg-sky-500/90 px-3 py-1 text-xs font-bold text-white shadow">
              Hồ Ly Ngưng Đọng — Sao băng đóng băng!
            </div>
          )}

          {/* Victory / Game Over Overlay */}
          {gameState !== "playing" && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
              <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-2xl space-y-4">
                <div className="mx-auto relative h-20 w-20 overflow-hidden rounded-2xl border border-amber-400/50 bg-amber-500/10">
                  <Image
                    src={PIXEL_ART_ASSETS.badgeTrophy}
                    alt="Cúp học giả pixel"
                    fill
                    referrerPolicy="no-referrer"
                    className="object-cover pixel-art"
                  />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-foreground">
                    {gameState === "victory"
                      ? "Bảo vệ thành lũy thành công!"
                      : "Trận phòng thủ kết thúc!"}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Phá hủy {destroyedCount}/{TOTAL_METEORS_TO_WIN} sao băng ·{" "}
                    <span className="font-semibold text-foreground tabular-nums">
                      {score.toLocaleString("vi-VN")} điểm
                    </span>
                  </p>
                  {unchartedHits > 0 && (
                    <p className="mt-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                      ★ Giải mã {unchartedHits} sao băng Vượt cấp (x1.8 XP)!
                    </p>
                  )}
                </div>

                {xpReward && (
                  <div className="rounded-xl border border-primary/25 bg-accent/60 p-3 text-sm">
                    <p className="font-bold text-primary tabular-nums">
                      +{xpReward.awardedXp} XP cho {activeMascot.name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                      Hạn mức game hôm nay: {dailyGameXpUsed}/{dailyGameXpCap} XP
                      {xpReward.capped ? " (Đã chạm trần XP game hôm nay)" : ""}
                    </p>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onExit}
                    className="flex-1"
                  >
                    Về Góc Game
                  </Button>
                  <Button
                    type="button"
                    onClick={resetMatch}
                    className="flex-1 gap-1.5"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Chơi lại
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Interactive Rune Assembly & Ultimate Control Bar */}
      <div
        className={cn(
          "clay-card p-4 transition-transform",
          shakeError && "border-rose-500 ring-4 ring-rose-500/30 translate-x-1"
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
          {lockedMeteor && activeChallenge ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge
                variant={
                  lockedMeteor.item.masteryTier === "uncharted"
                    ? "default"
                    : "secondary"
                }
                className={cn(
                  "text-xs",
                  lockedMeteor.item.masteryTier === "uncharted" &&
                    "bg-amber-500 text-slate-950 hover:bg-amber-500"
                )}
              >
                {lockedMeteor.item.masteryTier === "uncharted"
                  ? "★ Kiến thức chưa học · x1.8 XP"
                  : lockedMeteor.item.masteryTier === "current"
                    ? "Bài hiện tại · x1.3 XP"
                    : "Đã học · x1.0 XP"}
              </Badge>
              <div>
                <p className="text-base font-bold text-foreground">
                  {activeChallenge.promptMain}
                </p>
                <p className="text-xs text-muted-foreground">
                  {activeChallenge.promptLabel} · {activeChallenge.promptSub}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() =>
                  speakText(
                    lockedMeteor.item.term,
                    subjectToTtsLang(lockedMeteor.item.subjectType)
                  )
                }
                title="Nghe phát âm"
              >
                <Volume2 className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Đang quét mục tiêu sao băng tiếp theo...
            </p>
          )}

          {/* Mascot Fever Ultimate Button */}
          <Button
            type="button"
            size="sm"
            disabled={fever < 100 || gameState !== "playing"}
            onClick={triggerMascotUltimate}
            className={cn(
              "gap-1.5 font-semibold transition-all",
              fever >= 100
                ? "bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-md"
                : ""
            )}
          >
            <Zap className="h-4 w-4" />
            {activeMascot.ultimateName} ({fever}%)
          </Button>
        </div>

        {/* Rune Tray + Optional Keyboard Fast Input */}
        {activeChallenge && gameState === "playing" && (
          <div className="mt-3 space-y-3">
            {/* Assembled Slots */}
            <div className="clay-inset flex flex-wrap items-center gap-2 min-h-12 rounded-2xl px-3.5 py-2.5">
              <span className="text-xs font-bold text-muted-foreground mr-1">
                Đã ghép:
              </span>
              {activeChallenge.correctTokens.map((_, slotIdx) => {
                const chosenId = selectedTileIds[slotIdx];
                const tile = chosenId
                  ? activeChallenge.shuffledTiles.find((t) => t.id === chosenId)
                  : null;
                return (
                  <button
                    key={slotIdx}
                    type="button"
                    disabled={!tile}
                    onClick={() => tile && handleRuneTap(tile.id)}
                    className={cn(
                      "min-w-11 h-10 rounded-xl px-3 text-sm font-extrabold transition-all border-2",
                      tile
                        ? "border-primary bg-primary text-primary-foreground shadow-(--clay-shadow-primary) ring-2 ring-primary/30 cursor-pointer hover:brightness-110"
                        : "border-dashed border-border bg-background/70 text-muted-foreground/45"
                    )}
                  >
                    {tile ? tile.text : "·"}
                  </button>
                );
              })}
            </div>

            {/* Clickable Rune Tiles */}
            <div className="flex flex-wrap items-center gap-2">
              {activeChallenge.shuffledTiles.map((tile) => {
                const used = selectedTileIds.includes(tile.id);
                return (
                  <button
                    key={tile.id}
                    type="button"
                    disabled={used}
                    aria-pressed={used}
                    onClick={() => handleRuneTap(tile.id)}
                    className={cn(
                      "min-h-11 min-w-12 rounded-2xl border-2 px-3.5 py-2 text-sm font-bold transition-all active:scale-95",
                      used
                        ? "border-dashed border-border bg-muted/35 text-muted-foreground/35 scale-95 cursor-not-allowed"
                        : "clay-btn-soft border-border text-foreground hover:border-primary hover:bg-primary/10 cursor-pointer"
                    )}
                  >
                    {tile.text}
                  </button>
                );
              })}
            </div>

            {/* Fast Keyboard Alternative */}
            <form
              onSubmit={handleKeyboardSubmit}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="text"
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                placeholder="Hoặc gõ nhanh đáp án rồi nhấn Enter để bắn laser..."
                className="h-9 flex-1 rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <Button type="submit" size="sm" variant="secondary" className="gap-1">
                <Sparkles className="h-3.5 w-3.5" />
                Bắn
              </Button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
