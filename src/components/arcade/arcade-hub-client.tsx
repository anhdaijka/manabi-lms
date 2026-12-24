"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  BookOpen,
  Check,
  Flame,
  Gamepad2,
  Loader2,
  Play,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from "lucide-react";
import type { GameVocabItem } from "@/lib/games/curriculum-extractor";
import { PIXEL_ART_ASSETS } from "@/lib/constants/mascots";
import { useStudyAtmosphere } from "@/components/atmosphere/study-atmosphere-provider";
import { PixelPet } from "@/components/atmosphere/pixel-pet";
import { SkyMeteorDefense } from "@/components/arcade/sky-meteor-defense";
import { PixelBossBattle } from "@/components/arcade/pixel-boss-battle";
import { PixelLinkBoard } from "@/components/arcade/pixel-link-board";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type KnowledgeMode = "review" | "balanced" | "challenge";
type ActiveGameId = "defense" | "boss" | "link" | null;

interface ArcadeClassroomOption {
  classroomId: string;
  classroomName: string;
  courseTitle: string;
  subjectType: string;
}

interface ArcadePoolResponse {
  ok: boolean;
  usingStarterPack: boolean;
  items: GameVocabItem[];
  classrooms: ArcadeClassroomOption[];
  stats: {
    learnedCount: number;
    currentCount: number;
    unchartedCount: number;
    classroomCount: number;
  };
}

interface ArcadeHubClientProps {
  initialClassroomId?: string;
  initialLessonId?: string;
}

export function ArcadeHubClient({
  initialClassroomId,
  initialLessonId,
}: ArcadeHubClientProps) {
  const {
    selectedPetId,
    activeMascot,
    petStage,
    petTitle,
    activePetAccessory,
    xpTotal,
    studentLevel,
    dailyGameXpUsed,
    dailyGameXpCap,
    highScores,
  } = useStudyAtmosphere();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ArcadePoolResponse | null>(null);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>(
    initialClassroomId ?? ""
  );
  const [mode, setMode] = useState<KnowledgeMode>("balanced");
  const [activeGame, setActiveGame] = useState<ActiveGameId>(null);

  useEffect(() => {
    let mounted = true;
    async function loadPool() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedClassroomId) params.set("classroomId", selectedClassroomId);
        if (initialLessonId && !selectedClassroomId) {
          params.set("lessonId", initialLessonId);
        } else if (initialLessonId && selectedClassroomId === initialClassroomId) {
          params.set("lessonId", initialLessonId);
        }
        const qs = params.toString();
        const res = await fetch(`/api/arcade/pool${qs ? `?${qs}` : ""}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as ArcadePoolResponse;
        if (mounted) {
          setData(json);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void loadPool();
    return () => {
      mounted = false;
    };
  }, [selectedClassroomId, initialClassroomId, initialLessonId]);

  const filteredPool = useMemo(() => {
    const items = data?.items ?? [];
    if (items.length === 0) return [];

    if (mode === "review") {
      const learnedOnly = items.filter((i) => i.masteryTier === "learned");
      return learnedOnly.length >= 4 ? learnedOnly : items;
    }
    if (mode === "balanced") {
      const knownAndCurrent = items.filter(
        (i) => i.masteryTier === "learned" || i.masteryTier === "current"
      );
      return knownAndCurrent.length >= 4 ? knownAndCurrent : items;
    }
    // "challenge": prioritize uncharted + current + learned for maximum x1.8 XP excitement!
    const uncharted = items.filter((i) => i.masteryTier === "uncharted");
    const rest = items.filter((i) => i.masteryTier !== "uncharted");
    return [...uncharted, ...rest];
  }, [data, mode]);

  if (activeGame && filteredPool.length > 0) {
    if (activeGame === "defense") {
      return (
        <SkyMeteorDefense
          pool={filteredPool}
          onExit={() => setActiveGame(null)}
        />
      );
    }
    if (activeGame === "boss") {
      return (
        <PixelBossBattle
          pool={filteredPool}
          onExit={() => setActiveGame(null)}
        />
      );
    }
    return (
      <PixelLinkBoard
        pool={filteredPool}
        onExit={() => setActiveGame(null)}
      />
    );
  }

  const dailyPct = Math.min(
    100,
    Math.round((dailyGameXpUsed / Math.max(1, dailyGameXpCap)) * 100)
  );

  return (
    <div className="space-y-6">
      {/* Hero Banner with Mascot & XP Gauge (Playful Claymorphism) */}
      <section className="clay-card relative overflow-hidden">
        <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[1fr_320px] items-center">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-2xl bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground shadow-(--clay-shadow-sm)">
              <Gamepad2 className="h-3.5 w-3.5 text-primary" />
              Manabi Arcade
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-black tracking-tight text-foreground">
              Chơi game ôn từ vựng — Nhận XP nuôi Linh vật
            </h1>
            <p className="text-sm text-muted-foreground max-w-xl">
              Từ vựng lấy trực tiếp từ bài học của bạn. Chọn chế độ vượt cấp để
              nhận thưởng x1.8 XP.
            </p>
          </div>

          {/* Mascot Fighter Card */}
          <div className="clay-inset rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="clay-panel flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl">
                <PixelPet
                  petId={selectedPetId}
                  stage={petStage}
                  accessory={activePetAccessory}
                  size={48}
                  animState="wave"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-heading text-sm font-extrabold text-foreground">
                  {petTitle}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  Lv.{studentLevel} · {xpTotal.toLocaleString("vi-VN")} XP tổng
                </p>
                <p className="mt-0.5 truncate text-[11px] font-semibold text-primary">
                  Tuyệt chiêu: {activeMascot.ultimateName}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  Hạn mức XP Game hôm nay
                </span>
                <span className="font-mono font-bold text-foreground tabular-nums">
                  {dailyGameXpUsed}/{dailyGameXpCap} XP
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-background/80 shadow-inner">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Starter Pack Notice */}
      {!loading && data?.usingStarterPack && (
        <div className="clay-panel flex flex-wrap items-center justify-between gap-3 bg-amber-50/85 dark:bg-amber-950/40 px-4 py-3 text-sm">
          <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-medium">
            <Sparkles className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>Đang dùng bộ từ khởi động. Vào lớp để chơi bằng từ vựng lớp bạn.</span>
          </div>
          <Link
            href="/learn"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "shrink-0"
            )}
          >
            <BookOpen className="mr-1.5 h-3.5 w-3.5" />
            Vào lớp
          </Link>
        </div>
      )}

      {/* Classroom Filter (if multiple classrooms) */}
      {!loading && data && data.classrooms.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground mr-1">
            Lớp học:
          </span>
          <button
            type="button"
            aria-pressed={selectedClassroomId === ""}
            onClick={() => setSelectedClassroomId("")}
            className={cn(
              "inline-flex items-center gap-1 rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition-all cursor-pointer",
              selectedClassroomId === ""
                ? "border-primary bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
            )}
          >
            {selectedClassroomId === "" && <Check className="h-3 w-3 stroke-[3]" />}
            Tất cả ({data.classrooms.length})
          </button>
          {data.classrooms.map((cls) => {
            const active = selectedClassroomId === cls.classroomId;
            return (
              <button
                key={cls.classroomId}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedClassroomId(cls.classroomId)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition-all cursor-pointer",
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                    : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                )}
              >
                {active && <Check className="h-3 w-3 stroke-[3]" />}
                {cls.classroomName}
              </button>
            );
          })}
        </div>
      )}

      {/* 3 Knowledge Tier Modes (High-Contrast Selection Cards) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
            1. Chế độ từ vựng
          </h2>
          {!loading && (
            <span className="text-xs font-mono font-bold text-muted-foreground tabular-nums">
              {filteredPool.length} từ
            </span>
          )}
        </div>

        <div className="grid gap-3.5 md:grid-cols-3">
          <button
            type="button"
            aria-pressed={mode === "review"}
            onClick={() => setMode("review")}
            className={cn(
              "clay-card-interactive relative p-4 text-left transition-all cursor-pointer",
              mode === "review"
                ? "border-[2.5px] border-emerald-500 bg-emerald-500/20 dark:bg-emerald-500/25 ring-4 ring-emerald-500/30 shadow-lg"
                : "opacity-85 hover:opacity-100"
            )}
          >
            {mode === "review" && (
              <span className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow-md">
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </span>
            )}
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 text-sm font-extrabold",
                  mode === "review"
                    ? "text-emerald-900 dark:text-emerald-100"
                    : "text-foreground"
                )}
              >
                <Shield className="h-4 w-4 text-emerald-500" />
                Ôn bài đã học
              </span>
              <Badge
                className={cn(
                  "font-mono text-[11px] font-bold",
                  mode === "review"
                    ? "bg-emerald-600 text-white hover:bg-emerald-600"
                    : "bg-secondary text-secondary-foreground"
                )}
              >
                x1.0 XP
              </Badge>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
              Từ bài đã hoàn thành ({data?.stats.learnedCount ?? 0} từ)
            </p>
          </button>

          <button
            type="button"
            aria-pressed={mode === "balanced"}
            onClick={() => setMode("balanced")}
            className={cn(
              "clay-card-interactive relative p-4 text-left transition-all cursor-pointer",
              mode === "balanced"
                ? "border-[2.5px] border-sky-500 bg-sky-500/20 dark:bg-sky-500/25 ring-4 ring-sky-500/30 shadow-lg"
                : "opacity-85 hover:opacity-100"
            )}
          >
            {mode === "balanced" && (
              <span className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-sky-500 text-white shadow-md">
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </span>
            )}
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 text-sm font-extrabold",
                  mode === "balanced"
                    ? "text-sky-900 dark:text-sky-100"
                    : "text-foreground"
                )}
              >
                <Flame className="h-4 w-4 text-sky-500" />
                Đã học + Hiện tại
              </span>
              <Badge
                className={cn(
                  "font-mono text-[11px] font-bold",
                  mode === "balanced"
                    ? "bg-sky-600 text-white hover:bg-sky-600"
                    : "bg-secondary text-secondary-foreground"
                )}
              >
                x1.3 XP
              </Badge>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
              Bài cũ &amp; đang mở (
              {(data?.stats.learnedCount ?? 0) + (data?.stats.currentCount ?? 0)}{" "}
              từ)
            </p>
          </button>

          <button
            type="button"
            aria-pressed={mode === "challenge"}
            onClick={() => setMode("challenge")}
            className={cn(
              "clay-card-interactive relative p-4 text-left transition-all cursor-pointer",
              mode === "challenge"
                ? "border-[2.5px] border-amber-500 bg-amber-500/20 dark:bg-amber-500/25 ring-4 ring-amber-500/30 shadow-lg"
                : "opacity-85 hover:opacity-100"
            )}
          >
            {mode === "challenge" && (
              <span className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-slate-950 shadow-md">
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </span>
            )}
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 text-sm font-extrabold",
                  mode === "challenge"
                    ? "text-amber-950 dark:text-amber-100"
                    : "text-foreground"
                )}
              >
                <Zap className="h-4 w-4 text-amber-500" />
                Vượt cấp
              </span>
              <Badge className="bg-amber-400 text-slate-950 hover:bg-amber-400 font-mono text-[11px] font-bold">
                ★ x1.8 XP
              </Badge>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
              Trộn thêm bài chưa học ({data?.stats.unchartedCount ?? 0} từ mới)
            </p>
          </button>
        </div>
      </section>

      {/* 3 Genuine 2D Pixel Game Cards */}
      <section className="space-y-3">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
          2. Đấu trường 2D
        </h2>

        {loading ? (
          <div className="clay-card flex items-center justify-center py-14 text-sm text-muted-foreground gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            Đang tải kho từ vựng...
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-3">
            {/* Game 1 */}
            <article className="clay-card-interactive group flex flex-col overflow-hidden">
              <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
                <Image
                  src={PIXEL_ART_ASSETS.arcadeSky}
                  alt="Phòng Thủ Sao Băng"
                  fill
                  referrerPolicy="no-referrer"
                  className="object-cover pixel-art transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-transparent" />
                {highScores.defense > 0 && (
                  <Badge className="absolute top-3 right-3 bg-amber-400 text-slate-950 font-mono text-[11px] tabular-nums font-bold">
                    <Trophy className="mr-1 h-3 w-3" />
                    {highScores.defense.toLocaleString("vi-VN")}
                  </Badge>
                )}
                <p className="absolute bottom-3 left-3 right-3 font-heading text-base font-extrabold text-white">
                  Phòng Thủ Sao Băng
                </p>
              </div>
              <div className="flex flex-1 flex-col justify-between p-4 space-y-3.5">
                <p className="text-xs text-muted-foreground">
                  Ghép cổ ngữ hoặc gõ nhanh để bắn hạ sao băng từ vựng.
                </p>
                <Button
                  type="button"
                  onClick={() => setActiveGame("defense")}
                  disabled={filteredPool.length === 0}
                  className="w-full gap-1.5 font-bold"
                >
                  <Play className="h-4 w-4" />
                  Chơi ngay
                </Button>
              </div>
            </article>

            {/* Game 2 */}
            <article className="clay-card-interactive group flex flex-col overflow-hidden">
              <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
                <Image
                  src={PIXEL_ART_ASSETS.arcadeDungeon}
                  alt="Đấu Boss Cổ Ngữ"
                  fill
                  referrerPolicy="no-referrer"
                  className="object-cover pixel-art transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-transparent" />
                {highScores.boss > 0 && (
                  <Badge className="absolute top-3 right-3 bg-amber-400 text-slate-950 font-mono text-[11px] tabular-nums font-bold">
                    <Trophy className="mr-1 h-3 w-3" />
                    {highScores.boss.toLocaleString("vi-VN")}
                  </Badge>
                )}
                <p className="absolute bottom-3 left-3 right-3 font-heading text-base font-extrabold text-white">
                  Đấu Boss Cổ Ngữ
                </p>
              </div>
              <div className="flex flex-1 flex-col justify-between p-4 space-y-3.5">
                <p className="text-xs text-muted-foreground">
                  Ghép ấn chú &amp; căn thanh chí mạng x2 cùng {activeMascot.name}.
                </p>
                <Button
                  type="button"
                  onClick={() => setActiveGame("boss")}
                  disabled={filteredPool.length === 0}
                  className="w-full gap-1.5 font-bold"
                >
                  <Swords className="h-4 w-4" />
                  Khiêu chiến
                </Button>
              </div>
            </article>

            {/* Game 3 */}
            <article className="clay-card-interactive group flex flex-col overflow-hidden">
              <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
                <Image
                  src={PIXEL_ART_ASSETS.mascotSquad}
                  alt="Nối Mạch Cổ Ngữ"
                  fill
                  referrerPolicy="no-referrer"
                  className="object-cover pixel-art transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-transparent" />
                {highScores.link > 0 && (
                  <Badge className="absolute top-3 right-3 bg-amber-400 text-slate-950 font-mono text-[11px] tabular-nums font-bold">
                    <Trophy className="mr-1 h-3 w-3" />
                    {highScores.link.toLocaleString("vi-VN")}
                  </Badge>
                )}
                <p className="absolute bottom-3 left-3 right-3 font-heading text-base font-extrabold text-white">
                  Nối Mạch Cổ Ngữ
                </p>
              </div>
              <div className="flex flex-1 flex-col justify-between p-4 space-y-3.5">
                <p className="text-xs text-muted-foreground">
                  Nối cặp Từ — Nghĩa phóng sét, giữ chuỗi combo đóng băng giờ.
                </p>
                <Button
                  type="button"
                  onClick={() => setActiveGame("link")}
                  disabled={filteredPool.length === 0}
                  className="w-full gap-1.5 font-bold"
                >
                  <Sparkles className="h-4 w-4" />
                  Mở bàn cờ
                </Button>
              </div>
            </article>
          </div>
        )}
      </section>
    </div>
  );
}
