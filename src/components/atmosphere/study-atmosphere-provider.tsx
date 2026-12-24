"use client";

import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import {
  detectCurrentSeasonalVibe,
  SEASONAL_VIBE_PACKS,
  type AmbientChannelId,
  type ColorMoodId,
  type ParticleEffectId,
  type PetAccessoryId,
  type PixelSceneId,
  type ResolvedSeasonalVibeId,
  type SeasonalVibeId,
} from "@/lib/constants/atmosphere";
import {
  DAILY_GAME_XP_CAP,
  DAILY_QUESTS,
  getPetEvolutionForXp,
  getStudentLevelForXp,
  MASCOT_MAP,
  type DailyQuestId,
  type MascotConfig,
  type MascotId,
  type XpSourceId,
} from "@/lib/constants/mascots";
import { ambientEngine } from "@/lib/audio/ambient-engine";
import type { PetAnimState } from "@/components/atmosphere/pixel-pet";

export interface ActiveStudyAudioTrack {
  id: string;
  title: string;
  provider: "youtube" | "spotify" | "soundcloud";
  embed_url: string;
  mood_tag: string;
  sort_order: number;
}

export interface MascotBubbleState {
  id: number;
  text: string;
  tone: "default" | "xp" | "celebrate";
  xpBadge?: string;
}

export interface GameHighScores {
  defense: number;
  boss: number;
  link: number;
}

export interface StudyAtmospherePrefs {
  colorMood: ColorMoodId;
  seasonalVibe: SeasonalVibeId;
  sceneOverride: PixelSceneId | null;
  particleOverride: ParticleEffectId | null;
  petAccessoryOverride: PetAccessoryId | null;
  backdropOpacity: number;
  ambientVolumes: Record<AmbientChannelId, number>;
  pomodoroWorkMinutes: number;
  pomodoroBreakMinutes: number;
  completedPomodoros: number;
  studyDaysCount: number;
  lastActiveDay: string;
  selectedPetId: MascotId;
  mascotQuietMode: boolean;
  localXpTotal: number;
  localDailyGameXpDate: string;
  localDailyGameXpUsed: number;
  dailyQuestsDate: string;
  completedQuestsToday: DailyQuestId[];
  localHighScores: GameHighScores;
}

const STORAGE_KEY = "manabilms_study_atmosphere_v3";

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
  selectedPetId: "mochi",
  mascotQuietMode: false,
  localXpTotal: 0,
  localDailyGameXpDate: "",
  localDailyGameXpUsed: 0,
  dailyQuestsDate: "",
  completedQuestsToday: [],
  localHighScores: { defense: 0, boss: 0, link: 0 },
};

let cachedRaw: string | null = null;
let cachedParsed: StudyAtmospherePrefs = DEFAULT_PREFS;
const listeners = new Set<() => void>();

function getSnapshot(): StudyAtmospherePrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem("manabilms_study_atmosphere_v2");
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = DEFAULT_PREFS;
      return cachedParsed;
    }
    const parsed = JSON.parse(raw) as Partial<StudyAtmospherePrefs>;
    const validPet: MascotId =
      parsed.selectedPetId && parsed.selectedPetId in MASCOT_MAP
        ? parsed.selectedPetId
        : "mochi";
    cachedParsed = {
      ...DEFAULT_PREFS,
      ...parsed,
      selectedPetId: validPet,
      ambientVolumes: {
        ...DEFAULT_PREFS.ambientVolumes,
        ...(parsed.ambientVolumes ?? {}),
      },
      localHighScores: {
        ...DEFAULT_PREFS.localHighScores,
        ...(parsed.localHighScores ?? {}),
      },
      completedQuestsToday: Array.isArray(parsed.completedQuestsToday)
        ? parsed.completedQuestsToday
        : [],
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

function writePrefs(
  updater: (prev: StudyAtmospherePrefs) => StudyAtmospherePrefs
) {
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

export interface AwardXpResult {
  awardedXp: number;
  newXpTotal: number;
  capped: boolean;
  duplicate: boolean;
}

interface StudyAtmosphereContextValue {
  prefs: StudyAtmospherePrefs;
  resolvedVibe: ResolvedSeasonalVibeId;
  activeScene: PixelSceneId;
  activeParticle: ParticleEffectId;
  activePetAccessory: PetAccessoryId;

  // Mascot & Transparent XP Economy
  selectedPetId: MascotId;
  activeMascot: MascotConfig;
  setSelectedPetId: (id: MascotId) => void;
  setMascotQuietMode: (quiet: boolean) => void;
  xpTotal: number;
  studentLevel: number;
  xpInLevel: number;
  xpPerLevel: number;
  petStage: 1 | 2 | 3 | 4 | 5;
  petTitle: string;
  petMessage: string;
  petProgressPct: number;
  nextStageXp: number | null;
  petExcited: boolean;
  petAnimState: PetAnimState;
  triggerPetReaction: (state: PetAnimState, durationMs?: number) => void;
  dailyGameXpUsed: number;
  dailyGameXpCap: number;
  highScores: GameHighScores;
  completedQuestsToday: DailyQuestId[];
  mascotBubble: MascotBubbleState | null;
  showMascotBubble: (
    text: string,
    tone?: "default" | "xp" | "celebrate",
    xpBadge?: string
  ) => void;
  dismissMascotBubble: () => void;
  patMascot: () => void;
  awardXp: (
    source: XpSourceId,
    xpDelta: number,
    options?: {
      dedupeKey?: string;
      score?: number;
      reason?: string;
      metadata?: Record<string, unknown>;
    }
  ) => Promise<AwardXpResult>;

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

const StudyAtmosphereContext =
  createContext<StudyAtmosphereContextValue | null>(null);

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

function getRouteKey(
  pathname: string
): keyof MascotConfig["routeGreetings"] {
  if (pathname === "/" || pathname.startsWith("/login") || pathname.startsWith("/register")) {
    return "home";
  }
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/studio")) return "studio";
  if (pathname.startsWith("/learn/arcade")) return "arcade";
  if (pathname.includes("/lessons/")) return "lesson";
  return "learn";
}

function MascotRouteGreeter({
  quietMode,
  routeGreetings,
  showMascotBubble,
  onRouteState,
}: {
  quietMode: boolean;
  routeGreetings: MascotConfig["routeGreetings"];
  showMascotBubble: (message: string, tone?: MascotBubbleState["tone"]) => void;
  onRouteState: (routeKey: keyof MascotConfig["routeGreetings"]) => void;
}) {
  const pathname = usePathname();
  const lastGreetedRouteRef = useRef<string>("");

  useEffect(() => {
    const routeKey = getRouteKey(pathname);
    onRouteState(routeKey);
    if (quietMode) return;
    if (lastGreetedRouteRef.current === routeKey) return;
    lastGreetedRouteRef.current = routeKey;

    const timer = window.setTimeout(() => {
      showMascotBubble(routeGreetings[routeKey], "default");
    }, 650);
    return () => window.clearTimeout(timer);
  }, [pathname, quietMode, routeGreetings, showMascotBubble, onRouteState]);

  return null;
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
  const [petReactionOverride, setPetReactionOverride] =
    useState<PetAnimState | null>(null);
  const [petSleeping, setPetSleeping] = useState(false);
  const [petPatrolling, setPetPatrolling] = useState(false);
  const [onLessonRoute, setOnLessonRoute] = useState(false);

  const [serverXpTotal, setServerXpTotal] = useState<number | null>(null);
  const [serverDailyGameXpUsed, setServerDailyGameXpUsed] = useState<
    number | null
  >(null);
  const [serverHighScores, setServerHighScores] =
    useState<GameHighScores | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [mascotBubble, setMascotBubble] = useState<MascotBubbleState | null>(
    null
  );

  const excitedTimerRef = useRef<number | null>(null);
  const reactionTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const bubbleIdRef = useRef(0);
  const patIndexRef = useRef(0);

  const activeMascot = MASCOT_MAP[prefs.selectedPetId] ?? MASCOT_MAP.mochi;

  const triggerPetReaction = useCallback(
    (state: PetAnimState, durationMs = 2400) => {
      setPetSleeping(false);
      setPetReactionOverride(state);
      if (state === "celebrate") {
        setPetExcited(true);
      }
      if (reactionTimerRef.current)
        window.clearTimeout(reactionTimerRef.current);
      reactionTimerRef.current = window.setTimeout(() => {
        setPetReactionOverride(null);
        setPetExcited(false);
      }, durationMs);
    },
    []
  );

  const triggerPetCelebrate = useCallback(() => {
    setPetSleeping(false);
    setPetExcited(true);
    setPetReactionOverride("celebrate");
    if (excitedTimerRef.current) window.clearTimeout(excitedTimerRef.current);
    if (reactionTimerRef.current) window.clearTimeout(reactionTimerRef.current);
    excitedTimerRef.current = window.setTimeout(() => {
      setPetExcited(false);
      setPetReactionOverride(null);
    }, 2400);
  }, []);

  const handleRouteState = useCallback(
    (routeKey: keyof MascotConfig["routeGreetings"]) => {
      setOnLessonRoute(routeKey === "lesson");
      triggerPetReaction("wave", 2200);
    },
    [triggerPetReaction]
  );

  // Idle 45s -> pet falls asleep with Zzz; user interaction wakes pet up
  useEffect(() => {
    let idleTimer: number | null = null;
    const resetIdle = () => {
      setPetSleeping(false);
      if (idleTimer) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        setPetSleeping(true);
      }, 45000);
    };
    resetIdle();
    window.addEventListener("pointerdown", resetIdle, { passive: true });
    window.addEventListener("keydown", resetIdle, { passive: true });
    window.addEventListener("scroll", resetIdle, { passive: true });
    return () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      window.removeEventListener("pointerdown", resetIdle);
      window.removeEventListener("keydown", resetIdle);
      window.removeEventListener("scroll", resetIdle);
    };
  }, []);

  // Periodic autonomous walk patrol cycle on the bottom-right perch
  useEffect(() => {
    let stopWalkTimer: number | null = null;
    const patrolInterval = window.setInterval(() => {
      setPetPatrolling(true);
      stopWalkTimer = window.setTimeout(() => {
        setPetPatrolling(false);
      }, 3400);
    }, 10500);
    return () => {
      window.clearInterval(patrolInterval);
      if (stopWalkTimer) window.clearTimeout(stopWalkTimer);
    };
  }, []);

  const petAnimState: PetAnimState =
    petReactionOverride ??
    (petExcited
      ? "celebrate"
      : petSleeping
        ? "sleep"
        : pomodoroRunning || onLessonRoute
          ? "study"
          : petPatrolling
            ? "walk"
            : "idle");

  const showMascotBubble = useCallback(
    (
      text: string,
      tone: "default" | "xp" | "celebrate" = "default",
      xpBadge?: string
    ) => {
      bubbleIdRef.current += 1;
      setMascotBubble({ id: bubbleIdRef.current, text, tone, xpBadge });
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = window.setTimeout(() => {
        setMascotBubble(null);
      }, 6500);
    },
    []
  );

  const dismissMascotBubble = useCallback(() => {
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    setMascotBubble(null);
  }, []);

  // Load authoritative XP, pet choice & game high scores for authenticated users
  useEffect(() => {
    let mounted = true;
    async function hydrateXp() {
      try {
        const res = await fetch("/api/xp", { cache: "no-store" });
        if (!res.ok || !mounted) return;
        const json = (await res.json()) as {
          authenticated?: boolean;
          migrationPending?: boolean;
          xpTotal?: number;
          selectedPetId?: MascotId;
          dailyGameXpUsed?: number;
          highScores?: GameHighScores;
        };
        if (!mounted) return;
        setIsAuthenticated(Boolean(json.authenticated));
        if (json.authenticated && !json.migrationPending) {
          if (typeof json.xpTotal === "number") {
            setServerXpTotal(json.xpTotal);
          }
          if (typeof json.dailyGameXpUsed === "number") {
            setServerDailyGameXpUsed(json.dailyGameXpUsed);
          }
          if (json.highScores) {
            setServerHighScores(json.highScores);
          }
          if (json.selectedPetId && json.selectedPetId in MASCOT_MAP) {
            writePrefs((prev) =>
              prev.selectedPetId === json.selectedPetId
                ? prev
                : { ...prev, selectedPetId: json.selectedPetId! }
            );
          }
        }
      } catch {
        // silent local fallback
      }
    }
    void hydrateXp();
    return () => {
      mounted = false;
    };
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

  // Derived XP total (server authoritative when logged in, gracefully merged with legacy Pomodoro/days)
  const xpTotal = useMemo(() => {
    const legacyXp =
      prefs.completedPomodoros * 35 +
      Math.max(0, prefs.studyDaysCount - 1) * 25;
    const localBest = Math.max(prefs.localXpTotal, legacyXp);
    if (serverXpTotal !== null) {
      return Math.max(serverXpTotal, localBest);
    }
    return localBest;
  }, [prefs.completedPomodoros, prefs.studyDaysCount, prefs.localXpTotal, serverXpTotal]);

  const dailyGameXpUsed = useMemo(() => {
    if (serverDailyGameXpUsed !== null) return serverDailyGameXpUsed;
    return prefs.localDailyGameXpUsed;
  }, [prefs.localDailyGameXpUsed, serverDailyGameXpUsed]);

  const highScores = useMemo<GameHighScores>(() => {
    if (!serverHighScores) return prefs.localHighScores;
    return {
      defense: Math.max(serverHighScores.defense, prefs.localHighScores.defense),
      boss: Math.max(serverHighScores.boss, prefs.localHighScores.boss),
      link: Math.max(serverHighScores.link, prefs.localHighScores.link),
    };
  }, [prefs.localHighScores, serverHighScores]);

  const evolution = useMemo(() => getPetEvolutionForXp(xpTotal), [xpTotal]);
  const levelInfo = useMemo(() => getStudentLevelForXp(xpTotal), [xpTotal]);

  const completeQuestIfNeeded = useCallback(
    (questId: DailyQuestId) => {
      const today = new Date().toISOString().slice(0, 10);
      const snap = getSnapshot();
      const todayList =
        snap.dailyQuestsDate === today ? snap.completedQuestsToday : [];
      if (todayList.includes(questId)) return false;

      const quest = DAILY_QUESTS.find((q) => q.id === questId);
      if (!quest) return false;

      writePrefs((prev) => {
        const list =
          prev.dailyQuestsDate === today ? prev.completedQuestsToday : [];
        if (list.includes(questId)) return prev;
        return {
          ...prev,
          dailyQuestsDate: today,
          completedQuestsToday: [...list, questId],
          localXpTotal: prev.localXpTotal + quest.rewardXp,
        };
      });

      if (isAuthenticated) {
        void fetch("/api/xp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "award",
            source: "daily_quest",
            xpDelta: quest.rewardXp,
            dedupeKey: `quest:${questId}:${today}`,
            metadata: { questId },
          }),
        })
          .then((r) => r.json())
          .then((res: { ok?: boolean; newXpTotal?: number }) => {
            if (res.ok && typeof res.newXpTotal === "number") {
              setServerXpTotal(res.newXpTotal);
            }
          })
          .catch(() => {});
      }

      return true;
    },
    [isAuthenticated]
  );

  const awardXp = useCallback(
    async (
      source: XpSourceId,
      xpDelta: number,
      options?: {
        dedupeKey?: string;
        score?: number;
        reason?: string;
        metadata?: Record<string, unknown>;
      }
    ): Promise<AwardXpResult> => {
      const today = new Date().toISOString().slice(0, 10);
      const prevStage = getPetEvolutionForXp(xpTotal).current.stage;
      const isGame = source.startsWith("minigame_");
      let awarded = Math.max(0, Math.min(120, Math.round(xpDelta)));
      let capped = false;
      let duplicate = false;
      let newTotal = xpTotal;

      // Update local high score immediately for games
      if (isGame && options?.score && options.score > 0) {
        const scoreVal = options.score;
        writePrefs((prev) => ({
          ...prev,
          localHighScores: {
            defense:
              source === "minigame_defense"
                ? Math.max(prev.localHighScores.defense, scoreVal)
                : prev.localHighScores.defense,
            boss:
              source === "minigame_boss"
                ? Math.max(prev.localHighScores.boss, scoreVal)
                : prev.localHighScores.boss,
            link:
              source === "minigame_link"
                ? Math.max(prev.localHighScores.link, scoreVal)
                : prev.localHighScores.link,
          },
        }));
      }

      if (isAuthenticated) {
        try {
          const res = await fetch("/api/xp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "award",
              source,
              xpDelta: awarded,
              dedupeKey: options?.dedupeKey,
              score: options?.score ?? 0,
              metadata: options?.metadata ?? {},
            }),
          });
          if (res.ok) {
            const json = (await res.json()) as {
              ok?: boolean;
              localOnly?: boolean;
              awardedXp?: number;
              newXpTotal?: number;
              dailyGameXpUsed?: number;
              capped?: boolean;
              duplicate?: boolean;
            };
            if (json.ok && !json.localOnly) {
              awarded = json.awardedXp ?? 0;
              capped = Boolean(json.capped);
              duplicate = Boolean(json.duplicate);
              if (typeof json.newXpTotal === "number") {
                newTotal = json.newXpTotal;
                setServerXpTotal(json.newXpTotal);
              }
              if (typeof json.dailyGameXpUsed === "number") {
                setServerDailyGameXpUsed(json.dailyGameXpUsed);
              }
            } else {
              // Local fallback when migration pending
              writePrefs((prev) => {
                const usedToday =
                  prev.localDailyGameXpDate === today
                    ? prev.localDailyGameXpUsed
                    : 0;
                if (isGame) {
                  if (usedToday >= DAILY_GAME_XP_CAP) {
                    awarded = 0;
                    capped = true;
                  } else if (usedToday + awarded > DAILY_GAME_XP_CAP) {
                    awarded = DAILY_GAME_XP_CAP - usedToday;
                    capped = true;
                  }
                }
                newTotal = prev.localXpTotal + awarded;
                return {
                  ...prev,
                  localXpTotal: newTotal,
                  localDailyGameXpDate: today,
                  localDailyGameXpUsed: isGame ? usedToday + awarded : usedToday,
                };
              });
            }
          }
        } catch {
          // Local offline fallback
          writePrefs((prev) => {
            newTotal = prev.localXpTotal + awarded;
            return { ...prev, localXpTotal: newTotal };
          });
        }
      } else {
        writePrefs((prev) => {
          const usedToday =
            prev.localDailyGameXpDate === today ? prev.localDailyGameXpUsed : 0;
          if (isGame) {
            if (usedToday >= DAILY_GAME_XP_CAP) {
              awarded = 0;
              capped = true;
            } else if (usedToday + awarded > DAILY_GAME_XP_CAP) {
              awarded = DAILY_GAME_XP_CAP - usedToday;
              capped = true;
            }
          }
          newTotal = prev.localXpTotal + awarded;
          return {
            ...prev,
            localXpTotal: newTotal,
            localDailyGameXpDate: today,
            localDailyGameXpUsed: isGame ? usedToday + awarded : usedToday,
          };
        });
      }

      // Auto-complete matching Daily Quests
      if (source === "lesson_complete" || source === "pomodoro") {
        completeQuestIfNeeded("study_focus");
      } else if (isGame || source === "flashcards") {
        completeQuestIfNeeded("memory_play");
      } else if (source === "discussion") {
        completeQuestIfNeeded("social_bond");
      }

      if (awarded > 0 && !duplicate) {
        triggerPetCelebrate();
        const nextStage = getPetEvolutionForXp(newTotal).current.stage;
        if (nextStage > prevStage) {
          ambientEngine.playGameFx("level_up");
          showMascotBubble(
            `${activeMascot.name} vừa tiến hóa lên Cấp ${nextStage}! ${activeMascot.celebrateLine}`,
            "celebrate",
            `+${awarded} XP`
          );
        } else {
          showMascotBubble(
            options?.reason ?? activeMascot.celebrateLine,
            "xp",
            `+${awarded} XP`
          );
        }
      }

      return { awardedXp: awarded, newXpTotal: newTotal, capped, duplicate };
    },
    [
      xpTotal,
      isAuthenticated,
      completeQuestIfNeeded,
      triggerPetCelebrate,
      showMascotBubble,
      activeMascot.name,
      activeMascot.celebrateLine,
    ]
  );

  // Track daily active study day + daily streak XP (+25 XP once per day)
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    if (prefs.lastActiveDay !== today) {
      writePrefs((prev) => ({
        ...prev,
        lastActiveDay: today,
        studyDaysCount: prev.lastActiveDay
          ? prev.studyDaysCount + 1
          : Math.max(1, prev.studyDaysCount),
        localDailyGameXpDate: today,
        localDailyGameXpUsed:
          prev.localDailyGameXpDate === today ? prev.localDailyGameXpUsed : 0,
        dailyQuestsDate: today,
        completedQuestsToday:
          prev.dailyQuestsDate === today ? prev.completedQuestsToday : [],
      }));
      if (isAuthenticated) {
        const timer = window.setTimeout(() => {
          void awardXp("daily_streak", 25, {
            dedupeKey: `streak:${today}`,
            reason: `Điểm danh ngày học mới cùng ${activeMascot.name}!`,
          });
        }, 0);
        return () => window.clearTimeout(timer);
      }
    }
  }, [prefs.lastActiveDay, isAuthenticated, awardXp, activeMascot.name]);

  // Pomodoro tick interval -> awards +35 XP on work phase completion!
  useEffect(() => {
    if (!pomodoroRunning) return;
    const id = window.setInterval(() => {
      setPomodoroSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;

        if (pomodoroPhase === "work") {
          ambientEngine.playChime("work_done");
          writePrefs((curr) => ({
            ...curr,
            completedPomodoros: curr.completedPomodoros + 1,
          }));
          void awardXp("pomodoro", 35, {
            reason: `Hoàn thành trọn vẹn 1 phiên Pomodoro cùng ${activeMascot.name}!`,
          });
          toast.success(
            `Tuyệt vời! Hoàn thành 1 phiên Pomodoro (+35 XP cho ${activeMascot.name})`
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
    awardXp,
    activeMascot.name,
  ]);

  const setSelectedPetId = useCallback(
    (id: MascotId) => {
      writePrefs((prev) => ({ ...prev, selectedPetId: id }));
      const nextMascot = MASCOT_MAP[id];
      ambientEngine.playGameFx("pet_pat");
      triggerPetCelebrate();
      showMascotBubble(
        `Xin chào! ${nextMascot.name} vừa trở thành linh vật đồng hành chính của bạn!`,
        "celebrate"
      );
      if (isAuthenticated) {
        void fetch("/api/xp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "select_pet", petId: id }),
        }).catch(() => {});
      }
    },
    [isAuthenticated, triggerPetCelebrate, showMascotBubble]
  );

  const setMascotQuietMode = useCallback((quiet: boolean) => {
    writePrefs((prev) => ({ ...prev, mascotQuietMode: quiet }));
    if (quiet) {
      setMascotBubble(null);
    }
  }, []);

  const patMascot = useCallback(() => {
    ambientEngine.playGameFx("pet_pat");
    triggerPetCelebrate();
    const lines = activeMascot.patLines;
    const line = lines[patIndexRef.current % lines.length];
    patIndexRef.current += 1;
    const questDoneNow = completeQuestIfNeeded("social_bond");
    showMascotBubble(
      line,
      questDoneNow ? "xp" : "celebrate",
      questDoneNow ? "+10 XP Nhiệm vụ" : undefined
    );
  }, [activeMascot.patLines, triggerPetCelebrate, completeQuestIfNeeded, showMascotBubble]);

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

  // Global Keyboard Shortcuts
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
            toast.info(
              next ? "Bắt đầu đồng hồ Pomodoro" : "Đã tạm dừng Pomodoro"
            );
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

  const petStage = evolution.current.stage;
  const petTitle = `${activeMascot.name} · ${evolution.current.title}`;
  const petMessage = evolution.current.description;
  const petProgressPct = evolution.progressPct;
  const nextStageXp = evolution.next?.minXp ?? null;

  const value = useMemo<StudyAtmosphereContextValue>(
    () => ({
      prefs,
      resolvedVibe,
      activeScene,
      activeParticle,
      activePetAccessory,
      selectedPetId: prefs.selectedPetId,
      activeMascot,
      setSelectedPetId,
      setMascotQuietMode,
      xpTotal,
      studentLevel: levelInfo.level,
      xpInLevel: levelInfo.xpInLevel,
      xpPerLevel: levelInfo.xpPerLevel,
      petStage,
      petTitle,
      petMessage,
      petProgressPct,
      nextStageXp,
      petExcited,
      petAnimState,
      triggerPetReaction,
      dailyGameXpUsed,
      dailyGameXpCap: DAILY_GAME_XP_CAP,
      highScores,
      completedQuestsToday: prefs.completedQuestsToday,
      mascotBubble,
      showMascotBubble,
      dismissMascotBubble,
      patMascot,
      awardXp,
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
      activeMascot,
      setSelectedPetId,
      setMascotQuietMode,
      xpTotal,
      levelInfo.level,
      levelInfo.xpInLevel,
      levelInfo.xpPerLevel,
      petStage,
      petTitle,
      petMessage,
      petProgressPct,
      nextStageXp,
      petExcited,
      petAnimState,
      triggerPetReaction,
      dailyGameXpUsed,
      highScores,
      mascotBubble,
      showMascotBubble,
      dismissMascotBubble,
      patMascot,
      awardXp,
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
      <Suspense fallback={null}>
        <MascotRouteGreeter
          quietMode={prefs.mascotQuietMode}
          routeGreetings={activeMascot.routeGreetings}
          showMascotBubble={showMascotBubble}
          onRouteState={handleRouteState}
        />
      </Suspense>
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
