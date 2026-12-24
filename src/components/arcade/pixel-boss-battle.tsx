"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  Flame,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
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
import {
  PixelMonsterSprite,
  PixelPet,
  type PixelMonsterType,
} from "@/components/atmosphere/pixel-pet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface PixelBossBattleProps {
  pool: GameVocabItem[];
  onExit: () => void;
}

interface BossWaveConfig {
  name: string;
  subtitle: string;
  kind: PixelMonsterType;
  maxHp: number;
  isGolden: boolean;
}

const BOSS_WAVES: BossWaveConfig[] = [
  {
    name: "Slime Mực Đen",
    subtitle: "Vòng 1 · Khởi động kiến thức đã học",
    kind: "ink_slime",
    maxHp: 90,
    isGolden: false,
  },
  {
    name: "Linh Hồn Cổ Tự",
    subtitle: "Vòng 2 · Thử thách phản xạ từ vựng",
    kind: "kanji_spirit",
    maxHp: 110,
    isGolden: false,
  },
  {
    name: "Golem Ấn Ký Hoàng Kim",
    subtitle: "Vòng Cuối · Boss Vượt Cấp x1.8 XP",
    kind: "rune_golem",
    maxHp: 140,
    isGolden: true,
  },
];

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

export function PixelBossBattle({ pool, onExit }: PixelBossBattleProps) {
  const {
    selectedPetId,
    activeMascot,
    petStage,
    activePetAccessory,
    awardXp,
    dailyGameXpUsed,
    dailyGameXpCap,
    triggerPetReaction,
  } = useStudyAtmosphere();

  const [waveIdx, setWaveIdx] = useState(0);
  const [playerHp, setPlayerHp] = useState(100);
  const [bossHp, setBossHp] = useState(BOSS_WAVES[0].maxHp);
  const [energy, setEnergy] = useState(25);
  const [shieldTurns, setShieldTurns] = useState(0);
  const [score, setScore] = useState(0);
  const [critCount, setCritCount] = useState(0);
  const [unchartedHits, setUnchartedHits] = useState(0);
  const [turnIndex, setTurnIndex] = useState(0);

  // Two-phase combat: craft runes -> strike on oscillating timing bar!
  const [phase, setPhase] = useState<"craft" | "strike" | "victory" | "defeat">(
    "craft"
  );
  const [selectedTileIds, setSelectedTileIds] = useState<string[]>([]);
  const [timingPos, setTimingPos] = useState(50); // 0..100
  const [petLunge, setPetLunge] = useState(false);
  const [bossHurt, setBossHurt] = useState(false);
  const [combatBanner, setCombatBanner] = useState<string>(
    "Ghép đúng cổ ngữ để nạp đòn tấn công!"
  );
  const [xpReward, setXpReward] = useState<AwardXpResult | null>(null);

  const timingDirRef = useRef(1);
  const timingValRef = useRef(50);

  const currentWave = BOSS_WAVES[waveIdx];

  // Prioritize uncharted items on the Golden Final Boss!
  const [orderedQuestions] = useState(() => {
    const learned = pool.filter((i) => i.masteryTier === "learned");
    const current = pool.filter((i) => i.masteryTier === "current");
    const uncharted = pool.filter((i) => i.masteryTier === "uncharted");
    const shuffle = <T,>(arr: T[]) => {
      const copy = arr.slice();
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    };
    return {
      normal: shuffle([...learned, ...current, ...pool]),
      golden: shuffle([...uncharted, ...current, ...pool]),
    };
  });

  const currentItem = useMemo(() => {
    const list = currentWave.isGolden
      ? orderedQuestions.golden
      : orderedQuestions.normal;
    return list[turnIndex % list.length];
  }, [currentWave.isGolden, orderedQuestions, turnIndex]);

  const activeChallenge = useMemo(
    () => buildRuneCraftingChallenge(currentItem, pool),
    [currentItem, pool]
  );

  // Oscillating timing bar loop during "strike" phase
  useEffect(() => {
    if (phase !== "strike") return;
    let animId = 0;
    let last = performance.now();

    function step(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const speed = currentWave.isGolden ? 128 : 105;
      timingValRef.current += timingDirRef.current * speed * dt;
      if (timingValRef.current >= 98) {
        timingValRef.current = 98;
        timingDirRef.current = -1;
      } else if (timingValRef.current <= 2) {
        timingValRef.current = 2;
        timingDirRef.current = 1;
      }
      setTimingPos(timingValRef.current);
      animId = window.requestAnimationFrame(step);
    }

    animId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(animId);
  }, [phase, currentWave.isGolden]);

  const concludeBattle = useCallback(
    (
      outcome: "victory" | "defeat",
      finalScore: number,
      finalUncharted: number,
      finalCrits: number
    ) => {
      setPhase(outcome);
      ambientEngine.playGameFx(outcome === "victory" ? "victory" : "miss");
      const baseXp =
        outcome === "victory"
          ? 34 + Math.min(20, finalUncharted * 6 + finalCrits * 2)
          : Math.max(12, Math.round(waveIdx * 10 + 8));

      void awardXp("minigame_boss", baseXp, {
        score: finalScore,
        reason:
          outcome === "victory"
            ? `Hạ gục toàn bộ Boss Cổ Ngữ cùng ${activeMascot.name}!`
            : `Hoàn thành trận chiến cùng ${activeMascot.name}!`,
        metadata: { outcome, finalUncharted, finalCrits, waveIdx },
      }).then((res) => setXpReward(res));
    },
    [awardXp, activeMascot.name, waveIdx]
  );

  const applyDamageToBoss = useCallback(
    (damage: number, label: string, isCrit: boolean, bonusUncharted: boolean) => {
      setPetLunge(true);
      setBossHurt(true);
      window.setTimeout(() => {
        setPetLunge(false);
        setBossHurt(false);
      }, 360);

      ambientEngine.playGameFx(isCrit ? "crit" : "hit");
      if (isCrit) {
        triggerPetReaction("celebrate", 1600);
      }
      const gainedScore = Math.round(
        damage * 5 * currentItem.xpMultiplier * (isCrit ? 1.5 : 1)
      );
      const nextScore = score + gainedScore;
      const nextCrits = critCount + (isCrit ? 1 : 0);
      const nextUncharted = unchartedHits + (bonusUncharted ? 1 : 0);

      setScore(nextScore);
      setCritCount(nextCrits);
      setUnchartedHits(nextUncharted);
      setEnergy((e) => Math.min(100, e + (isCrit ? 35 : 25)));
      setCombatBanner(label);

      const nextBossHp = Math.max(0, bossHp - damage);
      setBossHp(nextBossHp);

      if (nextBossHp <= 0) {
        if (waveIdx + 1 < BOSS_WAVES.length) {
          const nextWave = waveIdx + 1;
          ambientEngine.playGameFx("combo");
          setCombatBanner(
            `Đánh bại ${currentWave.name}! Tiến vào ${BOSS_WAVES[nextWave].name}...`
          );
          window.setTimeout(() => {
            setWaveIdx(nextWave);
            setBossHp(BOSS_WAVES[nextWave].maxHp);
            setPlayerHp((hp) => Math.min(100, hp + 20));
            setTurnIndex((t) => t + 1);
            setSelectedTileIds([]);
            setPhase("craft");
          }, 850);
        } else {
          concludeBattle("victory", nextScore, nextUncharted, nextCrits);
        }
      } else {
        setTurnIndex((t) => t + 1);
        setSelectedTileIds([]);
        setPhase("craft");
      }
    },
    [
      bossHp,
      concludeBattle,
      critCount,
      currentItem.xpMultiplier,
      currentWave.name,
      score,
      triggerPetReaction,
      unchartedHits,
      waveIdx,
    ]
  );

  const handleTimingStrike = useCallback(() => {
    if (phase !== "strike") return;
    const distFromCenter = Math.abs(timingValRef.current - 50);
    const isCrit = distFromCenter <= 12;
    const isStrong = distFromCenter <= 26;
    const baseDmg = currentItem.masteryTier === "uncharted" ? 42 : 34;
    const finalDmg = isCrit
      ? baseDmg * 2
      : isStrong
        ? Math.round(baseDmg * 1.35)
        : baseDmg;

    const label = isCrit
      ? `CHÍ MẠNG x2! ${activeMascot.name} gây ${finalDmg} sát thương!`
      : isStrong
        ? `Đòn chuẩn xác! Gây ${finalDmg} sát thương!`
        : `Tấn công trúng đích! Gây ${finalDmg} sát thương!`;

    applyDamageToBoss(
      finalDmg,
      label,
      isCrit,
      currentItem.masteryTier === "uncharted"
    );
  }, [phase, currentItem, activeMascot.name, applyDamageToBoss]);

  // Allow pressing Spacebar during timing bar
  useEffect(() => {
    if (phase !== "strike") return;
    function onKey(e: KeyboardEvent) {
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        handleTimingStrike();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, handleTimingStrike]);

  function handleRuneTap(tileId: string) {
    if (phase !== "craft") return;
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
      ambientEngine.playGameFx("combo");
      speakText(currentItem.term, subjectToTtsLang(currentItem.subjectType));
      setCombatBanner("Cổ ngữ khớp hoàn hảo! Bấm TUNG CHIÊU đúng vùng xanh!");
      timingValRef.current = 10;
      timingDirRef.current = 1;
      setPhase("strike");
    } else {
      ambientEngine.playGameFx("miss");
      triggerPetReaction("dizzy", 1600);
      setSelectedTileIds([]);
      if (shieldTurns > 0) {
        setShieldTurns((s) => s - 1);
        setCombatBanner("Lá chắn Rừng Trúc đã đỡ trọn đòn phản công của Boss!");
      } else {
        const dmg = currentWave.isGolden ? 20 : 15;
        const nextHp = Math.max(0, playerHp - dmg);
        setPlayerHp(nextHp);
        setCombatBanner(
          `Sai thứ tự cổ ngữ! ${currentWave.name} phản công -${dmg} HP.`
        );
        if (nextHp <= 0) {
          concludeBattle("defeat", score, unchartedHits, critCount);
        }
      }
    }
  }

  function handleUltimate() {
    if (energy < 100 || (phase !== "craft" && phase !== "strike")) return;
    setEnergy(0);
    ambientEngine.playGameFx("level_up");
    if (selectedPetId === "mochi") {
      setPlayerHp((hp) => Math.min(100, hp + 35));
      applyDamageToBoss(
        55,
        `${activeMascot.ultimateName}: Hồi +35 HP & gây 55 sát thương!`,
        true,
        false
      );
    } else if (selectedPetId === "bao") {
      setShieldTurns(2);
      applyDamageToBoss(
        50,
        `${activeMascot.ultimateName}: Kích hoạt 2 lượt Lá Chắn & gây 50 sát thương!`,
        true,
        false
      );
    } else {
      applyDamageToBoss(
        80,
        `${activeMascot.ultimateName} BÙNG NỔ! Gây 80 sát thương chuẩn!`,
        true,
        currentItem.masteryTier === "uncharted"
      );
    }
  }

  function resetBattle() {
    setWaveIdx(0);
    setPlayerHp(100);
    setBossHp(BOSS_WAVES[0].maxHp);
    setEnergy(25);
    setShieldTurns(0);
    setScore(0);
    setCritCount(0);
    setUnchartedHits(0);
    setTurnIndex(0);
    setSelectedTileIds([]);
    setPhase("craft");
    setXpReward(null);
    setCombatBanner("Ghép đúng cổ ngữ để nạp đòn tấn công!");
  }

  const bossHpPct = Math.round((bossHp / currentWave.maxHp) * 100);

  return (
    <div className="space-y-4">
      {/* Top Bar */}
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
            Rời hầm ngục
          </Button>
          <div>
            <p className="text-sm font-bold text-foreground">
              Đấu Boss Cổ Ngữ
            </p>
            <p className="text-xs text-muted-foreground">
              {currentWave.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="gap-1 font-mono text-xs tabular-nums">
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            CRIT: {critCount}
          </Badge>
          <Badge className="gap-1 font-mono text-xs tabular-nums">
            <Trophy className="h-3.5 w-3.5" />
            {score.toLocaleString("vi-VN")}
          </Badge>
        </div>
      </div>

      {/* 2D Pixel RPG Battle Stage */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-slate-950 shadow-lg">
        <div className="relative min-h-[290px] sm:min-h-[320px] flex flex-col justify-between p-5">
          <Image
            src={PIXEL_ART_ASSETS.arcadeDungeon}
            alt="Đấu trường Boss Pixel"
            fill
            priority
            referrerPolicy="no-referrer"
            className="object-cover opacity-80 pixel-art"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/60" />

          {/* Status Banner */}
          <div className="relative z-10 mx-auto max-w-xl rounded-full border border-white/15 bg-slate-950/75 px-4 py-1.5 text-center text-xs sm:text-sm font-medium text-white backdrop-blur-sm">
            {combatBanner}
          </div>

          {/* Arena Fighters Row */}
          <div className="relative z-10 grid grid-cols-2 items-end gap-4 py-4">
            {/* Hero Mascot */}
            <div className="flex flex-col items-center gap-2.5">
              <div
                className={cn(
                  "relative transition-transform duration-200",
                  petLunge && "translate-x-8 -translate-y-2 scale-110"
                )}
              >
                {shieldTurns > 0 && (
                  <div className="absolute -inset-2 rounded-full border-2 border-emerald-400/80 bg-emerald-400/15 animate-pulse" />
                )}
                <PixelPet
                  petId={selectedPetId}
                  stage={petStage}
                  accessory={activePetAccessory}
                  size={84}
                  animState={petLunge ? "celebrate" : phase === "defeat" ? "dizzy" : "idle"}
                  facing="right"
                />
              </div>

              <div className="w-full max-w-[190px] rounded-xl border border-white/15 bg-slate-950/80 p-2.5 text-white backdrop-blur-sm">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="truncate">{activeMascot.name}</span>
                  <span className="font-mono tabular-nums text-emerald-400">
                    {playerHp}/100
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-300"
                    style={{ width: `${playerHp}%` }}
                  />
                </div>
                {shieldTurns > 0 && (
                  <p className="mt-1 flex items-center gap-1 text-[10px] text-emerald-300">
                    <Shield className="h-3 w-3" /> Lá chắn còn {shieldTurns} lượt
                  </p>
                )}
              </div>
            </div>

            {/* Enemy Pixel Monster */}
            <div className="flex flex-col items-center gap-2.5">
              <div
                className={cn(
                  "relative transition-transform duration-200",
                  bossHurt && "translate-x-2 -rotate-3"
                )}
              >
                {currentWave.isGolden && (
                  <span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950 shadow">
                    ★ BOSS VƯỢT CẤP x1.8
                  </span>
                )}
                <PixelMonsterSprite
                  kind={currentWave.kind}
                  isGolden={currentWave.isGolden}
                  hurt={bossHurt}
                  size={92}
                />
              </div>

              <div className="w-full max-w-[190px] rounded-xl border border-white/15 bg-slate-950/80 p-2.5 text-white backdrop-blur-sm">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="truncate">{currentWave.name}</span>
                  <span className="font-mono tabular-nums text-rose-400">
                    {bossHp}/{currentWave.maxHp}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className={cn(
                      "h-full transition-all duration-300",
                      currentWave.isGolden ? "bg-amber-400" : "bg-rose-500"
                    )}
                    style={{ width: `${bossHpPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Victory / Defeat Modal */}
          {(phase === "victory" || phase === "defeat") && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/82 backdrop-blur-sm p-4">
              <div className="clay-panel w-full max-w-sm p-6 text-center space-y-4">
                <div className="mx-auto relative h-20 w-20 overflow-hidden rounded-2xl border border-amber-400/50">
                  <Image
                    src={PIXEL_ART_ASSETS.badgeTrophy}
                    alt="Chiến thắng Boss"
                    fill
                    referrerPolicy="no-referrer"
                    className="object-cover pixel-art"
                  />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-foreground">
                    {phase === "victory"
                      ? "Hạ gục toàn bộ Boss Cổ Ngữ!"
                      : "Trận đấu tạm dừng!"}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                    Điểm: {score.toLocaleString("vi-VN")} · Chí mạng x2:{" "}
                    {critCount} lần
                  </p>
                </div>

                {xpReward && (
                  <div className="rounded-xl border border-primary/25 bg-accent/60 p-3 text-sm">
                    <p className="font-bold text-primary tabular-nums">
                      +{xpReward.awardedXp} XP cho {activeMascot.name}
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
                    onClick={resetBattle}
                    className="flex-1 gap-1.5"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Đấu lại
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Combat Control Deck */}
      <div className="clay-card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge
              variant={
                currentItem.masteryTier === "uncharted"
                  ? "default"
                  : "secondary"
              }
              className={cn(
                "text-xs",
                currentItem.masteryTier === "uncharted" &&
                  "bg-amber-500 text-slate-950 hover:bg-amber-500"
              )}
            >
              {currentItem.masteryTier === "uncharted"
                ? "★ Kiến thức chưa học · x1.8 XP"
                : currentItem.masteryTier === "current"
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
                  currentItem.term,
                  subjectToTtsLang(currentItem.subjectType)
                )
              }
              title="Nghe phát âm"
            >
              <Volume2 className="h-4 w-4" />
            </Button>
          </div>

          <Button
            type="button"
            size="sm"
            disabled={energy < 100 || (phase !== "craft" && phase !== "strike")}
            onClick={handleUltimate}
            className={cn(
              "gap-1.5 font-semibold",
              energy >= 100 && "bg-amber-500 text-slate-950 hover:bg-amber-400"
            )}
          >
            <Zap className="h-4 w-4" />
            {activeMascot.ultimateName} ({energy}%)
          </Button>
        </div>

        {phase === "craft" && (
          <div className="space-y-3">
            <div className="clay-inset flex flex-wrap items-center gap-2 min-h-12 rounded-2xl px-3.5 py-2.5">
              <span className="text-xs font-bold text-muted-foreground mr-1">
                Ấn chú:
              </span>
              {activeChallenge.correctTokens.map((_, idx) => {
                const chosenId = selectedTileIds[idx];
                const tile = chosenId
                  ? activeChallenge.shuffledTiles.find((t) => t.id === chosenId)
                  : null;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!tile}
                    onClick={() => tile && handleRuneTap(tile.id)}
                    className={cn(
                      "min-w-11 h-10 rounded-xl border-2 px-3 text-sm font-extrabold transition-all",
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

            <div className="flex flex-wrap gap-2">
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
                      "min-h-11 min-w-12 rounded-2xl border-2 px-4 py-2 text-sm font-bold transition-all active:scale-95",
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
          </div>
        )}

        {phase === "strike" && (
          <div className="space-y-4 py-2">
            <div className="text-center">
              <p className="text-sm font-bold text-primary flex items-center justify-center gap-1.5">
                <Sparkles className="h-4 w-4" />
                Thanh Tụ Lực Chí Mạng — Bấm TUNG CHIÊU (hoặc Space) đúng vùng xanh!
              </p>
            </div>

            {/* Oscillating Precision Timing Bar */}
            <div className="relative h-12 w-full overflow-hidden rounded-xl border-2 border-border bg-muted">
              {/* Strong zone */}
              <div className="absolute inset-y-0 left-[24%] right-[24%] bg-amber-400/35" />
              {/* CRIT x2 center zone */}
              <div className="absolute inset-y-0 left-[38%] right-[38%] bg-emerald-500/75 flex items-center justify-center">
                <span className="text-[11px] font-extrabold text-white tracking-wider">
                  CRIT x2
                </span>
              </div>
              {/* Racing cursor */}
              <div
                className="absolute top-0 bottom-0 w-2.5 -ml-1.25 rounded-sm bg-foreground shadow-lg ring-2 ring-background"
                style={{ left: `${timingPos}%` }}
              />
            </div>

            <Button
              type="button"
              size="lg"
              onClick={handleTimingStrike}
              className="w-full min-h-12 text-base font-bold gap-2"
            >
              <Swords className="h-5 w-5" />
              TUNG CHIÊU! (Space)
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
