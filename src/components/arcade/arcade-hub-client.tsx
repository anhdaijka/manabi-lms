"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  BookOpen,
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
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-2xl bg-secondary px-3.5 py-1.5 text-xs font-bold text-secondary-foreground shadow-(--clay-shadow-sm)">
              <Gamepad2 className="h-3.5 w-3.5 text-primary" />
              Manabi Arcade · Học qua 3 Game 2D Pixel
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-black tracking-tight text-foreground">
              Vừa chơi vừa ôn bài học thật — Nhận XP nuôi Linh vật!
            </h1>
            <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
              Mọi thử thách trong 3 tựa game 2D đều được rút trích trực tiếp từ
              Flashcard và bảng từ vựng trong lớp học của bạn. Chọn chế độ{" "}
              <span className="font-semibold text-foreground">
                Ôn bài đã học
              </span>{" "}
              để nắm chắc kiến thức, hoặc bật{" "}
              <span className="font-semibold text-amber-600 dark:text-amber-400">
                Vượt cấp (kiến thức chưa học) để săn thưởng x1.8 XP!
              </span>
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

      {/* Starter Pack / Context Info Banner */}
      {!loading && data?.usingStarterPack && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/60 dark:border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 text-sm">
          <div className="flex items-center gap-2.5 text-amber-900 dark:text-amber-200">
            <Sparkles className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Bạn đang chơi với <strong>Gói Khởi Động Đa Ngôn Ngữ</strong>. Khi
              tham gia lớp học có bài giảng & Flashcard, game sẽ tự động dùng
              chính từ vựng lớp bạn!
            </span>
          </div>
          <Link
            href="/learn"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "shrink-0"
            )}
          >
            <BookOpen className="mr-1.5 h-3.5 w-3.5" />
            Vào lớp học
          </Link>
        </div>
      )}

      {/* Classroom Filter (if multiple classrooms) */}
      {!loading && data && data.classrooms.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mr-1">
            Nguồn bài học:
          </span>
          <button
            type="button"
            onClick={() => setSelectedClassroomId("")}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              selectedClassroomId === ""
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            Tất cả lớp ({data.classrooms.length})
          </button>
          {data.classrooms.map((cls) => (
            <button
              key={cls.classroomId}
              type="button"
              onClick={() => setSelectedClassroomId(cls.classroomId)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                selectedClassroomId === cls.classroomId
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              {cls.classroomName}
            </button>
          ))}
        </div>
      )}

      {/* 3 Knowledge Tier Modes */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
            1. Chọn cấp độ kiến thức cho ván chơi
          </h2>
          {!loading && (
            <span className="text-xs text-muted-foreground tabular-nums">
              Kho sẵn sàng: {filteredPool.length} mục từ
            </span>
          )}
        </div>

        <div className="grid gap-3.5 md:grid-cols-3">
          <button
            type="button"
            onClick={() => setMode("review")}
            className={cn(
              "clay-card-interactive p-4 text-left transition-all",
              mode === "review" &&
                "border-emerald-500/80 bg-emerald-500/12 ring-2 ring-emerald-500/30"
            )}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-foreground">
                <Shield className="h-4 w-4 text-emerald-500" />
                Ôn bài đã học
              </span>
              <Badge variant="secondary" className="font-mono text-[11px]">
                x1.0 XP
              </Badge>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
              Chỉ lấy từ vựng từ các bài bạn đã đánh dấu hoàn thành (
              <span className="font-semibold text-foreground tabular-nums">
                {data?.stats.learnedCount ?? 0} từ
              </span>
              ). Chơi nhẹ nhàng, ghi nhớ chắc chắn.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode("balanced")}
            className={cn(
              "clay-card-interactive p-4 text-left transition-all",
              mode === "balanced" &&
                "border-sky-500/80 bg-sky-500/12 ring-2 ring-sky-500/30"
            )}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-foreground">
                <Flame className="h-4 w-4 text-sky-500" />
                Đã học + Bài hiện tại
              </span>
              <Badge variant="secondary" className="font-mono text-[11px]">
                x1.3 XP
              </Badge>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
              Kết hợp bài cũ và bài đang mở (
              <span className="font-semibold text-foreground tabular-nums">
                {(data?.stats.learnedCount ?? 0) +
                  (data?.stats.currentCount ?? 0)}{" "}
                từ
              </span>
              ). Cân bằng hoàn hảo giữa ôn tập và thực chiến.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode("challenge")}
            className={cn(
              "clay-card-interactive p-4 text-left transition-all",
              mode === "challenge" &&
                "border-amber-500/80 bg-amber-500/12 ring-2 ring-amber-500/30"
            )}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-foreground">
                <Zap className="h-4 w-4 text-amber-500" />
                Thử thách Vượt cấp
              </span>
              <Badge className="bg-amber-400 text-slate-950 hover:bg-amber-400 font-mono text-[11px] font-bold">
                ★ x1.8 XP
              </Badge>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
              Trộn thêm từ vựng ở bài chưa học (
              <span className="font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                {data?.stats.unchartedCount ?? 0} từ mới
              </span>
              ). Đoán đúng cổ ngữ Vàng nhận thưởng XP cực đậm!
            </p>
          </button>
        </div>
      </section>

      {/* 3 Genuine 2D Pixel Game Cards */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
          2. Chọn đấu trường 2D Pixel
        </h2>

        {loading ? (
          <div className="clay-card flex items-center justify-center py-16 text-sm text-muted-foreground gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            Đang tổng hợp kho từ vựng từ các bài học của bạn...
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
                <Badge className="absolute top-3 left-3 bg-slate-950/80 text-white border border-white/15 backdrop-blur-sm">
                  2D Action Canvas
                </Badge>
                {highScores.defense > 0 && (
                  <Badge className="absolute top-3 right-3 bg-amber-400 text-slate-950 font-mono text-[11px] tabular-nums font-bold">
                    <Trophy className="mr-1 h-3 w-3" />
                    {highScores.defense.toLocaleString("vi-VN")}
                  </Badge>
                )}
                <p className="absolute bottom-3 left-3 right-3 text-base font-extrabold text-white">
                  Phòng Thủ Sao Băng
                </p>
              </div>
              <div className="flex flex-1 flex-col justify-between p-4 space-y-4">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Sao băng từ vựng lao xuống tháp canh! Ghép nhanh các mảnh cổ
                  ngữ hoặc gõ đáp án để {activeMascot.name} bắn tia sáng phá tan
                  thiên thạch & kích hoạt Tuyệt Chiêu.
                </p>
                <Button
                  type="button"
                  onClick={() => setActiveGame("defense")}
                  disabled={filteredPool.length === 0}
                  className="w-full gap-1.5 font-bold"
                >
                  <Play className="h-4 w-4" />
                  Bắt đầu phòng thủ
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
                <Badge className="absolute top-3 left-3 bg-slate-950/80 text-white border border-white/15 backdrop-blur-sm">
                  2D Pixel RPG
                </Badge>
                {highScores.boss > 0 && (
                  <Badge className="absolute top-3 right-3 bg-amber-400 text-slate-950 font-mono text-[11px] tabular-nums font-bold">
                    <Trophy className="mr-1 h-3 w-3" />
                    {highScores.boss.toLocaleString("vi-VN")}
                  </Badge>
                )}
                <p className="absolute bottom-3 left-3 right-3 text-base font-extrabold text-white">
                  Đấu Boss Cổ Ngữ
                </p>
              </div>
              <div className="flex flex-1 flex-col justify-between p-4 space-y-4">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Cùng {activeMascot.name} chinh phục 3 tầng quái vật & Golem
                  Hoàng Kim! Ghép ấn chú rồi căn chuẩn Thanh Tụ Lực để tung đòn
                  Chí Mạng x2 sát thương!
                </p>
                <Button
                  type="button"
                  onClick={() => setActiveGame("boss")}
                  disabled={filteredPool.length === 0}
                  className="w-full gap-1.5 font-bold"
                >
                  <Swords className="h-4 w-4" />
                  Khiêu chiến Boss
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
                <Badge className="absolute top-3 left-3 bg-slate-950/80 text-white border border-white/15 backdrop-blur-sm">
                  2D Spatial Board
                </Badge>
                {highScores.link > 0 && (
                  <Badge className="absolute top-3 right-3 bg-amber-400 text-slate-950 font-mono text-[11px] tabular-nums font-bold">
                    <Trophy className="mr-1 h-3 w-3" />
                    {highScores.link.toLocaleString("vi-VN")}
                  </Badge>
                )}
                <p className="absolute bottom-3 left-3 right-3 text-base font-extrabold text-white">
                  Nối Mạch Cổ Ngữ
                </p>
              </div>
              <div className="flex flex-1 flex-col justify-between p-4 space-y-4">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Phóng tia sét kết nối cặp Từ — Nghĩa trên bàn cờ cổ ngữ 2
                  vòng! Nghe phát âm chuẩn ngay khi ghép đúng, giữ chuỗi Combo
                  x4 để nhận Đóng Băng thời gian.
                </p>
                <Button
                  type="button"
                  onClick={() => setActiveGame("link")}
                  disabled={filteredPool.length === 0}
                  className="w-full gap-1.5 font-bold"
                >
                  <Sparkles className="h-4 w-4" />
                  Khai mở bàn cờ
                </Button>
              </div>
            </article>
          </div>
        )}
      </section>
    </div>
  );
}
