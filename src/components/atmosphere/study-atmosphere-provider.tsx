"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";
import {
  detectCurrentSeasonalVibe,
  getPetStageForPoints,
  SEASONAL_VIBE_PACKS,
  type AmbientChannelId,
  type ColorMoodId,
  type ParticleEffectId,
  type PetAccessoryId,
  type PixelSceneId,
  type ResolvedSeasonalVibeId,
  type SeasonalVibeId,
} from "@/lib/constants/atmosphere";
import { ambientEngine } from "@/lib/audio/ambient-engine";

export interface ActiveStudyAudioTrack {
  id: string;
  title: string;
  provider: "youtube" | "spotify" | "soundcloud";
  embed_url: string;
  mood_tag: string;
  sort_order: number;
}

export interface StudyAtmospherePrefs {
  colorMood: ColorMoodId;
  seasonalVibe: SeasonalVibeId;
  sceneOverride: PixelSceneId | null;
  particleOverride: ParticleEffectId | null;
  petAccessoryOverride: PetAccessoryId | null;
  backdropOpacity: number; // 0.1 to 0.75
  ambientVolumes: Record<AmbientChannelId, number>;
  pomodoroWorkMinutes: number;
  pomodoroBreakMinutes: number;
  completedPomodoros: number;
  studyDaysCount: number;
  lastActiveDay: string;
}

const STORAGE_KEY = "manabilms_study_atmosphere_v2";

const DEFAULT_PREFS: StudyAtmospherePrefs = {
  colorMood: "emerald",
  seasonalVibe: "auto",
  sceneOverride: null,
  particleOverride: null,
  petAccessoryOverride: null,
  backdropOpacity: 0.22,
  ambientVolumes: {
    rain: 0.45,
    brown: 0,
    white: 0,
    wind: 0,
    fireplace: 0,
  },
  pomodoroWorkMinutes: 25,
  pomodoroBreakMinutes: 5,
  completedPomodoros: 0,
  studyDaysCount: 1,
  lastActiveDay: "",
};

let cachedRaw: string | null = null;
let cachedParsed: StudyAtmospherePrefs = DEFAULT_PREFS;
const listeners = new Set<() => void>();

function getSnapshot(): StudyAtmospherePrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = DEFAULT_PREFS;
      return cachedParsed;
    }
    const parsed = JSON.parse(raw) as Partial<StudyAtmospherePrefs>;
    cachedParsed = {
      ...DEFAULT_PREFS,
      ...parsed,
      ambientVolumes: {
        ...DEFAULT_PREFS.ambientVolumes,
        ...(parsed.ambientVolumes ?? {}),
      },
    };
    return cachedParsed;
  } catch {
    return DEFAULT_PREFS;
  }
}

function getServerSnapshot(): StudyAtmospherePrefs {
  return DEFAULT_PREFS;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function writePrefs(updater: (prev: StudyAtmospherePrefs) => StudyAtmospherePrefs) {
  const next = updater(getSnapshot());
  try {
    const serialized = JSON.stringify(next);
    cachedRaw = serialized;
    cachedParsed = next;
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    cachedParsed = next;
  }
  listeners.forEach((fn) => fn());
}

interface StudyAtmosphereContextValue {
  prefs: StudyAtmospherePrefs;
  resolvedVibe: ResolvedSeasonalVibeId;
  activeScene: PixelSceneId;
  activeParticle: ParticleEffectId;
  activePetAccessory: PetAccessoryId;
  petPoints: number;
  petStage: 1 | 2 | 3 | 4 | 5;
  petTitle: string;
  petMessage: string;
  nextStagePoints: number | null;
  petExcited: boolean;

  // Ambient & External Music
  ambientPlaying: boolean;
  toggleAmbientPlaying: () => void;
  setAmbientVolume: (channel: AmbientChannelId, volume: number) => void;
  audioPresets: ActiveStudyAudioTrack[];
  audioPresetsLoaded: boolean;
  refreshAudioPresets: () => Promise<void>;
  activeTrack: ActiveStudyAudioTrack | null;
  selectTrack: (track: ActiveStudyAudioTrack | null) => void;
  playerExpanded: boolean;
  setPlayerExpanded: (open: boolean) => void;

  // Appearance & Seasonal
  setColorMood: (mood: ColorMoodId) => void;
  applySeasonalVibe: (vibe: SeasonalVibeId, syncMood?: boolean) => void;
  setScene: (scene: PixelSceneId) => void;
  setParticle: (particle: ParticleEffectId) => void;
  setPetAccessory: (acc: PetAccessoryId | null) => void;
  setBackdropOpacity: (opacity: number) => void;

  // Pomodoro
  pomodoroPhase: "work" | "break";
  pomodoroRunning: boolean;
  pomodoroSecondsLeft: number;
  togglePomodoro: () => void;
  resetPomodoro: () => void;
  setPomodoroPreset: (workMin: number, breakMin: number) => void;
  switchPomodoroPhase: (phase: "work" | "break") => void;
  testChime: () => void;

  // Overlays
  studioOpen: boolean;
  setStudioOpen: (open: boolean) => void;
  scratchpadOpen: boolean;
  setScratchpadOpen: (open: boolean) => void;
  scratchpadGuide: "kanji" | "hanzi" | "hangul";
  setScratchpadGuide: (g: "kanji" | "hanzi" | "hangul") => void;
  scratchpadGhostChar: string;
  openScratchpadWithChar: (
    char?: string,
    guide?: "kanji" | "hanzi" | "hangul"
  ) => void;
  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;
}

const StudyAtmosphereContext = createContext<StudyAtmosphereContextValue | null>(
  null
);

let cachedClientDetectedVibe: ResolvedSeasonalVibeId | null = null;
function subscribeNoop() {
  return () => {};
}
function getClientDetectedVibe(): ResolvedSeasonalVibeId {
  if (!cachedClientDetectedVibe) {
    cachedClientDetectedVibe = detectCurrentSeasonalVibe();
  }
  return cachedClientDetectedVibe;
}
function getServerDetectedVibe(): ResolvedSeasonalVibeId {
  return "spring";
}

export function StudyAtmosphereProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const prefs = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const [ambientPlaying, setAmbientPlaying] = useState(false);
  const [audioPresets, setAudioPresets] = useState<ActiveStudyAudioTrack[]>([]);
  const [audioPresetsLoaded, setAudioPresetsLoaded] = useState(false);
  const [activeTrack, setActiveTrack] = useState<ActiveStudyAudioTrack | null>(
    null
  );
  const [playerExpanded, setPlayerExpanded] = useState(true);

  const [studioOpen, setStudioOpen] = useState(false);
  const [scratchpadOpen, setScratchpadOpen] = useState(false);
  const [scratchpadGuide, setScratchpadGuide] = useState<
    "kanji" | "hanzi" | "hangul"
  >("kanji");
  const [scratchpadGhostChar, setScratchpadGhostChar] = useState("");
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const [pomodoroPhase, setPomodoroPhase] = useState<"work" | "break">("work");
  const [pomodoroRunning, setPomodoroRunning] = useState(false);
  const [pomodoroSecondsLeft, setPomodoroSecondsLeft] = useState(25 * 60);
  const [petExcited, setPetExcited] = useState(false);
  const excitedTimerRef = useRef<number | null>(null);

  const triggerPetCelebrate = useCallback(() => {
    setPetExcited(true);
    if (excitedTimerRef.current) window.clearTimeout(excitedTimerRef.current);
    excitedTimerRef.current = window.setTimeout(() => {
      setPetExcited(false);
    }, 2200);
  }, []);

  // Sync data-color-mood attribute to <html>
  useEffect(() => {
    const html = document.documentElement;
    if (prefs.colorMood === "emerald") {
      html.removeAttribute("data-color-mood");
    } else {
      html.setAttribute("data-color-mood", prefs.colorMood);
    }
  }, [prefs.colorMood]);

  // Track daily active study day for pixel pet progression
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    if (prefs.lastActiveDay !== today) {
      writePrefs((prev) => ({
        ...prev,
        lastActiveDay: today,
        studyDaysCount: prev.lastActiveDay
          ? prev.studyDaysCount + 1
          : Math.max(1, prev.studyDaysCount),
      }));
    }
  }, [prefs.lastActiveDay]);

  // Sync Web Audio ambient volumes
  useEffect(() => {
    ambientEngine.syncVolumes(prefs.ambientVolumes, ambientPlaying);
  }, [prefs.ambientVolumes, ambientPlaying]);

  // Load Admin-curated study audio presets
  const refreshAudioPresets = useCallback(async () => {
    try {
      const res = await fetch("/api/study-audio", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        presets?: ActiveStudyAudioTrack[];
      };
      setAudioPresets(Array.isArray(json.presets) ? json.presets : []);
    } catch {
      // silent fallback
    } finally {
      setAudioPresetsLoaded(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function loadInitialPresets() {
      try {
        const res = await fetch("/api/study-audio", { cache: "no-store" });
        if (!res.ok || !active) return;
        const json = (await res.json()) as {
          presets?: ActiveStudyAudioTrack[];
        };
        if (active) {
          setAudioPresets(Array.isArray(json.presets) ? json.presets : []);
        }
      } catch {
        // silent fallback
      } finally {
        if (active) setAudioPresetsLoaded(true);
      }
    }
    void loadInitialPresets();
    return () => {
      active = false;
    };
  }, []);

  // Pomodoro tick interval
  useEffect(() => {
    if (!pomodoroRunning) return;
    const id = window.setInterval(() => {
      setPomodoroSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;

        // Phase finished!
        if (pomodoroPhase === "work") {
          ambientEngine.playChime("work_done");
          writePrefs((curr) => ({
            ...curr,
            completedPomodoros: curr.completedPomodoros + 1,
          }));
          triggerPetCelebrate();
          toast.success(
            "Tuyệt vời! Hoàn thành 1 phiên Pomodoro — Mèo Mochi vừa nhận thêm điểm kinh nghiệm!"
          );
          setPomodoroPhase("break");
          setPomodoroRunning(false);
          return prefs.pomodoroBreakMinutes * 60;
        } else {
          ambientEngine.playChime("break_done");
          toast.info("Hết giờ nghỉ ngắn — Sẵn sàng cho phiên tập trung mới!");
          setPomodoroPhase("work");
          setPomodoroRunning(false);
          return prefs.pomodoroWorkMinutes * 60;
        }
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    pomodoroRunning,
    pomodoroPhase,
    prefs.pomodoroBreakMinutes,
    prefs.pomodoroWorkMinutes,
    triggerPetCelebrate,
  ]);

  // Detect current season/holiday on client only so Next.js 16 prerender never evaluates new Date()
  const autoDetectedVibe = useSyncExternalStore<ResolvedSeasonalVibeId>(
    subscribeNoop,
    getClientDetectedVibe,
    getServerDetectedVibe
  );

  const resolvedVibe: ResolvedSeasonalVibeId =
    prefs.seasonalVibe === "auto" ? autoDetectedVibe : prefs.seasonalVibe;

  const vibePack = SEASONAL_VIBE_PACKS[resolvedVibe];
  const activeScene: PixelSceneId = prefs.sceneOverride ?? vibePack.scene;
  const activeParticle: ParticleEffectId =
    prefs.particleOverride ?? vibePack.particle;
  const activePetAccessory: PetAccessoryId =
    prefs.petAccessoryOverride ?? vibePack.petAccessory;

  const petPoints = prefs.completedPomodoros * 2 + Math.max(0, prefs.studyDaysCount - 1);
  const { current: currentPetStage, next: nextPetStage } = useMemo(
    () => getPetStageForPoints(petPoints),
    [petPoints]
  );

  const toggleAmbientPlaying = useCallback(() => {
    setAmbientPlaying((prev) => {
      const next = !prev;
      const currentVols = getSnapshot().ambientVolumes;
      const hasAny = Object.values(currentVols).some((v) => v > 0.01);
      if (next && !hasAny) {
        writePrefs((p) => ({
          ...p,
          ambientVolumes: { ...p.ambientVolumes, rain: 0.45 },
        }));
      }
      return next;
    });
  }, []);

  const setAmbientVolume = useCallback(
    (channel: AmbientChannelId, volume: number) => {
      const clamped = Math.max(0, Math.min(1, volume));
      writePrefs((prev) => ({
        ...prev,
        ambientVolumes: { ...prev.ambientVolumes, [channel]: clamped },
      }));
      if (clamped > 0.01 && !ambientPlaying) {
        setAmbientPlaying(true);
      }
    },
    [ambientPlaying]
  );

  const setColorMood = useCallback((mood: ColorMoodId) => {
    writePrefs((prev) => ({ ...prev, colorMood: mood }));
  }, []);

  const applySeasonalVibe = useCallback(
    (vibe: SeasonalVibeId, syncMood = false) => {
      const targetResolved =
        vibe === "auto" ? detectCurrentSeasonalVibe() : vibe;
      const pack = SEASONAL_VIBE_PACKS[targetResolved];
      writePrefs((prev) => ({
        ...prev,
        seasonalVibe: vibe,
        sceneOverride: null,
        particleOverride: null,
        petAccessoryOverride: null,
        colorMood: syncMood ? pack.recommendedMood : prev.colorMood,
      }));
      triggerPetCelebrate();
    },
    [triggerPetCelebrate]
  );

  const setScene = useCallback((scene: PixelSceneId) => {
    writePrefs((prev) => ({ ...prev, sceneOverride: scene }));
  }, []);

  const setParticle = useCallback((particle: ParticleEffectId) => {
    writePrefs((prev) => ({ ...prev, particleOverride: particle }));
  }, []);

  const setPetAccessory = useCallback((acc: PetAccessoryId | null) => {
    writePrefs((prev) => ({ ...prev, petAccessoryOverride: acc }));
  }, []);

  const setBackdropOpacity = useCallback((opacity: number) => {
    const clamped = Math.max(0.08, Math.min(0.75, opacity));
    writePrefs((prev) => ({ ...prev, backdropOpacity: clamped }));
  }, []);

  const togglePomodoro = useCallback(() => {
    setPomodoroRunning((prev) => !prev);
  }, []);

  const resetPomodoro = useCallback(() => {
    setPomodoroRunning(false);
    setPomodoroSecondsLeft(
      (pomodoroPhase === "work"
        ? prefs.pomodoroWorkMinutes
        : prefs.pomodoroBreakMinutes) * 60
    );
  }, [pomodoroPhase, prefs.pomodoroBreakMinutes, prefs.pomodoroWorkMinutes]);

  const setPomodoroPreset = useCallback((workMin: number, breakMin: number) => {
    writePrefs((prev) => ({
      ...prev,
      pomodoroWorkMinutes: workMin,
      pomodoroBreakMinutes: breakMin,
    }));
    setPomodoroRunning(false);
    setPomodoroPhase("work");
    setPomodoroSecondsLeft(workMin * 60);
  }, []);

  const switchPomodoroPhase = useCallback(
    (phase: "work" | "break") => {
      setPomodoroRunning(false);
      setPomodoroPhase(phase);
      setPomodoroSecondsLeft(
        (phase === "work"
          ? prefs.pomodoroWorkMinutes
          : prefs.pomodoroBreakMinutes) * 60
      );
    },
    [prefs.pomodoroBreakMinutes, prefs.pomodoroWorkMinutes]
  );

  const testChime = useCallback(() => {
    ambientEngine.playChime("work_done");
  }, []);

  const selectTrack = useCallback((track: ActiveStudyAudioTrack | null) => {
    setActiveTrack(track);
    if (track) setPlayerExpanded(true);
  }, []);

  const openScratchpadWithChar = useCallback(
    (char?: string, guide?: "kanji" | "hanzi" | "hangul") => {
      if (char !== undefined) setScratchpadGhostChar(char);
      if (guide) setScratchpadGuide(guide);
      setScratchpadOpen(true);
    },
    []
  );

  // Global Keyboard Shortcuts (ignored while typing inside inputs/textareas)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditing =
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        Boolean(target?.isContentEditable);

      if (isEditing) return;

      if (e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const key = e.key.toLowerCase();
        if (key === "m") {
          e.preventDefault();
          toggleAmbientPlaying();
          toast.info("Đã bật / tắt âm thanh nền");
        } else if (key === "p") {
          e.preventDefault();
          setPomodoroRunning((prev) => {
            const next = !prev;
            toast.info(next ? "Bắt đầu đồng hồ Pomodoro" : "Đã tạm dừng Pomodoro");
            return next;
          });
        } else if (key === "a") {
          e.preventDefault();
          setStudioOpen((prev) => !prev);
        } else if (key === "d") {
          e.preventDefault();
          setScratchpadOpen((prev) => !prev);
        } else if (key === "z") {
          e.preventDefault();
          window.dispatchEvent(new CustomEvent("manabi:toggle-zen"));
        } else if (key === "f") {
          e.preventDefault();
          window.dispatchEvent(new CustomEvent("manabi:toggle-furigana"));
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleAmbientPlaying]);

  const value = useMemo<StudyAtmosphereContextValue>(
    () => ({
      prefs,
      resolvedVibe,
      activeScene,
      activeParticle,
      activePetAccessory,
      petPoints,
      petStage: currentPetStage.stage,
      petTitle: currentPetStage.title,
      petMessage: currentPetStage.message,
      nextStagePoints: nextPetStage?.minPoints ?? null,
      petExcited,
      ambientPlaying,
      toggleAmbientPlaying,
      setAmbientVolume,
      audioPresets,
      audioPresetsLoaded,
      refreshAudioPresets,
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
      scratchpadOpen,
      setScratchpadOpen,
      scratchpadGuide,
      setScratchpadGuide,
      scratchpadGhostChar,
      openScratchpadWithChar,
      shortcutsOpen,
      setShortcutsOpen,
    }),
    [
      prefs,
      resolvedVibe,
      activeScene,
      activeParticle,
      activePetAccessory,
      petPoints,
      currentPetStage,
      nextPetStage,
      petExcited,
      ambientPlaying,
      toggleAmbientPlaying,
      setAmbientVolume,
      audioPresets,
      audioPresetsLoaded,
      refreshAudioPresets,
      activeTrack,
      selectTrack,
      playerExpanded,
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
      scratchpadOpen,
      scratchpadGuide,
      scratchpadGhostChar,
      openScratchpadWithChar,
      shortcutsOpen,
    ]
  );

  return (
    <StudyAtmosphereContext.Provider value={value}>
      {children}
    </StudyAtmosphereContext.Provider>
  );
}

export function useStudyAtmosphere() {
  const ctx = useContext(StudyAtmosphereContext);
  if (!ctx) {
    throw new Error(
      "useStudyAtmosphere must be used inside StudyAtmosphereProvider"
    );
  }
  return ctx;
}
