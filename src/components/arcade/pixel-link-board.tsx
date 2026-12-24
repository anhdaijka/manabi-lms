"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  Check,
  Clock,
  Flame,
  Lightbulb,
  RotateCcw,
  Snowflake,
  Sparkles,
  Trophy,
} from "lucide-react";
import type { GameVocabItem } from "@/lib/games/curriculum-extractor";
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

interface PixelLinkBoardProps {
  pool: GameVocabItem[];
  onExit: () => void;
}

interface LinkTile {
  uid: string;
  pairId: string;
  side: "term" | "match";
  primaryText: string;
  secondaryText?: string;
  item: GameVocabItem;
  matched: boolean;
}

interface LightningBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  golden: boolean;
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

function buildRoundTiles(items: GameVocabItem[], pairCount: number): LinkTile[] {
  const shuffledSource = items.slice();
  for (let i = shuffledSource.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = shuffledSource[i];
    shuffledSource[i] = shuffledSource[j];
    shuffledSource[j] = t;
  }
  const chosen = shuffledSource.slice(0, Math.min(pairCount, shuffledSource.length));
  const tiles: LinkTile[] = [];

  for (const item of chosen) {
    const hasDistinctReading =
      item.reading.toLowerCase() !== item.term.toLowerCase();
    tiles.push({
      uid: `term-${item.id}`,
      pairId: item.id,
      side: "term",
      primaryText: item.term,
      secondaryText: item.masteryTier === "uncharted" ? "★ x1.8" : undefined,
      item,
      matched: false,
    });
    tiles.push({
      uid: `match-${item.id}`,
      pairId: item.id,
      side: "match",
      primaryText: item.meaning,
      secondaryText: hasDistinctReading ? item.reading : item.hanViet ?? undefined,
      item,
      matched: false,
    });
  }

  for (let i = tiles.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = tiles[i];
    tiles[i] = tiles[j];
    tiles[j] = t;
  }

  return tiles;
}

export function PixelLinkBoard({ pool, onExit }: PixelLinkBoardProps) {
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

  const boardRef = useRef<HTMLDivElement | null>(null);
  const tileRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [round, setRound] = useState<1 | 2>(1);
  const [tiles, setTiles] = useState<LinkTile[]>(() => buildRoundTiles(pool, 6));
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [wrongPair, setWrongPair] = useState<[string, string] | null>(null);
  const [hintPairId, setHintPairId] = useState<string | null>(null);
  const [beam, setBeam] = useState<LightningBeam | null>(null);

  const [secondsLeft, setSecondsLeft] = useState(75);
  const [frozenLeft, setFrozenLeft] = useState(0);
  const [combo, setCombo] = useState(0);
  const [comboBar, setComboBar] = useState(0);
  const [score, setScore] = useState(0);
  const [unchartedCleared, setUnchartedCleared] = useState(0);
  const [hintsLeft, setHintsLeft] = useState(2);
  const [freezesLeft, setFreezesLeft] = useState(1);
  const [gameState, setGameState] = useState<"playing" | "victory" | "timeout">(
    "playing"
  );
  const [xpReward, setXpReward] = useState<AwardXpResult | null>(null);

  const finishGame = useCallback(
    (
      outcome: "victory" | "timeout",
      finalScore: number,
      finalUncharted: number
    ) => {
      setGameState(outcome);
      ambientEngine.playGameFx(outcome === "victory" ? "victory" : "miss");
      const baseXp =
        outcome === "victory"
          ? 26 + Math.min(22, finalUncharted * 5 + Math.round(secondsLeft / 8))
          : Math.max(10, Math.round(finalScore / 150));

      void awardXp("minigame_link", baseXp, {
        score: finalScore,
        reason:
          outcome === "victory"
            ? `Nối trọn vẹn Mạch Cổ Ngữ cùng ${activeMascot.name}!`
            : `Hoàn thành lượt luyện Nối Mạch Cổ Ngữ!`,
        metadata: { outcome, finalUncharted },
      }).then((res) => setXpReward(res));
    },
    [awardXp, activeMascot.name, secondsLeft]
  );

  // Countdown + Combo Decay Timer
  useEffect(() => {
    if (gameState !== "playing") return;
    const id = window.setInterval(() => {
      if (frozenLeft > 0) {
        setFrozenLeft((f) => Math.max(0, f - 1));
        return;
      }

      setSecondsLeft((prev) => {
        if (prev <= 1) {
          finishGame("timeout", score, unchartedCleared);
          return 0;
        }
        return prev - 1;
      });

      setComboBar((bar) => {
        const next = Math.max(0, bar - 18);
        if (next === 0) setCombo(0);
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [gameState, frozenLeft, finishGame, score, unchartedCleared]);

  const drawLightning = useCallback(
    (uidA: string, uidB: string, golden: boolean) => {
      const board = boardRef.current;
      const elA = tileRefs.current[uidA];
      const elB = tileRefs.current[uidB];
      if (!board || !elA || !elB) return;

      const bRect = board.getBoundingClientRect();
      const rA = elA.getBoundingClientRect();
      const rB = elB.getBoundingClientRect();

      setBeam({
        x1: rA.left - bRect.left + rA.width / 2,
        y1: rA.top - bRect.top + rA.height / 2,
        x2: rB.left - bRect.left + rB.width / 2,
        y2: rB.top - bRect.top + rB.height / 2,
        golden,
      });
      window.setTimeout(() => setBeam(null), 420);
    },
    []
  );

  function handleTileClick(tile: LinkTile) {
    if (gameState !== "playing" || tile.matched || wrongPair) return;

    if (!selectedUid) {
      setSelectedUid(tile.uid);
      return;
    }

    if (selectedUid === tile.uid) {
      setSelectedUid(null);
      return;
    }

    const first = tiles.find((t) => t.uid === selectedUid);
    if (!first) {
      setSelectedUid(tile.uid);
      return;
    }

    // Matching pair check!
    if (first.pairId === tile.pairId && first.side !== tile.side) {
      const isUncharted = tile.item.masteryTier === "uncharted";
      drawLightning(first.uid, tile.uid, isUncharted);
      ambientEngine.playGameFx(isUncharted ? "crit" : "combo");
      speakText(tile.item.term, subjectToTtsLang(tile.item.subjectType));

      const nextCombo = combo + 1;
      const mult = Math.min(4, 1 + Math.floor(nextCombo / 2));
      const pts = Math.round(120 * tile.item.xpMultiplier * mult);
      const nextScore = score + pts;
      const nextUncharted = unchartedCleared + (isUncharted ? 1 : 0);

      setCombo(nextCombo);
      setComboBar(100);
      setScore(nextScore);
      setUnchartedCleared(nextUncharted);
      setSelectedUid(null);
      setHintPairId(null);

      if (nextCombo === 4) {
        setFreezesLeft((f) => f + 1);
      }

      const nextTiles = tiles.map((t) =>
        t.pairId === tile.pairId ? { ...t, matched: true } : t
      );
      setTiles(nextTiles);

      const allMatched = nextTiles.every((t) => t.matched);
      if (allMatched) {
        if (round === 1 && pool.length >= 7) {
          ambientEngine.playGameFx("level_up");
          window.setTimeout(() => {
            setRound(2);
            setSecondsLeft((s) => s + 30);
            setTiles(buildRoundTiles(pool, Math.min(8, pool.length)));
          }, 520);
        } else {
          finishGame("victory", nextScore, nextUncharted);
        }
      }
    } else {
      ambientEngine.playGameFx("miss");
      triggerPetReaction("dizzy", 1400);
      setCombo(0);
      setComboBar(0);
      setWrongPair([first.uid, tile.uid]);
      setSelectedUid(null);
      window.setTimeout(() => setWrongPair(null), 420);
    }
  }

  function triggerHint() {
    if (hintsLeft <= 0 || gameState !== "playing") return;
    const unmatched = tiles.find((t) => !t.matched);
    if (!unmatched) return;
    setHintsLeft((h) => h - 1);
    setHintPairId(unmatched.pairId);
    ambientEngine.playGameFx("pet_pat");
  }

  function triggerFreeze() {
    if (freezesLeft <= 0 || gameState !== "playing") return;
    setFreezesLeft((f) => f - 1);
    setFrozenLeft(6);
    ambientEngine.playGameFx("combo");
  }

  function resetBoard() {
    setRound(1);
    setTiles(buildRoundTiles(pool, 6));
    setSelectedUid(null);
    setWrongPair(null);
    setHintPairId(null);
    setBeam(null);
    setSecondsLeft(75);
    setFrozenLeft(0);
    setCombo(0);
    setComboBar(0);
    setScore(0);
    setUnchartedCleared(0);
    setHintsLeft(2);
    setFreezesLeft(1);
    setGameState("playing");
    setXpReward(null);
  }

  const matchedPairs = useMemo(
    () => tiles.filter((t) => t.matched).length / 2,
    [tiles]
  );
  const totalPairs = tiles.length / 2;

  return (
    <div className="space-y-4">
      {/* Top HUD */}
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
            Rời bàn cờ
          </Button>
          <div>
            <p className="font-heading text-sm font-extrabold text-foreground">
              Nối Mạch Cổ Ngữ · Vòng {round}/2
            </p>
            <p className="text-xs font-mono text-muted-foreground tabular-nums">
              {matchedPairs}/{totalPairs} cặp
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={secondsLeft <= 15 ? "destructive" : "secondary"}
            className="gap-1 font-mono text-xs tabular-nums px-2.5 py-1"
          >
            <Clock className="h-3.5 w-3.5" />
            {frozenLeft > 0 ? `❄ ${frozenLeft}s` : `${secondsLeft}s`}
          </Badge>

          <Badge
            variant="secondary"
            className="gap-1 font-mono text-xs tabular-nums px-2.5 py-1"
          >
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            x{Math.max(1, combo)}
          </Badge>

          <Badge className="gap-1 font-mono text-xs tabular-nums px-2.5 py-1">
            <Trophy className="h-3.5 w-3.5" />
            {score.toLocaleString("vi-VN")}
          </Badge>
        </div>
      </div>

      {/* Combo Bar + Power-Ups Strip */}
      <div className="clay-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3 flex-1 min-w-[200px]">
          <PixelPet
            petId={selectedPetId}
            stage={petStage}
            accessory={activePetAccessory}
            size={38}
            excited={combo >= 2}
          />
          <div className="flex-1">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-foreground">
                Liên kích ({activeMascot.name})
              </span>
              <span className="text-muted-foreground">x4 → +1 Đóng băng</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-300"
                style={{ width: `${comboBar}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={hintsLeft <= 0 || gameState !== "playing"}
            onClick={triggerHint}
            className="gap-1.5"
          >
            <Lightbulb className="h-4 w-4 text-amber-500" />
            Soi cặp ({hintsLeft})
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={freezesLeft <= 0 || gameState !== "playing"}
            onClick={triggerFreeze}
            className="gap-1.5"
          >
            <Snowflake className="h-4 w-4 text-sky-500" />
            Đóng băng ({freezesLeft})
          </Button>
        </div>
      </div>

      {/* Interactive 2D Rune Board + SVG Lightning Layer */}
      <div
        ref={boardRef}
        className={cn(
          "clay-card relative p-4 sm:p-5 transition-colors",
          frozenLeft > 0 && "border-sky-400 ring-2 ring-sky-400/25"
        )}
      >
        <div
          className={cn(
            "grid gap-3",
            tiles.length <= 12
              ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4"
              : "grid-cols-2 sm:grid-cols-4"
          )}
        >
          {tiles.map((tile) => {
            const isSelected = selectedUid === tile.uid;
            const isWrong =
              wrongPair &&
              (wrongPair[0] === tile.uid || wrongPair[1] === tile.uid);
            const isHinted = hintPairId === tile.pairId && !tile.matched;
            const isUncharted = tile.item.masteryTier === "uncharted";

            return (
              <button
                key={tile.uid}
                ref={(el) => {
                  tileRefs.current[tile.uid] = el;
                }}
                type="button"
                aria-pressed={isSelected}
                disabled={tile.matched}
                onClick={() => handleTileClick(tile)}
                className={cn(
                  "relative flex min-h-[92px] flex-col items-center justify-center rounded-2xl border-2 p-3 text-center transition-all duration-150 select-none cursor-pointer",
                  tile.matched
                    ? "scale-90 opacity-15 border-transparent bg-muted pointer-events-none"
                    : isWrong
                      ? "border-rose-500 bg-rose-500 text-white ring-4 ring-rose-500/35 animate-pulse"
                      : isSelected
                        ? "border-primary bg-primary text-primary-foreground scale-[1.04] shadow-(--clay-shadow-primary) ring-4 ring-primary/35"
                        : isHinted
                          ? "border-amber-400 bg-amber-400/25 text-foreground ring-4 ring-amber-400/40 animate-pulse"
                          : isUncharted
                            ? "border-amber-400/80 bg-amber-500/10 text-foreground hover:border-amber-400 hover:bg-amber-500/20"
                            : tile.side === "term"
                              ? "border-border bg-card text-foreground hover:border-primary/60 hover:bg-muted/60"
                              : "border-border bg-muted/45 text-foreground hover:border-primary/60 hover:bg-muted/80"
                )}
              >
                <span
                  className={cn(
                    "absolute top-2 left-2.5 text-[10px] font-extrabold uppercase tracking-wider",
                    isSelected || isWrong
                      ? "text-white/85"
                      : tile.side === "term"
                        ? "text-primary"
                        : "text-muted-foreground"
                  )}
                >
                  {tile.side === "term" ? "Từ" : "Nghĩa"}
                </span>

                {isSelected && !tile.matched && (
                  <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-primary shadow-sm">
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                )}

                {!isSelected && isUncharted && !tile.matched && (
                  <span className="absolute top-1.5 right-2 rounded-md bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold text-slate-950">
                    x1.8
                  </span>
                )}

                <span
                  className={cn(
                    "font-bold leading-snug line-clamp-2",
                    isSelected || isWrong ? "text-white" : "text-foreground",
                    tile.side === "term" ? "text-base sm:text-lg" : "text-xs sm:text-sm"
                  )}
                >
                  {tile.primaryText}
                </span>

                {tile.secondaryText && tile.side === "match" && (
                  <span
                    className={cn(
                      "mt-1 text-[11px] font-medium line-clamp-1",
                      isSelected || isWrong
                        ? "text-white/85"
                        : "text-muted-foreground"
                    )}
                  >
                    {tile.secondaryText}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* SVG Lightning Arc Connecting Matched Pair */}
        {beam && (
          <svg
            className="pointer-events-none absolute inset-0 z-20 h-full w-full"
            aria-hidden="true"
          >
            <line
              x1={beam.x1}
              y1={beam.y1}
              x2={beam.x2}
              y2={beam.y2}
              stroke={beam.golden ? "#FACC15" : "#10B981"}
              strokeWidth="6"
              strokeLinecap="round"
              opacity="0.85"
            />
            <line
              x1={beam.x1}
              y1={beam.y1}
              x2={beam.x2}
              y2={beam.y2}
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        )}

        {/* Victory / Timeout Overlay */}
        {gameState !== "playing" && (
          <div className="absolute inset-0 z-30 flex items-center justify-center rounded-2xl bg-background/85 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-2xl space-y-4">
              <div className="mx-auto relative h-20 w-20 overflow-hidden rounded-2xl border border-amber-400/50">
                <Image
                  src={PIXEL_ART_ASSETS.badgeTrophy}
                  alt="Hoàn thành Nối Mạch"
                  fill
                  referrerPolicy="no-referrer"
                  className="object-cover pixel-art"
                />
              </div>
              <div>
                <h3 className="text-xl font-bold text-foreground">
                  {gameState === "victory"
                    ? "Mạch Cổ Ngữ đã khai mở hoàn toàn!"
                    : "Hết giờ mất rồi!"}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                  Tổng điểm: {score.toLocaleString("vi-VN")}
                  {unchartedCleared > 0
                    ? ` · ★ ${unchartedCleared} cặp Vượt cấp`
                    : ""}
                </p>
              </div>

              {xpReward && (
                <div className="rounded-xl border border-primary/25 bg-accent/60 p-3 text-sm">
                  <p className="font-bold text-primary tabular-nums flex items-center justify-center gap-1">
                    <Sparkles className="h-4 w-4" />+{xpReward.awardedXp} XP cho{" "}
                    {activeMascot.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                    Hạn mức game hôm nay: {dailyGameXpUsed}/{dailyGameXpCap} XP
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
                  onClick={resetBoard}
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
  );
}
