"use client";

import { useCallback, useSyncExternalStore } from "react";
import type {
  ReadingFontSize,
  ReadingLineHeight,
  ReadingPaperTheme,
} from "@/components/shared/rich-furigana-markdown";

export type ReadingLayoutMode = "balanced" | "split" | "steps" | "zen";

export interface ReadingPreferences {
  layout: ReadingLayoutMode;
  paperTheme: ReadingPaperTheme;
  fontSize: ReadingFontSize;
  lineHeight: ReadingLineHeight;
}

const STORAGE_KEY = "manabi:reading-prefs:v1";

export const DEFAULT_READING_PREFERENCES: ReadingPreferences = {
  layout: "balanced",
  paperTheme: "light",
  fontSize: "base",
  lineHeight: "relaxed",
};

function isValidLayout(v: unknown): v is ReadingLayoutMode {
  return v === "balanced" || v === "split" || v === "steps" || v === "zen";
}

function isValidPaper(v: unknown): v is ReadingPaperTheme {
  return v === "light" || v === "sepia" || v === "dark";
}

function isValidFontSize(v: unknown): v is ReadingFontSize {
  return v === "sm" || v === "base" || v === "lg" || v === "xl";
}

function isValidLineHeight(v: unknown): v is ReadingLineHeight {
  return v === "compact" || v === "relaxed" || v === "loose";
}

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedSnapshot: ReadingPreferences = DEFAULT_READING_PREFERENCES;

function parsePreferences(raw: string | null): ReadingPreferences {
  if (!raw) return DEFAULT_READING_PREFERENCES;
  try {
    const parsed = JSON.parse(raw) as Partial<ReadingPreferences>;
    return {
      layout: isValidLayout(parsed.layout)
        ? parsed.layout
        : DEFAULT_READING_PREFERENCES.layout,
      paperTheme: isValidPaper(parsed.paperTheme)
        ? parsed.paperTheme
        : DEFAULT_READING_PREFERENCES.paperTheme,
      fontSize: isValidFontSize(parsed.fontSize)
        ? parsed.fontSize
        : DEFAULT_READING_PREFERENCES.fontSize,
      lineHeight: isValidLineHeight(parsed.lineHeight)
        ? parsed.lineHeight
        : DEFAULT_READING_PREFERENCES.lineHeight,
    };
  } catch {
    return DEFAULT_READING_PREFERENCES;
  }
}

function getClientSnapshot(): ReadingPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedSnapshot = parsePreferences(raw);
    }
    return cachedSnapshot;
  } catch {
    return DEFAULT_READING_PREFERENCES;
  }
}

function getServerSnapshot(): ReadingPreferences {
  return DEFAULT_READING_PREFERENCES;
}

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  function handleStorage(event: StorageEvent) {
    if (event.key === STORAGE_KEY) {
      callback();
    }
  }
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", handleStorage);
  };
}

export function useReadingPreferences() {
  const prefs = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const updatePref = useCallback(
    <K extends keyof ReadingPreferences>(
      key: K,
      value: ReadingPreferences[K]
    ) => {
      const next: ReadingPreferences = { ...getClientSnapshot(), [key]: value };
      const serialized = JSON.stringify(next);
      cachedRaw = serialized;
      cachedSnapshot = next;
      try {
        window.localStorage.setItem(STORAGE_KEY, serialized);
      } catch {
        // Bỏ qua lỗi quota
      }
      emitChange();
    },
    []
  );

  const resetPrefs = useCallback(() => {
    cachedRaw = null;
    cachedSnapshot = DEFAULT_READING_PREFERENCES;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Bỏ qua
    }
    emitChange();
  }, []);

  return { prefs, updatePref, resetPrefs };
}
