"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { SUBJECT_PRESETS } from "@/lib/constants/subjects";
import type { SubjectType, TtsLang } from "@/lib/schemas/contracts";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "manabi_show_furigana";

export type AnnotationRevealMode = "always" | "hover";

interface FuriganaContextValue {
  showFurigana: boolean;
  enabled: boolean;
  subjectType: SubjectType;
  enableTts: boolean;
  ttsLang: TtsLang;
  ttsRate: number;
  setTtsRate: (rate: number) => void;
  toneColors: boolean;
  toggleToneColors: () => void;
  revealMode: AnnotationRevealMode;
  setRevealMode: (mode: AnnotationRevealMode) => void;
  toggleFurigana: () => void;
  setShowFurigana: (next: boolean) => void;
}

const FuriganaContext = createContext<FuriganaContextValue>({
  showFurigana: true,
  enabled: true,
  subjectType: "japanese",
  enableTts: false,
  ttsLang: "ja-JP",
  ttsRate: 1,
  setTtsRate: () => {},
  toneColors: true,
  toggleToneColors: () => {},
  revealMode: "always",
  setRevealMode: () => {},
  toggleFurigana: () => {},
  setShowFurigana: () => {},
});

const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  function onStorage(event: StorageEvent) {
    if (event.key === STORAGE_KEY) callback();
  }
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): boolean {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "false") return false;
    return true;
  } catch {
    return true;
  }
}

function getServerSnapshot(): boolean {
  return true;
}

function writeStoredValue(next: boolean) {
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? "true" : "false");
  } catch {
    // ignore storage quota errors
  }
  listeners.forEach((cb) => cb());
}

export function FuriganaProvider({
  children,
  enabled = true,
  subjectType = "japanese",
  enableTts = false,
  ttsLang,
  initialToneColors = true,
}: {
  children: React.ReactNode;
  enabled?: boolean;
  subjectType?: SubjectType;
  enableTts?: boolean;
  ttsLang?: TtsLang;
  initialToneColors?: boolean;
}) {
  const storedValue = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const [ttsRate, setTtsRate] = useState<number>(1);
  const [toneColors, setToneColors] = useState<boolean>(initialToneColors);
  const [revealMode, setRevealMode] = useState<AnnotationRevealMode>("always");

  const resolvedTtsLang: TtsLang =
    ttsLang ?? SUBJECT_PRESETS[subjectType]?.ttsLangDefault ?? "ja-JP";

  const showFurigana = enabled ? storedValue : false;

  const setShowFurigana = useCallback((next: boolean) => {
    writeStoredValue(next);
  }, []);

  const toggleFurigana = useCallback(() => {
    writeStoredValue(!getSnapshot());
  }, []);

  const toggleToneColors = useCallback(() => {
    setToneColors((prev) => !prev);
  }, []);

  // Listen to global hotkey Alt + F
  useEffect(() => {
    if (!enabled) return;
    function onHotkeyToggle() {
      writeStoredValue(!getSnapshot());
    }
    window.addEventListener("manabi:toggle-furigana", onHotkeyToggle);
    return () =>
      window.removeEventListener("manabi:toggle-furigana", onHotkeyToggle);
  }, [enabled]);

  return (
    <FuriganaContext.Provider
      value={{
        showFurigana,
        enabled,
        subjectType,
        enableTts,
        ttsLang: resolvedTtsLang,
        ttsRate,
        setTtsRate,
        toneColors,
        toggleToneColors,
        revealMode,
        setRevealMode,
        toggleFurigana,
        setShowFurigana,
      }}
    >
      {children}
    </FuriganaContext.Provider>
  );
}

export function useFurigana() {
  return useContext(FuriganaContext);
}

export function FuriganaToggle({ className }: { className?: string }) {
  const { showFurigana, enabled, subjectType, toggleFurigana } = useFurigana();

  if (!enabled) return null;

  const preset = SUBJECT_PRESETS[subjectType] ?? SUBJECT_PRESETS.japanese;

  return (
    <button
      type="button"
      onClick={toggleFurigana}
      aria-pressed={showFurigana}
      title={
        showFurigana
          ? `Ẩn ${preset.annotationLabel} (Alt + F)`
          : `Hiện ${preset.annotationLabel} (Alt + F)`
      }
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs sm:text-sm font-medium transition-colors min-h-10 shrink-0",
        showFurigana
          ? "border-primary/40 bg-accent text-accent-foreground hover:opacity-90"
          : "border-border bg-card text-muted-foreground hover:bg-muted",
        className
      )}
    >
      <span className="font-semibold tracking-tight">
        {preset.annotationShortLabel}
      </span>
      <span className="hidden sm:inline text-[11px] uppercase">
        {showFurigana ? "ON" : "OFF"}
      </span>
    </button>
  );
}
