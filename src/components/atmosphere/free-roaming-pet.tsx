"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BellOff,
  Check,
  Gamepad2,
  Heart,
  Home,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { MASCOT_ROSTER } from "@/lib/constants/mascots";
import { useStudyAtmosphere } from "@/components/atmosphere/study-atmosphere-provider";
import { PixelPet } from "@/components/atmosphere/pixel-pet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PET_HITBOX = 60;
const EDGE_PAD = 16;
const DRAG_THRESHOLD = 6;

function clampCoords(x: number, y: number): { x: number; y: number } {
  if (typeof window === "undefined") return { x, y };
  const maxX = Math.max(EDGE_PAD, window.innerWidth - PET_HITBOX - EDGE_PAD);
  const maxY = Math.max(EDGE_PAD, window.innerHeight - PET_HITBOX - EDGE_PAD);
  return {
    x: Math.max(EDGE_PAD, Math.min(maxX, Math.round(x))),
    y: Math.max(EDGE_PAD, Math.min(maxY, Math.round(y))),
  };
}

function getDefaultCoords(): { x: number; y: number } {
  if (typeof window === "undefined") return { x: 24, y: 24 };
  const isMobile = window.innerWidth < 768;
  return clampCoords(
    window.innerWidth - PET_HITBOX - (isMobile ? 16 : 28),
    window.innerHeight - PET_HITBOX - (isMobile ? 140 : 88)
  );
}

/**
 * Free-roaming draggable desktop-pet companion layer.
 * - Hidden on `/` (Landing hero renders single representative Mochi).
 * - Pointer drag anywhere on screen (6px threshold distinguishes tap vs drag).
 * - Stays & gently patrols around its drop position, persisted in localStorage.
 * - Speech bubble appears ONLY on demand (tap/pat, XP reward, Pomodoro finish).
 */
export function FreeRoamingPetCompanion() {
  const pathname = usePathname();
  const {
    prefs,
    selectedPetId,
    activeMascot,
    setSelectedPetId,
    setMascotQuietMode,
    xpTotal,
    studentLevel,
    petStage,
    petProgressPct,
    petExcited,
    petAnimState,
    activePetAccessory,
    mascotBubble,
    dismissMascotBubble,
    patMascot,
    petPosition,
    setPetPosition,
    resetPetPosition,
    studioOpen,
    setStudioOpen,
  } = useStudyAtmosphere();

  const [menuOpen, setMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragCoords, setDragCoords] = useState<{ x: number; y: number } | null>(
    null
  );
  const [dragTilt, setDragTilt] = useState(0);
  const [patrolOffset, setPatrolOffset] = useState(0);
  const [facing, setFacing] = useState<"left" | "right">("right");
  const [viewportTick, setViewportTick] = useState(0);

  const pointerStartRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    lastClientX: number;
    moved: boolean;
  } | null>(null);

  // Re-clamp smoothly on window resize
  useEffect(() => {
    const onResize = () => setViewportTick((t) => t + 1);
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Gentle local patrol around the current drop spot when walking
  useEffect(() => {
    if (isDragging || menuOpen || petAnimState !== "walk") return;
    let dir: 1 | -1 = -1;
    const step = () => {
      setFacing(dir < 0 ? "left" : "right");
      setPatrolOffset((prev) => {
        const next = prev + dir * 24;
        if (next <= -26) {
          dir = 1;
          return -26;
        }
        if (next >= 26) {
          dir = -1;
          return 26;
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
  }, [isDragging, menuOpen, petAnimState]);

  // Hide global companion on Landing `/` so only the single Hero Mochi appears there
  if (pathname === "/") {
    return null;
  }

  // Resolve clamped position (viewportTick forces recompute on resize)
  void viewportTick;
  const basePos =
    dragCoords ??
    (petPosition
      ? clampCoords(petPosition.x, petPosition.y)
      : getDefaultCoords());

  const liveX = isDragging ? basePos.x : basePos.x + patrolOffset;
  const liveY = basePos.y;

  // Smart bubble/menu placement so they never clip off top or side edges
  const nearTop = liveY < 165;
  const nearLeft =
    typeof window !== "undefined" ? liveX < 210 : false;
  const nearRight =
    typeof window !== "undefined"
      ? window.innerWidth - liveX < 260
      : true;

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const startOrigin = clampCoords(liveX, liveY);
    pointerStartRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: startOrigin.x,
      originY: startOrigin.y,
      lastClientX: e.clientX,
      moved: false,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = pointerStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;

    if (!drag.moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD) {
      drag.moved = true;
      setIsDragging(true);
      setMenuOpen(false);
      setPatrolOffset(0);
    }

    if (drag.moved) {
      const vx = e.clientX - drag.lastClientX;
      drag.lastClientX = e.clientX;
      if (Math.abs(vx) > 1.5) {
        setFacing(vx < 0 ? "left" : "right");
      }
      setDragTilt(Math.max(-14, Math.min(14, vx * 0.7)));
      setDragCoords(clampCoords(drag.originX + dx, drag.originY + dy));
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const drag = pointerStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    pointerStartRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }

    if (drag.moved) {
      const finalPos = clampCoords(
        drag.originX + (e.clientX - drag.startClientX),
        drag.originY + (e.clientY - drag.startClientY)
      );
      setIsDragging(false);
      setDragTilt(0);
      setDragCoords(null);
      setPatrolOffset(0);
      setPetPosition(finalPos);
    } else {
      // Genuine tap/click: pat mascot (fires transient bubble) & toggle compact menu
      patMascot();
      setMenuOpen((prev) => !prev);
    }
  }

  const effectiveAnim = isDragging ? "drag" : petAnimState;

  return (
    <div
      className={cn(
        "fixed top-0 left-0 z-45 pointer-events-none select-none",
        !isDragging && "transition-transform duration-700 ease-in-out"
      )}
      style={{
        transform: `translate3d(${liveX}px, ${liveY}px, 0)`,
        width: PET_HITBOX,
        height: PET_HITBOX,
      }}
    >
      {/* 1. On-Demand Clay Speech Bubble (ONLY shown on tap, XP reward, or Pomodoro finish) */}
      {mascotBubble && !menuOpen && !studioOpen && !isDragging && (
        <div
          role="status"
          className={cn(
            "clay-bubble pointer-events-auto absolute w-max max-w-[260px] px-3.5 py-2.5",
            nearTop ? "top-[calc(100%+10px)]" : "bottom-[calc(100%+10px)]",
            nearLeft
              ? "left-0"
              : nearRight
                ? "right-0"
                : "left-1/2 -translate-x-1/2",
            (mascotBubble.tone === "xp" || mascotBubble.tone === "celebrate") &&
              "ring-2 ring-primary/40"
          )}
        >
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1 space-y-0.5">
              {mascotBubble.xpBadge && (
                <span className="inline-block rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {mascotBubble.xpBadge}
                </span>
              )}
              <p className="text-xs font-medium leading-snug text-foreground">
                {mascotBubble.text}
              </p>
            </div>
            <button
              type="button"
              onClick={dismissMascotBubble}
              aria-label="Ẩn"
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {/* 2. Compact Interactive Mascot Popover (on tap) */}
      {menuOpen && !isDragging && (
        <section
          aria-label="Linh vật"
          className={cn(
            "clay-card pointer-events-auto absolute w-[280px] bg-card/98 backdrop-blur-xl p-3.5 space-y-3",
            nearTop ? "top-[calc(100%+10px)]" : "bottom-[calc(100%+10px)]",
            nearLeft ? "left-0" : "right-0"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="clay-inset flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                <PixelPet
                  petId={selectedPetId}
                  stage={petStage}
                  accessory={activePetAccessory}
                  size={36}
                  animState={petAnimState}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-extrabold text-foreground truncate">
                    {activeMascot.name}
                  </p>
                  <span className="text-[11px] font-mono font-bold tabular-nums text-primary">
                    Lv.{studentLevel}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-28 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-300"
                    style={{ width: `${petProgressPct}%` }}
                  />
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Đóng"
              className="inline-flex h-7 w-7 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 6-Pet Quick Switcher with High-Contrast Selection */}
          <div className="grid grid-cols-6 gap-1.5">
            {MASCOT_ROSTER.map((pet) => {
              const selected = pet.id === selectedPetId;
              return (
                <button
                  key={pet.id}
                  type="button"
                  title={pet.name}
                  aria-pressed={selected}
                  onClick={() => setSelectedPetId(pet.id)}
                  className={cn(
                    "relative flex items-center justify-center rounded-xl border-2 p-1 transition-all cursor-pointer",
                    selected
                      ? "border-primary bg-primary/20 ring-2 ring-primary/35 shadow-(--clay-shadow-sm) scale-105"
                      : "border-border bg-muted/40 hover:border-primary/50 hover:bg-muted"
                  )}
                >
                  <PixelPet
                    petId={pet.id}
                    stage={Math.max(2, petStage) as 2 | 3 | 4 | 5}
                    size={26}
                  />
                  {selected && (
                    <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Crisp Action Row */}
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              onClick={patMascot}
              className="flex-1 h-8 text-xs gap-1"
            >
              <Heart className="h-3.5 w-3.5" />
              Xoa đầu
            </Button>
            <Link
              href="/learn/arcade"
              onClick={() => setMenuOpen(false)}
              className="clay-btn-soft inline-flex h-8 items-center justify-center gap-1 px-2.5 text-xs font-bold text-foreground"
            >
              <Gamepad2 className="h-3.5 w-3.5 text-primary" />
              Game
            </Link>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setStudioOpen(true);
              }}
              title="Phòng học"
              className="clay-btn-soft inline-flex h-8 w-8 items-center justify-center text-foreground cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Minimal Utility Footer */}
          <div className="flex items-center justify-between pt-1.5 border-t border-border/70 text-[11px] text-muted-foreground">
            <button
              type="button"
              onClick={() => setMascotQuietMode(!prefs.mascotQuietMode)}
              className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
            >
              {prefs.mascotQuietMode ? (
                <>
                  <BellOff className="h-3 w-3" />
                  Đang tắt thoại
                </>
              ) : (
                <>
                  <Bell className="h-3 w-3 text-primary" />
                  Bật thoại
                </>
              )}
            </button>
            <span className="font-mono tabular-nums">
              {xpTotal.toLocaleString("vi-VN")} XP
            </span>
            {petPosition && (
              <button
                type="button"
                onClick={() => {
                  resetPetPosition();
                  setPatrolOffset(0);
                }}
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline cursor-pointer"
              >
                <Home className="h-3 w-3" />
                Về góc
              </button>
            )}
          </div>
        </section>
      )}

      {/* 3. Draggable Living Pet Sprite */}
      <div
        role="button"
        tabIndex={0}
        aria-label={`${activeMascot.name} — chạm để tương tác hoặc kéo thả`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            patMascot();
            setMenuOpen((prev) => !prev);
          }
        }}
        className={cn(
          "pointer-events-auto relative flex h-full w-full flex-col items-center justify-end touch-none focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring rounded-2xl",
          isDragging ? "cursor-grabbing" : "cursor-grab"
        )}
        style={{
          transform: isDragging
            ? `rotate(${dragTilt}deg) scale(1.12)`
            : undefined,
          transition: isDragging ? "none" : "transform 180ms ease-out",
        }}
      >
        <PixelPet
          petId={selectedPetId}
          stage={petStage}
          accessory={activePetAccessory}
          size={52}
          animState={effectiveAnim}
          facing={facing}
          excited={petExcited}
        />
        <span
          aria-hidden="true"
          className={cn(
            "-mt-1 h-1.5 rounded-full bg-foreground/20 blur-[1.5px] transition-all",
            isDragging ? "w-6 translate-y-2 opacity-45" : "w-9 opacity-80"
          )}
        />
      </div>
    </div>
  );
}
