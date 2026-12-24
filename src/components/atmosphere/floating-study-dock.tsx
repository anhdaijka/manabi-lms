"use client";

import { Suspense, useMemo, useState } from "react";
import Image from "next/image";
import { useTheme } from "next-themes";
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Headphones,
  HelpCircle,
  Keyboard,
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
import { FreeRoamingPetCompanion } from "@/components/atmosphere/free-roaming-pet";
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
    setSelectedPetId,
    xpTotal,
    studentLevel,
    petStage,
    petTitle,
    petProgressPct,
    nextStageXp,
    petExcited,
    dailyGameXpUsed,
    dailyGameXpCap,
    completedQuestsToday,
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
  const [xpGuideOpen, setXpGuideOpen] = useState(false);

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

  return (
    <>
      {/* Global Free-Roaming Draggable Pet Layer (hidden on Landing `/`) */}
      <Suspense fallback={null}>
        <FreeRoamingPetCompanion />
      </Suspense>

      {/* Bottom-Right Minimalist Study Action Dock */}
      <div className="fixed bottom-20 right-3 sm:right-5 md:bottom-5 z-40 flex flex-col items-end gap-2.5 pointer-events-none">
        {/* Persistent External Audio Mini-Player */}
        {activeTrack && isTrustedStudyAudioEmbedUrl(activeTrack.embed_url) && (
          <div className="clay-card pointer-events-auto w-[308px] sm:w-[336px] bg-card/95 backdrop-blur-md overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-border/70 bg-muted/45">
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
                  aria-label={playerExpanded ? "Thu gọn" : "Mở rộng"}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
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
                  aria-label="Đóng trình phát"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-rose-500 cursor-pointer"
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

        {/* Compact Clay Pill Bar: [Pomodoro] | [Audio] | [Không gian] */}
        <div className="clay-panel pointer-events-auto flex items-center gap-1.5 rounded-full bg-card/95 backdrop-blur-md px-2 py-1.5">
          {/* Pomodoro 1-tap toggle / live clock */}
          <button
            type="button"
            onClick={() => {
              if (pomodoroRunning) {
                togglePomodoro();
              } else {
                setStudioTab("companion");
                setStudioOpen(true);
              }
            }}
            title={pomodoroRunning ? "Tạm dừng Pomodoro" : "Mở Pomodoro"}
            aria-label="Pomodoro"
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-mono font-bold tabular-nums transition-all cursor-pointer active:scale-95",
              pomodoroRunning
                ? "bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <Timer className="h-3.5 w-3.5 shrink-0" />
            <span>{formatClock(pomodoroSecondsLeft)}</span>
          </button>

          <span className="h-5 w-px bg-border" aria-hidden="true" />

          {/* Ambient Audio 1-Tap */}
          <button
            type="button"
            onClick={toggleAmbientPlaying}
            title={ambientPlaying ? "Tắt âm nền (Alt+M)" : "Bật âm nền (Alt+M)"}
            aria-label={ambientPlaying ? "Tắt âm nền" : "Bật âm nền"}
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
            onClick={() => setStudioOpen(true)}
            title="Không gian học tập (Alt+A)"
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

      {/* Study Atmosphere Studio Sheet */}
      <Sheet open={studioOpen} onOpenChange={setStudioOpen}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-[448px] p-0 bg-card text-card-foreground border-l border-border flex flex-col gap-0"
        >
          {/* Studio Top Header */}
          <SheetHeader className="px-6 pt-5 pb-4 border-b border-border text-left space-y-3.5">
            <div className="flex items-center justify-between gap-3 pr-8">
              <SheetTitle className="font-heading text-lg font-extrabold tracking-tight text-foreground">
                Không gian Học tập
              </SheetTitle>
            </div>

            {/* Live Atmosphere Compact Strip */}
            <div className="clay-inset flex items-center justify-between gap-3 rounded-2xl p-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative h-10 w-14 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                  {sceneMeta.image ? (
                    <Image
                      src={sceneMeta.image}
                      alt={sceneMeta.shortLabel}
                      fill
                      sizes="56px"
                      referrerPolicy="no-referrer"
                      className="object-cover pixel-art"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold text-muted-foreground">
                      Tối giản
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-foreground">
                    {resolvedPack.label}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {sceneMeta.shortLabel}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setTheme(resolvedTheme === "dark" ? "light" : "dark")
                  }
                  title="Sáng / Tối"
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
                  title="Bảng nháp (Alt+D)"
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

            {/* High-Contrast 4-Tab Segmented Bar */}
            <div className="clay-inset grid grid-cols-4 gap-1.5 rounded-2xl p-1.5">
              {(
                [
                  { id: "scene", label: "Cảnh", icon: Sparkles },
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
                    aria-pressed={active}
                    onClick={() => setStudioTab(tab.id)}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-xl py-2 px-2 text-xs font-bold transition-all cursor-pointer",
                      active
                        ? "bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                        : "text-muted-foreground hover:bg-card/70 hover:text-foreground"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </SheetHeader>

          {/* Studio Body */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
            {/* TAB 1: SCENES, SEASONS & PARTICLES */}
            {studioTab === "scene" && (
              <>
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-foreground">
                      4 Mùa &amp; Lễ hội
                    </h3>
                    <button
                      type="button"
                      aria-pressed={prefs.seasonalVibe === "auto"}
                      onClick={() => applySeasonalVibe("auto", false)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-xl border-2 px-2.5 py-1 text-xs font-bold transition-all cursor-pointer",
                        prefs.seasonalVibe === "auto"
                          ? "border-primary bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                          : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                      )}
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      Tự động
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
                          aria-pressed={selected}
                          onClick={() => applySeasonalVibe(pack.id, false)}
                          className={cn(
                            "relative flex items-center justify-center gap-1 rounded-xl border-2 py-2.5 text-xs font-bold transition-all cursor-pointer",
                            selected
                              ? "border-primary bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                              : "border-border bg-background text-foreground hover:border-primary/40 hover:bg-muted/70"
                          )}
                        >
                          {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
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
                          aria-pressed={selected}
                          onClick={() => applySeasonalVibe(pack.id, false)}
                          className={cn(
                            "relative rounded-2xl border-2 px-3.5 py-2.5 text-left transition-all cursor-pointer",
                            selected
                              ? "clay-selected"
                              : "border-border bg-background text-foreground hover:border-primary/40 hover:bg-muted/60"
                          )}
                        >
                          {selected && (
                            <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          )}
                          <p className="pr-5 text-xs font-bold text-foreground">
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
                    <h3 className="text-sm font-bold text-foreground">
                      Ảnh nền Pixel
                    </h3>
                    {activeScene !== "none" && (
                      <span className="text-xs font-mono tabular-nums text-muted-foreground">
                        {Math.round(prefs.backdropOpacity * 100)}%
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {PIXEL_SCENES.map((scene) => {
                      const active = activeScene === scene.id;
                      return (
                        <button
                          key={scene.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setScene(scene.id)}
                          className={cn(
                            "group relative overflow-hidden rounded-2xl border-2 text-left transition-all cursor-pointer",
                            active
                              ? "border-primary ring-4 ring-primary/30 shadow-(--clay-shadow-primary) scale-[1.02]"
                              : "border-border hover:border-primary/50"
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
                              <span className="absolute bottom-2 left-2.5 right-2 truncate text-xs font-bold text-white">
                                {scene.shortLabel}
                              </span>
                            </div>
                          ) : (
                            <div
                              className={cn(
                                "flex aspect-[16/9] w-full items-center justify-center text-xs font-bold",
                                active
                                  ? "bg-primary/15 text-primary"
                                  : "bg-muted/60 text-muted-foreground"
                              )}
                            >
                              {scene.shortLabel}
                            </div>
                          )}
                          {active && (
                            <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md">
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {activeScene !== "none" && (
                    <div className="clay-inset rounded-2xl px-4 py-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground">
                          Độ rõ ảnh nền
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
                  <h3 className="text-sm font-bold text-foreground">
                    Hiệu ứng hạt rơi
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {PARTICLE_OPTIONS.map((opt) => {
                      const active = activeParticle === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setParticle(opt.id)}
                          className={cn(
                            "flex items-center justify-between rounded-xl border-2 px-3 py-2 text-left text-xs font-bold transition-all cursor-pointer",
                            active
                              ? "border-primary bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                              : "border-border bg-background text-foreground hover:border-primary/40 hover:bg-muted/60"
                          )}
                        >
                          <span className="truncate">{opt.label}</span>
                          {active && (
                            <Check className="h-3.5 w-3.5 shrink-0 stroke-[3]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {/* TAB 2: AMBIENT MIXER & CURATED LO-FI */}
            {studioTab === "audio" && (
              <>
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-foreground">
                      Âm thanh tự nhiên
                    </h3>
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

                  <div className="clay-inset space-y-3.5 rounded-2xl p-4">
                    {AMBIENT_CHANNELS.map((ch) => {
                      const val = prefs.ambientVolumes[ch.id] ?? 0;
                      return (
                        <div key={ch.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-foreground">
                              {ch.label}
                            </span>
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
                    <h3 className="text-sm font-bold text-foreground">
                      Nhạc Lo-fi
                    </h3>
                    {activeTrack && (
                      <button
                        type="button"
                        onClick={() => selectTrack(null)}
                        className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        Dừng phát
                      </button>
                    )}
                  </div>

                  {availableTags.length > 1 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      <button
                        type="button"
                        aria-pressed={moodFilter === "all"}
                        onClick={() => setMoodFilter("all")}
                        className={cn(
                          "shrink-0 rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition-all cursor-pointer",
                          moodFilter === "all"
                            ? "border-primary bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                            : "border-transparent bg-muted text-muted-foreground hover:text-foreground"
                        )}
                      >
                        Tất cả
                      </button>
                      {availableTags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          aria-pressed={moodFilter === tag}
                          onClick={() => setMoodFilter(tag)}
                          className={cn(
                            "shrink-0 rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition-all cursor-pointer",
                            moodFilter === tag
                              ? "border-primary bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                              : "border-transparent bg-muted text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}

                  {filteredTracks.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                      Chưa có kênh nhạc Lo-fi nào.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredTracks.map((track) => {
                        const isPlaying = activeTrack?.id === track.id;
                        return (
                          <button
                            key={track.id}
                            type="button"
                            aria-pressed={isPlaying}
                            onClick={() =>
                              selectTrack(isPlaying ? null : track)
                            }
                            className={cn(
                              "w-full flex items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-3 text-left transition-all cursor-pointer",
                              isPlaying
                                ? "clay-selected"
                                : "border-border bg-background hover:border-primary/40 hover:bg-muted/60"
                            )}
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-foreground">
                                {track.title}
                              </p>
                              <p className="text-[11px] text-muted-foreground mt-0.5">
                                {track.mood_tag} · {track.provider.toUpperCase()}
                              </p>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-full",
                                isPlaying
                                  ? "bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                                  : "bg-primary/15 text-primary"
                              )}
                            >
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
                <section className="clay-inset rounded-2xl p-4 space-y-3.5">
                  <div className="flex items-center gap-3.5">
                    <button
                      type="button"
                      onClick={patMascot}
                      title="Xoa đầu"
                      className="clay-card flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl hover:scale-105 transition-transform cursor-pointer"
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
                        <p className="text-sm font-extrabold text-foreground truncate">
                          {petTitle}
                        </p>
                        <span className="rounded-lg bg-primary px-2 py-0.5 text-xs font-mono font-bold tabular-nums text-primary-foreground shrink-0">
                          Lv.{studentLevel}
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-300"
                          style={{ width: `${petProgressPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-muted-foreground">
                        <span>{xpTotal.toLocaleString("vi-VN")} XP</span>
                        <span>
                          {nextStageXp
                            ? `Còn ${Math.max(0, nextStageXp - xpTotal)} XP`
                            : "Cấp 5/5"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/70 text-xs">
                    <span className="text-muted-foreground tabular-nums">
                      Game XP:{" "}
                      <strong className="text-foreground">
                        {dailyGameXpUsed}/{dailyGameXpCap}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setXpGuideOpen((prev) => !prev)}
                      className="inline-flex items-center gap-1 font-bold text-primary hover:underline cursor-pointer"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      {xpGuideOpen ? "Ẩn bảng XP" : "Bảng XP"}
                    </button>
                  </div>

                  {xpGuideOpen && (
                    <div className="rounded-xl border border-border bg-card p-3 space-y-2">
                      {XP_EARNING_RULES.map((rule) => (
                        <div
                          key={rule.source}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-semibold text-foreground truncate">
                            {rule.label}
                          </span>
                          <span className="shrink-0 rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                            {rule.xpText}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Daily Quests */}
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                      <Trophy className="h-4 w-4 text-amber-500" />
                      Nhiệm vụ hôm nay
                    </h3>
                    <span className="text-xs font-mono font-bold tabular-nums text-muted-foreground">
                      {completedQuestsToday.length}/{DAILY_QUESTS.length}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {DAILY_QUESTS.map((q) => {
                      const done = completedQuestsToday.includes(q.id);
                      return (
                        <div
                          key={q.id}
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-xs transition-colors",
                            done
                              ? "border-emerald-500/50 bg-emerald-500/12"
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
                                "truncate font-semibold",
                                done
                                  ? "line-through text-muted-foreground"
                                  : "text-foreground"
                              )}
                            >
                              {q.title}
                            </span>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] font-bold text-primary">
                            +{q.rewardXp} XP
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* 6 Collectible Pixel Mascots Roster */}
                <section className="space-y-2.5 pt-2 border-t border-border">
                  <h3 className="text-sm font-bold text-foreground">
                    6 Linh vật
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    {MASCOT_ROSTER.map((pet) => {
                      const active = pet.id === selectedPetId;
                      return (
                        <button
                          key={pet.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSelectedPetId(pet.id)}
                          className={cn(
                            "relative flex items-center gap-2.5 rounded-2xl border-2 p-2.5 text-left transition-all cursor-pointer",
                            active
                              ? "clay-selected"
                              : "border-border bg-background hover:border-primary/40 hover:bg-muted/60"
                          )}
                        >
                          {active && (
                            <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          )}
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted/60">
                            <PixelPet
                              petId={pet.id}
                              stage={Math.max(2, petStage) as 2 | 3 | 4 | 5}
                              accessory={activePetAccessory}
                              size={36}
                            />
                          </div>
                          <div className="min-w-0 pr-4">
                            <p className="truncate text-xs font-extrabold text-foreground">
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
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-bold text-foreground">Phụ kiện</p>
                    <div className="flex flex-wrap gap-1.5">
                      {ACCESSORY_CHOICES.map((acc) => {
                        const active = activePetAccessory === acc.id;
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setPetAccessory(acc.id)}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-xl border-2 px-2.5 py-1 text-xs font-bold transition-all cursor-pointer",
                              active
                                ? "border-primary bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                                : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                            )}
                          >
                            {active && <Check className="h-3 w-3 stroke-[3]" />}
                            {acc.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* Pomodoro Focus Timer */}
                <section className="clay-inset rounded-2xl p-4 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex rounded-xl bg-background/80 p-1 text-xs border border-border">
                      <button
                        type="button"
                        aria-pressed={pomodoroPhase === "work"}
                        onClick={() => switchPomodoroPhase("work")}
                        className={cn(
                          "rounded-lg px-3 py-1 font-bold transition-all cursor-pointer",
                          pomodoroPhase === "work"
                            ? "bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        Học (+35 XP)
                      </button>
                      <button
                        type="button"
                        aria-pressed={pomodoroPhase === "break"}
                        onClick={() => switchPomodoroPhase("break")}
                        className={cn(
                          "rounded-lg px-3 py-1 font-bold transition-all cursor-pointer",
                          pomodoroPhase === "break"
                            ? "bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        Nghỉ ngắn
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={testChime}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      Chuông
                    </button>
                  </div>

                  <div className="text-center py-1">
                    <p className="text-4xl font-extrabold tracking-tight font-mono tabular-nums text-foreground">
                      {formatClock(pomodoroSecondsLeft)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                      {prefs.completedPomodoros} phiên hoàn thành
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
                      { label: "15 / 3", work: 15, brk: 3 },
                      { label: "25 / 5", work: 25, brk: 5 },
                      { label: "50 / 10", work: 50, brk: 10 },
                    ].map((preset) => {
                      const active = prefs.pomodoroWorkMinutes === preset.work;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setPomodoroPreset(preset.work, preset.brk)
                          }
                          className={cn(
                            "rounded-xl border-2 py-1.5 text-xs font-bold tabular-nums transition-all cursor-pointer",
                            active
                              ? "border-primary bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                              : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                          )}
                        >
                          {preset.label} phút
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {/* TAB 4: GLOBAL DARK/LIGHT MODE & 4 COLOR MOODS */}
            {studioTab === "theme" && (
              <>
                <section className="space-y-3">
                  <h3 className="text-sm font-bold text-foreground">
                    Chế độ hiển thị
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
                          aria-pressed={active}
                          onClick={() => setTheme(opt.id)}
                          className={cn(
                            "relative flex flex-col items-center justify-center gap-2 rounded-2xl border-2 py-4 text-xs font-bold transition-all cursor-pointer",
                            active
                              ? "border-primary bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                              : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                          )}
                        >
                          {active && (
                            <span className="absolute top-2 right-2 flex h-4 w-4 items-center justify-center rounded-full bg-white/25 text-primary-foreground">
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                          )}
                          <Icon className="h-5 w-5" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="space-y-3 pt-2 border-t border-border">
                  <h3 className="text-sm font-bold text-foreground">
                    Bảng màu
                  </h3>
                  <div className="grid grid-cols-1 gap-2.5">
                    {COLOR_MOODS.map((mood) => {
                      const active = prefs.colorMood === mood.id;
                      return (
                        <button
                          key={mood.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setColorMood(mood.id)}
                          className={cn(
                            "relative flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3.5 text-left transition-all cursor-pointer",
                            active
                              ? "clay-selected"
                              : "border-border bg-background hover:border-primary/40 hover:bg-muted/60"
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={cn(
                                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                                active
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-border bg-muted/40"
                              )}
                            >
                              {active && <Check className="h-3 w-3 stroke-[3]" />}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-foreground">
                                {mood.label}
                              </p>
                              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                                {mood.description}
                              </p>
                            </div>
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
