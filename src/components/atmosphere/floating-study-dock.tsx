"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  Bell,
  BellOff,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gamepad2,
  Headphones,
  Heart,
  HelpCircle,
  Keyboard,
  Lightbulb,
  Monitor,
  Moon,
  Palette,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  AMBIENT_CHANNELS,
  COLOR_MOODS,
  HOLIDAY_PACK_LIST,
  PARTICLE_OPTIONS,
  PIXEL_SCENES,
  PIXEL_SCENE_MAP,
  SEASON_PACK_LIST,
  SEASONAL_VIBE_PACKS,
  type PetAccessoryId,
} from "@/lib/constants/atmosphere";
import {
  DAILY_QUESTS,
  MASCOT_ROSTER,
  XP_EARNING_RULES,
} from "@/lib/constants/mascots";
import { isTrustedStudyAudioEmbedUrl } from "@/lib/parsers/audio-embed-url";
import { useStudyAtmosphere } from "@/components/atmosphere/study-atmosphere-provider";
import { PixelPet } from "@/components/atmosphere/pixel-pet";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type StudioTab = "scene" | "audio" | "companion" | "theme";

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

const ACCESSORY_CHOICES: { id: PetAccessoryId; label: string }[] = [
  { id: "none", label: "Mặc định" },
  { id: "santa", label: "Mũ Noel" },
  { id: "tet", label: "Khăn Tết" },
  { id: "witch", label: "Mũ Halloween" },
  { id: "lantern", label: "Đèn Trung Thu" },
  { id: "sakura", label: "Hoa Sakura" },
  { id: "shades", label: "Kính Mùa Hè" },
  { id: "scarf", label: "Khăn Thu/Đông" },
];

export function FloatingStudyDock() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const {
    prefs,
    resolvedVibe,
    activeScene,
    activeParticle,
    activePetAccessory,
    selectedPetId,
    activeMascot,
    setSelectedPetId,
    setMascotQuietMode,
    xpTotal,
    studentLevel,
    petStage,
    petTitle,
    petMessage,
    petProgressPct,
    nextStageXp,
    petExcited,
    petAnimState,
    triggerPetReaction,
    dailyGameXpUsed,
    dailyGameXpCap,
    completedQuestsToday,
    mascotBubble,
    showMascotBubble,
    dismissMascotBubble,
    patMascot,
    ambientPlaying,
    toggleAmbientPlaying,
    setAmbientVolume,
    audioPresets,
    activeTrack,
    selectTrack,
    playerExpanded,
    setPlayerExpanded,
    setColorMood,
    applySeasonalVibe,
    setScene,
    setParticle,
    setPetAccessory,
    setBackdropOpacity,
    pomodoroPhase,
    pomodoroRunning,
    pomodoroSecondsLeft,
    togglePomodoro,
    resetPomodoro,
    setPomodoroPreset,
    switchPomodoroPhase,
    testChime,
    studioOpen,
    setStudioOpen,
    setScratchpadOpen,
    setShortcutsOpen,
  } = useStudyAtmosphere();

  const [studioTab, setStudioTab] = useState<StudioTab>("scene");
  const [moodFilter, setMoodFilter] = useState<string>("all");
  const [mascotMenuOpen, setMascotMenuOpen] = useState(false);
  const [xpGuideOpen, setXpGuideOpen] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);
  const [perchX, setPerchX] = useState(0);
  const [perchFacing, setPerchFacing] = useState<"left" | "right">("right");

  // Smooth horizontal Codex patrol on the bottom-right mini-perch when walking
  useEffect(() => {
    if (petAnimState !== "walk") return;
    let dir: 1 | -1 = -1;
    const step = () => {
      setPerchFacing(dir < 0 ? "left" : "right");
      setPerchX((prev) => {
        const next = prev + dir * 28;
        if (next <= -42) {
          dir = 1;
          return -42;
        }
        if (next >= 22) {
          dir = -1;
          return 22;
        }
        return next;
      });
    };
    const t0 = window.setTimeout(step, 80);
    const id = window.setInterval(step, 1100);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(id);
    };
  }, [petAnimState]);

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    audioPresets.forEach((p) => {
      if (p.mood_tag) set.add(p.mood_tag);
    });
    return Array.from(set);
  }, [audioPresets]);

  const filteredTracks = useMemo(() => {
    if (moodFilter === "all") return audioPresets;
    return audioPresets.filter((p) => p.mood_tag === moodFilter);
  }, [audioPresets, moodFilter]);

  const resolvedPack = SEASONAL_VIBE_PACKS[resolvedVibe];
  const sceneMeta = PIXEL_SCENE_MAP[activeScene];

  function handleQuickTip() {
    const tips = activeMascot.studyTips;
    const tip = tips[tipIndex % tips.length];
    setTipIndex((prev) => prev + 1);
    setMascotMenuOpen(false);
    showMascotBubble(tip, "default");
  }

  return (
    <>
      {/* Bottom-Right Anchor: Contextual Mascot Bubble + Quick Mascot Popover + Persistent Audio Player + Minimalist Pill Dock */}
      <div className="fixed bottom-20 right-3 sm:right-5 md:bottom-5 z-40 flex flex-col items-end gap-2.5 pointer-events-none">
        {/* 1. Persistent External Audio Mini-Player (stays mounted across routes) */}
        {activeTrack && isTrustedStudyAudioEmbedUrl(activeTrack.embed_url) && (
          <div className="clay-card pointer-events-auto w-[312px] sm:w-[340px] bg-card/95 backdrop-blur-md overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-border/70 bg-muted/45">
              <div className="min-w-0 flex items-center gap-2">
                <Headphones className="h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-foreground">
                    {activeTrack.title}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {activeTrack.mood_tag} · {activeTrack.provider.toUpperCase()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setPlayerExpanded(!playerExpanded)}
                  aria-label={playerExpanded ? "Thu gọn trình phát" : "Mở trình phát"}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {playerExpanded ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronUp className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => selectTrack(null)}
                  aria-label="Đóng trình phát nhạc"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-rose-500"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div
              className={cn(
                "w-full transition-all duration-200 overflow-hidden bg-black/5",
                playerExpanded
                  ? activeTrack.provider === "spotify"
                    ? "h-[152px]"
                    : activeTrack.provider === "soundcloud"
                      ? "h-[140px]"
                      : "h-[175px]"
                  : "h-0"
              )}
            >
              <iframe
                src={activeTrack.embed_url}
                title={activeTrack.title}
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                className="h-full w-full border-0"
              />
            </div>
          </div>
        )}

        {/* 2. Quick Interactive Mascot Popover (Click Codex Pet to interact!) */}
        {mascotMenuOpen && (
          <section
            aria-label="Tương tác cùng linh vật"
            className="clay-card pointer-events-auto w-[min(92vw,344px)] bg-card/98 backdrop-blur-xl p-4 space-y-3.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="clay-inset flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl">
                  <PixelPet
                    petId={selectedPetId}
                    stage={petStage}
                    accessory={activePetAccessory}
                    size={44}
                    animState={petAnimState}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-bold text-foreground truncate">
                      {activeMascot.name}
                    </p>
                    <span className="rounded-md bg-primary/15 px-1.5 py-0.5 text-[11px] font-mono font-semibold tabular-nums text-primary">
                      Lv.{studentLevel}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">
                    Cấp tiến hóa {petStage}/5 · {xpTotal.toLocaleString("vi-VN")} XP
                  </p>
                  <div className="mt-1.5 h-1.5 w-36 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all duration-300"
                      style={{ width: `${petProgressPct}%` }}
                    />
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMascotMenuOpen(false)}
                aria-label="Đóng hộp linh vật"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Quick actions */}
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                size="sm"
                onClick={patMascot}
                className="h-9 text-xs bg-primary text-primary-foreground hover:opacity-95"
              >
                <Heart className="mr-1.5 h-3.5 w-3.5" />
                Xoa đầu cổ vũ
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleQuickTip}
                className="h-9 text-xs"
              >
                <Lightbulb className="mr-1.5 h-3.5 w-3.5 text-amber-500" />
                Mẹo học nhanh
              </Button>
            </div>

            {/* 6-Pet Quick Switcher */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-muted-foreground">
                Chọn 1 trong 6 linh vật đồng hành
              </p>
              <div className="grid grid-cols-6 gap-1.5">
                {MASCOT_ROSTER.map((pet) => {
                  const selected = pet.id === selectedPetId;
                  return (
                    <button
                      key={pet.id}
                      type="button"
                      title={`${pet.name} — ${pet.tagline}`}
                      onClick={() => setSelectedPetId(pet.id)}
                      className={cn(
                        "flex flex-col items-center justify-center rounded-xl border p-1.5 transition-all",
                        selected
                          ? "border-primary bg-accent ring-1 ring-primary/40"
                          : "border-border bg-background hover:bg-muted"
                      )}
                    >
                      <PixelPet
                        petId={pet.id}
                        stage={Math.max(2, petStage) as 2 | 3 | 4 | 5}
                        size={26}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer shortcuts */}
            <div className="flex items-center justify-between pt-1 border-t border-border gap-2">
              <button
                type="button"
                onClick={() => setMascotQuietMode(!prefs.mascotQuietMode)}
                className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                {prefs.mascotQuietMode ? (
                  <>
                    <BellOff className="h-3.5 w-3.5" />
                    Bóng thoại: Tắt
                  </>
                ) : (
                  <>
                    <Bell className="h-3.5 w-3.5 text-primary" />
                    Bóng thoại: Bật
                  </>
                )}
              </button>
              <div className="flex items-center gap-2">
                <Link
                  href="/learn/arcade"
                  onClick={() => setMascotMenuOpen(false)}
                  className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground hover:opacity-90"
                >
                  <Gamepad2 className="h-3.5 w-3.5" />
                  Đấu Game +XP
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* 3. Contextual Codex-Style Clay Speech Bubble */}
        {mascotBubble && !mascotMenuOpen && !studioOpen && (
          <div
            role="status"
            className={cn(
              "clay-bubble pointer-events-auto relative max-w-[290px] sm:max-w-[320px] px-4 py-3 transition-all",
              mascotBubble.tone === "xp" || mascotBubble.tone === "celebrate"
                ? "ring-2 ring-primary/35"
                : ""
            )}
          >
            <div className="flex items-start gap-2.5">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-heading text-xs font-extrabold text-primary">
                    {activeMascot.name}
                  </span>
                  {mascotBubble.xpBadge && (
                    <span className="rounded-lg bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                      {mascotBubble.xpBadge}
                    </span>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-foreground">
                  {mascotBubble.text}
                </p>
              </div>
              <button
                type="button"
                onClick={dismissMascotBubble}
                aria-label="Ẩn lời nhắn linh vật"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {/* Speech Bubble Tail pointing to Codex Pet on perch */}
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 right-12 h-3.5 w-3.5 rotate-45 border-b border-r border-(--clay-border-tint) bg-popover"
            />
          </div>
        )}

        {/* 4. Codex Mini-Perch Stage + Tactile Clay Action Dock */}
        <div className="pointer-events-auto flex flex-col items-end">
          {/* Patrolling Codex Pet standing right on top of the clay dock ledge */}
          <div className="relative h-12 w-36 flex items-end justify-end pr-4 overflow-visible">
            <button
              type="button"
              onClick={() => {
                if (petAnimState === "sleep") {
                  triggerPetReaction("wave", 2200);
                  showMascotBubble(
                    `Ơ, mình vừa chợp mắt xíu! ${activeMascot.name} tỉnh táo rồi nè!`,
                    "default"
                  );
                } else {
                  triggerPetReaction("wave", 1600);
                }
                setMascotMenuOpen((prev) => !prev);
              }}
              aria-label={`Tương tác với ${activeMascot.name}`}
              aria-expanded={mascotMenuOpen}
              className="group relative flex flex-col items-center cursor-pointer transition-transform duration-1000 ease-in-out focus-visible:outline-none"
              style={{ transform: `translateX(${perchX}px)` }}
            >
              <PixelPet
                petId={selectedPetId}
                stage={petStage}
                accessory={activePetAccessory}
                size={46}
                animState={petAnimState}
                facing={perchFacing}
                excited={petExcited}
              />
              {/* Soft ground shadow on top of the clay bar */}
              <span
                aria-hidden="true"
                className="-mt-1 h-1.5 w-8 rounded-full bg-foreground/15 blur-[1px] group-hover:scale-110 transition-transform"
              />
            </button>
          </div>

          {/* Molded Clay Bottom-Right Action Pill */}
          <div className="clay-panel flex items-center gap-1.5 rounded-full bg-card/95 backdrop-blur-md px-2 py-1.5">
            {/* Mascot Status & Quick Menu Trigger */}
            <button
              type="button"
              onClick={() => setMascotMenuOpen((prev) => !prev)}
              aria-label={`Mở bảng ${activeMascot.name}`}
              aria-expanded={mascotMenuOpen}
              className={cn(
                "flex items-center gap-2 rounded-full px-2.5 py-1 transition-colors cursor-pointer",
                mascotMenuOpen
                  ? "bg-accent text-accent-foreground"
                  : "hover:bg-muted"
              )}
            >
              <span className="flex flex-col text-left leading-tight">
                <span className="font-heading text-xs font-extrabold text-foreground">
                  {pomodoroRunning
                    ? formatClock(pomodoroSecondsLeft)
                    : activeMascot.name}
                </span>
                <span className="text-[10px] font-mono tabular-nums text-muted-foreground">
                  {pomodoroRunning
                    ? pomodoroPhase === "work"
                      ? "Pomodoro"
                      : "Nghỉ ngắn"
                    : petAnimState === "sleep"
                      ? "Zzz đang ngủ"
                      : `Lv.${studentLevel} · ${xpTotal} XP`}
                </span>
              </span>
            </button>

            <span className="h-5 w-px bg-border" aria-hidden="true" />

            {/* Ambient Audio 1-Tap */}
            <button
              type="button"
              onClick={toggleAmbientPlaying}
              title={
                ambientPlaying
                  ? "Tắt âm thanh nền (Alt + M)"
                  : "Bật âm thanh nền (Alt + M)"
              }
              aria-label={ambientPlaying ? "Tắt âm thanh nền" : "Bật âm thanh nền"}
              className={cn(
                "inline-flex h-9 w-9 items-center justify-center rounded-full transition-all cursor-pointer active:scale-95",
                ambientPlaying
                  ? "bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {ambientPlaying ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>

            {/* Study Space Slide-over Trigger */}
            <button
              type="button"
              onClick={() => {
                setMascotMenuOpen(false);
                setStudioOpen(true);
              }}
              title="Mở Không gian Học tập (Alt + A)"
              aria-label="Mở Không gian Học tập"
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-all cursor-pointer active:scale-95",
                studioOpen
                  ? "bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                  : "bg-secondary text-secondary-foreground hover:brightness-95 dark:hover:brightness-110"
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Không gian</span>
            </button>
          </div>
        </div>
      </div>

      {/* Modern, Airy, Clean Slide-Over Study Atmosphere Studio Sheet */}
      <Sheet open={studioOpen} onOpenChange={setStudioOpen}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-[448px] p-0 bg-card text-card-foreground border-l border-border flex flex-col gap-0"
        >
          {/* Studio Top Header */}
          <SheetHeader className="px-6 pt-6 pb-4 border-b border-border text-left space-y-4">
            <div className="flex items-center justify-between gap-3 pr-8">
              <div className="space-y-0.5">
                <SheetTitle className="text-lg font-bold tracking-tight text-foreground">
                  Không gian Học tập
                </SheetTitle>
                <p className="text-xs text-muted-foreground">
                  Tùy chỉnh bầu không khí, âm thanh &amp; linh vật đồng hành
                </p>
              </div>
            </div>

            {/* Live Atmosphere Summary Card */}
            <div className="clay-inset flex items-center justify-between gap-3 rounded-2xl p-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative h-11 w-16 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                  {sceneMeta.image ? (
                    <Image
                      src={sceneMeta.image}
                      alt={sceneMeta.shortLabel}
                      fill
                      sizes="64px"
                      referrerPolicy="no-referrer"
                      className="object-cover pixel-art"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] font-medium text-muted-foreground">
                      Tối giản
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-foreground">
                    {resolvedPack.label}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {sceneMeta.shortLabel} ·{" "}
                    {ambientPlaying ? "Đang phát âm nền" : "Âm nền đang tắt"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setTheme(resolvedTheme === "dark" ? "light" : "dark")
                  }
                  title="Chuyển nhanh Sáng / Tối"
                  className="clay-btn-soft inline-flex h-8 w-8 items-center justify-center rounded-xl text-foreground cursor-pointer"
                >
                  {resolvedTheme === "dark" ? (
                    <Sun className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Moon className="h-4 w-4 text-indigo-500" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStudioOpen(false);
                    setScratchpadOpen(true);
                  }}
                  title="Bảng nháp luyện viết (Alt + D)"
                  className="clay-btn-soft inline-flex h-8 w-8 items-center justify-center rounded-xl text-foreground cursor-pointer"
                >
                  <PenTool className="h-3.5 w-3.5 text-primary" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStudioOpen(false);
                    setShortcutsOpen(true);
                  }}
                  title="Phím tắt (?)"
                  className="clay-btn-soft inline-flex h-8 w-8 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <Keyboard className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Clean 4-Tab Clay Segmented Bar */}
            <div className="clay-inset grid grid-cols-4 gap-1 rounded-2xl p-1">
              {(
                [
                  { id: "scene", label: "Cảnh & Mùa", icon: Sparkles },
                  { id: "audio", label: "Âm thanh", icon: Headphones },
                  { id: "companion", label: "Linh vật", icon: Timer },
                  { id: "theme", label: "Giao diện", icon: Palette },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = studioTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStudioTab(tab.id)}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-xl py-2 px-2 text-xs font-bold transition-all cursor-pointer",
                      active
                        ? "bg-card text-foreground shadow-(--clay-shadow-sm)"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </SheetHeader>

          {/* Airy Scrollable Studio Body */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
            {/* TAB 1: SCENES, SEASONS & PARTICLES */}
            {studioTab === "scene" && (
              <>
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      Không khí 4 Mùa &amp; Lễ hội
                    </h3>
                    <button
                      type="button"
                      onClick={() => applySeasonalVibe("auto", false)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                        prefs.seasonalVibe === "auto"
                          ? "border-primary bg-accent text-accent-foreground"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      Tự động theo lịch
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {SEASON_PACK_LIST.map((pack) => {
                      const selected =
                        prefs.seasonalVibe === pack.id ||
                        (prefs.seasonalVibe === "auto" &&
                          resolvedVibe === pack.id);
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          onClick={() => applySeasonalVibe(pack.id, false)}
                          className={cn(
                            "rounded-xl border py-2.5 text-xs font-semibold transition-all",
                            selected
                              ? "border-primary bg-accent text-accent-foreground"
                              : "border-border bg-background text-foreground hover:bg-muted"
                          )}
                        >
                          {pack.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {HOLIDAY_PACK_LIST.map((pack) => {
                      const selected =
                        prefs.seasonalVibe === pack.id ||
                        (prefs.seasonalVibe === "auto" &&
                          resolvedVibe === pack.id);
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          onClick={() => applySeasonalVibe(pack.id, false)}
                          className={cn(
                            "rounded-xl border px-3.5 py-2.5 text-left transition-all",
                            selected
                              ? "border-primary bg-accent text-accent-foreground"
                              : "border-border bg-background text-foreground hover:bg-muted"
                          )}
                        >
                          <p className="text-xs font-semibold">
                            {pack.shortLabel}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-1">
                            {pack.tagline}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="space-y-3 pt-2 border-t border-border">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-foreground">
                      Ảnh nền Pixel
                    </h3>
                    {activeScene !== "none" && (
                      <span className="text-xs font-mono tabular-nums text-muted-foreground">
                        Độ rõ {Math.round(prefs.backdropOpacity * 100)}%
                      </span>
                    )}
                  </div>

                  {/* Clean 2-column 16:9 visual thumbnails */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {PIXEL_SCENES.map((scene) => {
                      const active = activeScene === scene.id;
                      return (
                        <button
                          key={scene.id}
                          type="button"
                          onClick={() => setScene(scene.id)}
                          className={cn(
                            "group relative overflow-hidden rounded-xl border text-left transition-all",
                            active
                              ? "border-primary ring-2 ring-primary/30"
                              : "border-border hover:border-foreground/30"
                          )}
                        >
                          {scene.image ? (
                            <div className="relative aspect-[16/9] w-full">
                              <Image
                                src={scene.image}
                                alt={scene.shortLabel}
                                fill
                                sizes="200px"
                                referrerPolicy="no-referrer"
                                className="object-cover pixel-art"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                              <span className="absolute bottom-2 left-2.5 right-2 truncate text-xs font-semibold text-white">
                                {scene.shortLabel}
                              </span>
                            </div>
                          ) : (
                            <div className="flex aspect-[16/9] w-full items-center justify-center bg-muted/60 text-xs font-semibold text-muted-foreground">
                              {scene.shortLabel}
                            </div>
                          )}
                          {active && (
                            <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {activeScene !== "none" && (
                    <div className="rounded-xl border border-border bg-muted/30 px-4 py-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-foreground">
                          Độ đậm ảnh nền (giữ chữ luôn dễ đọc)
                        </span>
                        <span className="font-mono tabular-nums text-muted-foreground">
                          {Math.round(prefs.backdropOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.08}
                        max={0.65}
                        step={0.02}
                        value={prefs.backdropOpacity}
                        onChange={(e) =>
                          setBackdropOpacity(Number(e.target.value))
                        }
                        aria-label="Độ rõ ảnh nền pixel"
                        className="w-full accent-primary cursor-pointer"
                      />
                    </div>
                  )}
                </section>

                <section className="space-y-3 pt-2 border-t border-border">
                  <h3 className="text-sm font-semibold text-foreground">
                    Hiệu ứng hạt rơi
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {PARTICLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setParticle(opt.id)}
                        className={cn(
                          "rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors",
                          activeParticle === opt.id
                            ? "border-primary bg-accent text-accent-foreground"
                            : "border-border bg-background text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            {/* TAB 2: AMBIENT MIXER & CURATED LO-FI */}
            {studioTab === "audio" && (
              <>
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">
                        Âm thanh tự nhiên (Trộn nhiều lớp)
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Chạy nền xuyên trang · Phím tắt Alt + M
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={ambientPlaying ? "default" : "outline"}
                      onClick={toggleAmbientPlaying}
                      className="h-9 px-3 text-xs"
                    >
                      {ambientPlaying ? (
                        <>
                          <Volume2 className="mr-1.5 h-4 w-4" />
                          Đang phát
                        </>
                      ) : (
                        <>
                          <VolumeX className="mr-1.5 h-4 w-4" />
                          Đang tắt
                        </>
                      )}
                    </Button>
                  </div>

                  <div className="space-y-3 rounded-2xl border border-border bg-muted/25 p-4">
                    {AMBIENT_CHANNELS.map((ch) => {
                      const val = prefs.ambientVolumes[ch.id] ?? 0;
                      return (
                        <div key={ch.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <div>
                              <span className="font-semibold text-foreground">
                                {ch.label}
                              </span>
                              <span className="ml-2 text-[11px] text-muted-foreground">
                                {ch.description}
                              </span>
                            </div>
                            <span className="font-mono tabular-nums text-xs text-muted-foreground shrink-0">
                              {Math.round(val * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={val}
                            onChange={(e) =>
                              setAmbientVolume(ch.id, Number(e.target.value))
                            }
                            aria-label={`Âm lượng ${ch.label}`}
                            className="w-full h-1.5 accent-primary cursor-pointer"
                          />
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="space-y-3 pt-2 border-t border-border">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">
                        Nhạc Lo-fi &amp; Mùa lễ hội
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Danh sách do Quản trị viên tuyển chọn
                      </p>
                    </div>
                    {activeTrack && (
                      <button
                        type="button"
                        onClick={() => selectTrack(null)}
                        className="text-xs font-medium text-rose-600 hover:underline"
                      >
                        Dừng phát
                      </button>
                    )}
                  </div>

                  {availableTags.length > 1 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      <button
                        type="button"
                        onClick={() => setMoodFilter("all")}
                        className={cn(
                          "shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                          moodFilter === "all"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground hover:text-foreground"
                        )}
                      >
                        Tất cả
                      </button>
                      {availableTags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setMoodFilter(tag)}
                          className={cn(
                            "shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                            moodFilter === tag
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}

                  {filteredTracks.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground leading-relaxed">
                      Chưa có kênh nhạc nào được Admin thêm. Bạn có thể bật
                      tiếng mưa, lò sưởi hoặc nhiễu nâu ở phía trên!
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredTracks.map((track) => {
                        const isPlaying = activeTrack?.id === track.id;
                        return (
                          <button
                            key={track.id}
                            type="button"
                            onClick={() =>
                              selectTrack(isPlaying ? null : track)
                            }
                            className={cn(
                              "w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors",
                              isPlaying
                                ? "border-primary bg-accent text-accent-foreground"
                                : "border-border bg-background hover:bg-muted"
                            )}
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold">
                                {track.title}
                              </p>
                              <p className="text-[11px] text-muted-foreground mt-0.5">
                                {track.mood_tag} · {track.provider.toUpperCase()}
                              </p>
                            </div>
                            <span className="shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-primary">
                              {isPlaying ? (
                                <Pause className="h-4 w-4" />
                              ) : (
                                <Play className="h-4 w-4 ml-0.5" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              </>
            )}

            {/* TAB 3: 6 COLLECTIBLE MASCOTS, XP ECONOMY, DAILY QUESTS & POMODORO */}
            {studioTab === "companion" && (
              <>
                {/* Active Mascot & Transparent XP Card */}
                <section className="rounded-2xl border border-border bg-muted/25 p-4 space-y-4">
                  <div className="flex items-center gap-3.5">
                    <button
                      type="button"
                      onClick={patMascot}
                      title="Bấm để xoa đầu cổ vũ"
                      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-border bg-card shadow-xs hover:scale-105 transition-transform"
                    >
                      <PixelPet
                        petId={selectedPetId}
                        stage={petStage}
                        accessory={activePetAccessory}
                        size={50}
                        excited={petExcited}
                      />
                    </button>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-foreground truncate">
                          {petTitle}
                        </p>
                        <span className="rounded-md bg-primary/15 px-2 py-0.5 text-xs font-mono font-bold tabular-nums text-primary shrink-0">
                          Lv.{studentLevel}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-snug">
                        {petMessage}
                      </p>
                      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full bg-primary transition-all duration-300"
                          style={{ width: `${petProgressPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-muted-foreground">
                        <span>{xpTotal.toLocaleString("vi-VN")} XP</span>
                        <span>
                          {nextStageXp
                            ? `Còn ${Math.max(0, nextStageXp - xpTotal)} XP lên cấp ${petStage + 1}`
                            : "Cấp tiến hóa tối đa 5/5"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Game XP Cap + XP Guide Toggle */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border text-xs">
                    <span className="text-muted-foreground tabular-nums">
                      XP Game hôm nay:{" "}
                      <strong className="text-foreground">
                        {dailyGameXpUsed}/{dailyGameXpCap}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setXpGuideOpen((prev) => !prev)}
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      {xpGuideOpen ? "Ẩn cách kiếm XP" : "Cách kiếm XP?"}
                    </button>
                  </div>

                  {xpGuideOpen && (
                    <div className="rounded-xl border border-border bg-card p-3 space-y-2">
                      {XP_EARNING_RULES.map((rule) => (
                        <div
                          key={rule.source}
                          className="flex items-start justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-foreground">
                              {rule.label}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {rule.description}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            {rule.xpText}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* 3 Daily Quests */}
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                      <Trophy className="h-4 w-4 text-amber-500" />
                      Nhiệm vụ hằng ngày
                    </h3>
                    <span className="text-xs font-mono tabular-nums text-muted-foreground">
                      {completedQuestsToday.length}/{DAILY_QUESTS.length} xong
                    </span>
                  </div>
                  <div className="space-y-2">
                    {DAILY_QUESTS.map((q) => {
                      const done = completedQuestsToday.includes(q.id);
                      return (
                        <div
                          key={q.id}
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition-colors",
                            done
                              ? "border-emerald-500/40 bg-emerald-500/10"
                              : "border-border bg-background"
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CheckCircle2
                              className={cn(
                                "h-4 w-4 shrink-0",
                                done
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-muted-foreground/40"
                              )}
                            />
                            <span
                              className={cn(
                                "truncate font-medium",
                                done
                                  ? "line-through text-muted-foreground"
                                  : "text-foreground"
                              )}
                            >
                              {q.title}
                            </span>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] font-semibold text-primary">
                            +{q.rewardXp} XP
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* 6 Collectible Pixel Mascots Roster */}
                <section className="space-y-2.5 pt-2 border-t border-border">
                  <h3 className="text-sm font-semibold text-foreground">
                    Bộ sưu tập 6 Linh vật Pixel
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    {MASCOT_ROSTER.map((pet) => {
                      const active = pet.id === selectedPetId;
                      return (
                        <button
                          key={pet.id}
                          type="button"
                          onClick={() => setSelectedPetId(pet.id)}
                          className={cn(
                            "flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all",
                            active
                              ? "border-primary bg-accent ring-1 ring-primary/30"
                              : "border-border bg-background hover:bg-muted"
                          )}
                        >
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted/50">
                            <PixelPet
                              petId={pet.id}
                              stage={Math.max(2, petStage) as 2 | 3 | 4 | 5}
                              accessory={activePetAccessory}
                              size={36}
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-foreground">
                              {pet.name}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {pet.tagline}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Seasonal Accessories */}
                  <div className="space-y-1.5 pt-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Phụ kiện mùa &amp; lễ hội
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {ACCESSORY_CHOICES.map((acc) => (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => setPetAccessory(acc.id)}
                          className={cn(
                            "rounded-lg border px-2.5 py-1 text-xs transition-colors",
                            activePetAccessory === acc.id
                              ? "border-primary bg-accent text-accent-foreground font-semibold"
                              : "border-border bg-background text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {acc.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>

                {/* Clean Pomodoro Focus Timer */}
                <section className="rounded-2xl border border-border bg-muted/25 p-4 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex rounded-xl bg-muted p-1 text-xs">
                      <button
                        type="button"
                        onClick={() => switchPomodoroPhase("work")}
                        className={cn(
                          "rounded-lg px-3 py-1 font-semibold transition-colors",
                          pomodoroPhase === "work"
                            ? "bg-card text-foreground shadow-xs"
                            : "text-muted-foreground"
                        )}
                      >
                        Tập trung (+35 XP)
                      </button>
                      <button
                        type="button"
                        onClick={() => switchPomodoroPhase("break")}
                        className={cn(
                          "rounded-lg px-3 py-1 font-semibold transition-colors",
                          pomodoroPhase === "break"
                            ? "bg-card text-foreground shadow-xs"
                            : "text-muted-foreground"
                        )}
                      >
                        Nghỉ ngắn
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={testChime}
                      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      Thử chuông
                    </button>
                  </div>

                  <div className="text-center py-1">
                    <p className="text-4xl font-bold tracking-tight font-mono tabular-nums text-foreground">
                      {formatClock(pomodoroSecondsLeft)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                      Đã hoàn thành {prefs.completedPomodoros} phiên · Alt + P
                    </p>
                  </div>

                  <div className="flex items-center justify-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={togglePomodoro}
                      className="min-h-10 px-6"
                    >
                      {pomodoroRunning ? (
                        <>
                          <Pause className="mr-1.5 h-4 w-4" />
                          Tạm dừng
                        </>
                      ) : (
                        <>
                          <Play className="mr-1.5 h-4 w-4" />
                          Bắt đầu
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={resetPomodoro}
                      className="min-h-10"
                      aria-label="Đặt lại đồng hồ"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: "15 / 3 phút", work: 15, brk: 3 },
                      { label: "25 / 5 phút", work: 25, brk: 5 },
                      { label: "50 / 10 phút", work: 50, brk: 10 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          setPomodoroPreset(preset.work, preset.brk)
                        }
                        className={cn(
                          "rounded-lg border py-1.5 text-xs font-medium tabular-nums transition-colors",
                          prefs.pomodoroWorkMinutes === preset.work
                            ? "border-primary bg-accent text-accent-foreground"
                            : "border-border bg-background text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            {/* TAB 4: GLOBAL DARK/LIGHT MODE & 4 COLOR MOODS */}
            {studioTab === "theme" && (
              <>
                <section className="space-y-3">
                  <h3 className="text-sm font-semibold text-foreground">
                    Chế độ Sáng / Tối toàn ứng dụng
                  </h3>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        { id: "light", label: "Sáng", icon: Sun },
                        { id: "dark", label: "Tối", icon: Moon },
                        { id: "system", label: "Hệ thống", icon: Monitor },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const active = (theme ?? "light") === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTheme(opt.id)}
                          className={cn(
                            "flex flex-col items-center justify-center gap-2 rounded-2xl border py-4 text-xs font-semibold transition-all",
                            active
                              ? "border-primary bg-accent text-accent-foreground"
                              : "border-border bg-background text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <Icon className="h-5 w-5" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="space-y-3 pt-2 border-t border-border">
                  <h3 className="text-sm font-semibold text-foreground">
                    4 Bảng màu chủ đề
                  </h3>
                  <div className="grid grid-cols-1 gap-2.5">
                    {COLOR_MOODS.map((mood) => {
                      const active = prefs.colorMood === mood.id;
                      return (
                        <button
                          key={mood.id}
                          type="button"
                          onClick={() => setColorMood(mood.id)}
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left transition-all",
                            active
                              ? "border-primary bg-accent/70 ring-1 ring-primary/30"
                              : "border-border bg-background hover:bg-muted/60"
                          )}
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground">
                              {mood.label}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {mood.description}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className="h-5 w-5 rounded-full border border-black/15"
                              style={{ backgroundColor: mood.swatchLight }}
                            />
                            <span
                              className="h-5 w-5 rounded-full border border-white/20"
                              style={{ backgroundColor: mood.swatchDark }}
                            />
                            <span
                              className="h-5 w-5 rounded-full"
                              style={{ backgroundColor: mood.accentDot }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
