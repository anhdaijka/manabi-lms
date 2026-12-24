"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useTheme } from "next-themes";
import {
  Bell,
  Calendar,
  ChevronDown,
  ChevronUp,
  Headphones,
  Keyboard,
  Monitor,
  Moon,
  Palette,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
  Timer,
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
  SEASON_PACK_LIST,
  SEASONAL_VIBE_PACKS,
  type PetAccessoryId,
} from "@/lib/constants/atmosphere";
import { isTrustedStudyAudioEmbedUrl } from "@/lib/parsers/audio-embed-url";
import { useStudyAtmosphere } from "@/components/atmosphere/study-atmosphere-provider";
import { PixelPet } from "@/components/atmosphere/pixel-pet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type StudioTab = "season" | "audio" | "focus" | "theme";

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
  const { theme, setTheme } = useTheme();
  const {
    prefs,
    resolvedVibe,
    activeScene,
    activeParticle,
    activePetAccessory,
    petPoints,
    petStage,
    petTitle,
    petMessage,
    nextStagePoints,
    petExcited,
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

  const [studioTab, setStudioTab] = useState<StudioTab>("season");
  const [moodFilter, setMoodFilter] = useState<string>("all");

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
  const progressPct = nextStagePoints
    ? Math.min(100, Math.round((petPoints / nextStagePoints) * 100))
    : 100;

  return (
    <div className="fixed bottom-20 right-3 sm:right-5 md:bottom-5 z-40 flex flex-col items-end gap-2.5 pointer-events-none">
      {/* Persistent External Audio Mini-Player (Mounted while activeTrack != null so audio never reloads across routes!) */}
      {activeTrack && isTrustedStudyAudioEmbedUrl(activeTrack.embed_url) && (
        <div className="pointer-events-auto w-[308px] sm:w-[332px] rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-lg overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border bg-muted/40">
            <div className="min-w-0 flex items-center gap-2">
              <Headphones className="h-3.5 w-3.5 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">
                  {activeTrack.title}
                </p>
                <p className="truncate text-[10px] text-muted-foreground">
                  {activeTrack.mood_tag} · {activeTrack.provider.toUpperCase()}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setPlayerExpanded(!playerExpanded)}
                aria-label={playerExpanded ? "Thu gọn trình phát" : "Mở trình phát"}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {playerExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronUp className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => selectTrack(null)}
                aria-label="Đóng trình phát nhạc"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-rose-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Keep iframe mounted when collapsed via h-0 so background audio stays uninterrupted */}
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

      {/* Expandable Study Atmosphere Studio Panel */}
      {studioOpen && (
        <section
          aria-label="Không gian Học tập"
          className="pointer-events-auto w-[min(94vw,380px)] max-h-[min(76vh,590px)] flex flex-col rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-xl overflow-hidden"
        >
          {/* Studio Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border">
            <div className="flex items-center gap-2.5 min-w-0">
              <PixelPet
                stage={petStage}
                accessory={activePetAccessory}
                size={28}
                excited={petExcited}
              />
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-foreground truncate">
                  Không gian Học tập
                </h2>
                <p className="text-[11px] text-muted-foreground truncate">
                  {prefs.seasonalVibe === "auto"
                    ? `Tự động · ${resolvedPack.label}`
                    : resolvedPack.label}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setStudioOpen(false);
                  setScratchpadOpen(true);
                }}
                title="Bảng nháp luyện viết (Alt + D)"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <PenTool className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudioOpen(false);
                  setShortcutsOpen(true);
                }}
                title="Phím tắt (?)"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Keyboard className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setStudioOpen(false)}
                aria-label="Đóng bảng điều khiển"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Studio 4-Tab Bar */}
          <div className="grid grid-cols-4 border-b border-border bg-muted/40 p-1 gap-1">
            {(
              [
                { id: "season", label: "Mùa & Nền", icon: Sparkles },
                { id: "audio", label: "Âm thanh", icon: Headphones },
                { id: "focus", label: "Tập trung", icon: Timer },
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
                    "flex flex-col sm:flex-row items-center justify-center gap-1 rounded-lg py-1.5 px-1.5 text-[11px] font-medium transition-colors",
                    active
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* TAB 1: SEASONS, HOLIDAYS & PIXEL SCENES */}
            {studioTab === "season" && (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      Vibe 4 Mùa &amp; Sự kiện lớn
                    </span>
                    <button
                      type="button"
                      onClick={() => applySeasonalVibe("auto", false)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium border transition-colors",
                        prefs.seasonalVibe === "auto"
                          ? "border-primary bg-accent text-accent-foreground"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Calendar className="h-3 w-3" />
                      Tự động theo lịch
                    </button>
                  </div>

                  {/* 4 Seasons */}
                  <div className="grid grid-cols-4 gap-1.5">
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
                            "rounded-lg border px-2 py-2 text-xs font-medium text-center transition-colors",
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

                  {/* 4 Holidays */}
                  <div className="grid grid-cols-2 gap-1.5">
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
                            "rounded-lg border px-2.5 py-2 text-left transition-colors",
                            selected
                              ? "border-primary bg-accent text-accent-foreground"
                              : "border-border bg-background text-foreground hover:bg-muted"
                          )}
                        >
                          <p className="text-xs font-semibold leading-tight">
                            {pack.shortLabel}
                          </p>
                          <p className="text-[10px] text-muted-foreground line-clamp-1 mt-0.5">
                            {pack.tagline}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Pixel Scene Thumbnails */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">
                      Ảnh nền Pixel
                    </span>
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      Độ rõ {Math.round(prefs.backdropOpacity * 100)}%
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {PIXEL_SCENES.map((scene) => {
                      const active = activeScene === scene.id;
                      return (
                        <button
                          key={scene.id}
                          type="button"
                          onClick={() => setScene(scene.id)}
                          className={cn(
                            "group relative overflow-hidden rounded-lg border text-left transition-all",
                            active
                              ? "border-primary ring-2 ring-primary/30"
                              : "border-border hover:border-foreground/30"
                          )}
                        >
                          {scene.image ? (
                            <div className="relative h-14 w-full">
                              <Image
                                src={scene.image}
                                alt={scene.shortLabel}
                                fill
                                sizes="110px"
                                referrerPolicy="no-referrer"
                                className="object-cover pixel-art"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                              <span className="absolute bottom-1 left-1.5 right-1 truncate text-[10px] font-medium text-white">
                                {scene.shortLabel}
                              </span>
                            </div>
                          ) : (
                            <div className="flex h-14 w-full items-center justify-center bg-muted text-[11px] font-medium text-muted-foreground">
                              {scene.shortLabel}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {activeScene !== "none" && (
                    <input
                      type="range"
                      min={0.08}
                      max={0.7}
                      step={0.02}
                      value={prefs.backdropOpacity}
                      onChange={(e) =>
                        setBackdropOpacity(Number(e.target.value))
                      }
                      aria-label="Độ rõ ảnh nền pixel"
                      className="w-full accent-primary cursor-pointer"
                    />
                  )}
                </div>

                {/* Particle Effects */}
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-foreground">
                    Hiệu ứng hạt rơi
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PARTICLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setParticle(opt.id)}
                        className={cn(
                          "rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors",
                          activeParticle === opt.id
                            ? "border-primary bg-accent text-accent-foreground font-medium"
                            : "border-border bg-background text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* TAB 2: AMBIENT WEB AUDIO + ADMIN CURATED LO-FI */}
            {studioTab === "audio" && (
              <>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        Âm thanh tự nhiên (Trộn nhiều lớp)
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Chạy nền xuyên trang · Phím tắt Alt + M
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={ambientPlaying ? "default" : "outline"}
                      onClick={toggleAmbientPlaying}
                      className="h-8 px-2.5 text-xs"
                    >
                      {ambientPlaying ? (
                        <>
                          <Volume2 className="mr-1 h-3.5 w-3.5" />
                          Đang phát
                        </>
                      ) : (
                        <>
                          <VolumeX className="mr-1 h-3.5 w-3.5" />
                          Đang tắt
                        </>
                      )}
                    </Button>
                  </div>

                  <div className="space-y-2.5 rounded-xl border border-border bg-muted/30 p-3">
                    {AMBIENT_CHANNELS.map((ch) => {
                      const val = prefs.ambientVolumes[ch.id] ?? 0;
                      return (
                        <div key={ch.id} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-foreground">
                              {ch.label}
                            </span>
                            <span className="tabular-nums text-[11px] text-muted-foreground">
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
                </div>

                {/* Admin Curated External Tracks */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-foreground">
                      Nhạc Lo-fi &amp; Mùa lễ hội (Admin tuyển chọn)
                    </p>
                    {activeTrack && (
                      <button
                        type="button"
                        onClick={() => selectTrack(null)}
                        className="text-[11px] font-medium text-rose-600 hover:underline"
                      >
                        Dừng phát
                      </button>
                    )}
                  </div>

                  {availableTags.length > 1 && (
                    <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                      <button
                        type="button"
                        onClick={() => setMoodFilter("all")}
                        className={cn(
                          "shrink-0 rounded-md px-2 py-1 text-[11px] font-medium transition-colors",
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
                            "shrink-0 rounded-md px-2 py-1 text-[11px] font-medium transition-colors",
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
                    <div className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                      Chưa có kênh nhạc nào được Admin thêm. Bạn vẫn có thể bật
                      tiếng mưa, lò sưởi và nhiễu nâu ở phía trên!
                    </div>
                  ) : (
                    <div className="space-y-1.5">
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
                              "w-full flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors",
                              isPlaying
                                ? "border-primary bg-accent text-accent-foreground"
                                : "border-border bg-background hover:bg-muted"
                            )}
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold">
                                {track.title}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                {track.mood_tag} ·{" "}
                                {track.provider.toUpperCase()}
                              </p>
                            </div>
                            <span className="shrink-0 inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-primary">
                              {isPlaying ? (
                                <Pause className="h-3.5 w-3.5" />
                              ) : (
                                <Play className="h-3.5 w-3.5 ml-0.5" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* TAB 3: POMODORO + PIXEL PET COMPANION + TOOLS */}
            {studioTab === "focus" && (
              <>
                {/* Pomodoro Timer Card */}
                <div className="rounded-xl border border-border bg-muted/30 p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => switchPomodoroPhase("work")}
                        className={cn(
                          "rounded-md px-2.5 py-1 font-medium transition-colors",
                          pomodoroPhase === "work"
                            ? "bg-card text-foreground shadow-xs"
                            : "text-muted-foreground"
                        )}
                      >
                        Tập trung
                      </button>
                      <button
                        type="button"
                        onClick={() => switchPomodoroPhase("break")}
                        className={cn(
                          "rounded-md px-2.5 py-1 font-medium transition-colors",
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
                      title="Nghe thử chuông hết phiên"
                      className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      Thử chuông
                    </button>
                  </div>

                  <div className="text-center py-1">
                    <p className="text-4xl font-bold tracking-tight tabular-nums text-foreground">
                      {formatClock(pomodoroSecondsLeft)}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                      Đã hoàn thành {prefs.completedPomodoros} phiên · Phím tắt Alt + P
                    </p>
                  </div>

                  <div className="flex items-center justify-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={togglePomodoro}
                      className="min-h-9 px-5"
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
                      className="min-h-9"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {[
                      { label: "15 / 3 phút", work: 15, brk: 3 },
                      { label: "25 / 5 phút", work: 25, brk: 5 },
                      { label: "50 / 10 phút", work: 50, brk: 10 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setPomodoroPreset(preset.work, preset.brk)}
                        className={cn(
                          "rounded-md border py-1 text-[11px] font-medium tabular-nums transition-colors",
                          prefs.pomodoroWorkMinutes === preset.work
                            ? "border-primary bg-accent text-accent-foreground"
                            : "border-border bg-background text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pixel Pet Companion Card */}
                <div className="rounded-xl border border-border bg-background p-3.5 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/40">
                      <PixelPet
                        stage={petStage}
                        accessory={activePetAccessory}
                        size={44}
                        excited={petExcited}
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-foreground truncate">
                          {petTitle}
                        </p>
                        <span className="text-[11px] font-mono tabular-nums text-primary font-semibold">
                          Cấp {petStage}/5
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-snug">
                        {petMessage}
                      </p>
                      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full bg-primary transition-all duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <p className="text-[10px] tabular-nums text-muted-foreground">
                        {petPoints} điểm đồng hành
                        {nextStagePoints
                          ? ` · Cần ${nextStagePoints} điểm để tiến hóa`
                          : " · Đã đạt cấp cao nhất"}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      Phụ kiện lễ hội cho Mochi
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {ACCESSORY_CHOICES.map((acc) => (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => setPetAccessory(acc.id)}
                          className={cn(
                            "rounded-md border px-2 py-1 text-[11px] transition-colors",
                            activePetAccessory === acc.id
                              ? "border-primary bg-accent text-accent-foreground font-medium"
                              : "border-border bg-background text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {acc.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Quick Actions: Scratchpad & Shortcuts */}
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setStudioOpen(false);
                      setScratchpadOpen(true);
                    }}
                    className="min-h-9 text-xs"
                  >
                    <PenTool className="mr-1.5 h-3.5 w-3.5 text-primary" />
                    Bảng luyện viết
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setStudioOpen(false);
                      setShortcutsOpen(true);
                    }}
                    className="min-h-9 text-xs"
                  >
                    <Keyboard className="mr-1.5 h-3.5 w-3.5 text-primary" />
                    Phím tắt (?)
                  </Button>
                </div>
              </>
            )}

            {/* TAB 4: GLOBAL DARK/LIGHT MODE & 4 COLOR MOODS */}
            {studioTab === "theme" && (
              <>
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-foreground">
                    Chế độ Sáng / Tối toàn ứng dụng
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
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
                            "flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-medium transition-colors",
                            active
                              ? "border-primary bg-accent text-accent-foreground"
                              : "border-border bg-background text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-semibold text-foreground">
                    4 Bảng màu chủ đề
                  </span>
                  <div className="grid grid-cols-1 gap-2">
                    {COLOR_MOODS.map((mood) => {
                      const active = prefs.colorMood === mood.id;
                      return (
                        <button
                          key={mood.id}
                          type="button"
                          onClick={() => setColorMood(mood.id)}
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
                            active
                              ? "border-primary bg-accent/70"
                              : "border-border bg-background hover:bg-muted/60"
                          )}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-foreground">
                              {mood.label}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {mood.description}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className="h-4 w-4 rounded-full border border-black/10"
                              style={{ backgroundColor: mood.swatchLight }}
                            />
                            <span
                              className="h-4 w-4 rounded-full border border-white/15"
                              style={{ backgroundColor: mood.swatchDark }}
                            />
                            <span
                              className="h-4 w-4 rounded-full"
                              style={{ backgroundColor: mood.accentDot }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* Compact Floating Bottom-Right Study Dock Button */}
      <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-border bg-card/95 backdrop-blur-md p-1.5 pl-2 shadow-lg">
        <button
          type="button"
          onClick={() => setStudioOpen(!studioOpen)}
          className="flex items-center gap-2 rounded-full pr-1 text-left hover:opacity-90 transition-opacity"
          aria-expanded={studioOpen}
          aria-label="Mở Không gian Học tập"
        >
          <PixelPet
            stage={petStage}
            accessory={activePetAccessory}
            size={26}
            excited={petExcited}
          />
          <div className="hidden sm:flex flex-col leading-tight pr-1">
            <span className="text-[11px] font-semibold text-foreground">
              {pomodoroRunning
                ? formatClock(pomodoroSecondsLeft)
                : resolvedPack.shortLabel}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {pomodoroRunning
                ? pomodoroPhase === "work"
                  ? "Pomodoro"
                  : "Nghỉ ngắn"
                : "Không gian học"}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={toggleAmbientPlaying}
          title={ambientPlaying ? "Tắt âm thanh nền (Alt + M)" : "Bật âm thanh nền (Alt + M)"}
          aria-label={ambientPlaying ? "Tắt âm thanh nền" : "Bật âm thanh nền"}
          className={cn(
            "inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors",
            ambientPlaying
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-muted-foreground hover:text-foreground"
          )}
        >
          {ambientPlaying ? (
            <Volume2 className="h-4 w-4" />
          ) : (
            <VolumeX className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setScratchpadOpen(true)}
          title="Bảng nháp luyện viết (Alt + D)"
          aria-label="Mở bảng nháp luyện viết"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground transition-colors"
        >
          <PenTool className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
