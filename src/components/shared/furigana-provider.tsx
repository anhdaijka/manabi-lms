"use client";

import {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
} from "react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "manabi_show_furigana";

interface FuriganaContextValue {
  showFurigana: boolean;
  enabled: boolean;
  toggleFurigana: () => void;
  setShowFurigana: (next: boolean) => void;
}

const FuriganaContext = createContext<FuriganaContextValue>({
  showFurigana: true,
  enabled: true,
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
    // Bỏ qua lỗi quota hoặc chế độ ẩn danh
  }
  listeners.forEach((cb) => cb());
}

export function FuriganaProvider({
  children,
  enabled = true,
}: {
  children: React.ReactNode;
  enabled?: boolean;
}) {
  const storedValue = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const showFurigana = enabled ? storedValue : false;

  const setShowFurigana = useCallback((next: boolean) => {
    writeStoredValue(next);
  }, []);

  const toggleFurigana = useCallback(() => {
    writeStoredValue(!getSnapshot());
  }, []);

  return (
    <FuriganaContext.Provider
      value={{ showFurigana, enabled, toggleFurigana, setShowFurigana }}
    >
      {children}
    </FuriganaContext.Provider>
  );
}

export function useFurigana() {
  return useContext(FuriganaContext);
}

export function FuriganaToggle({ className }: { className?: string }) {
  const { showFurigana, enabled, toggleFurigana } = useFurigana();

  if (!enabled) return null;

  return (
    <button
      type="button"
      onClick={toggleFurigana}
      aria-pressed={showFurigana}
      title={showFurigana ? "Ẩn phiên âm Furigana" : "Hiện phiên âm Furigana"}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs sm:text-sm font-medium transition-colors min-h-10 shrink-0",
        showFurigana
          ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
          : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50",
        className
      )}
    >
      <span className="font-semibold tracking-tight">あ/漢</span>
      <span className="hidden sm:inline text-[11px] uppercase">
        {showFurigana ? "ON" : "OFF"}
      </span>
    </button>
  );
}
