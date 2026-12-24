"use client";

import { useEffect, useRef, useState } from "react";
import { PixelPet, type PetAnimState } from "@/components/atmosphere/pixel-pet";
import { cn } from "@/lib/utils";

const MOCHI_TAP_LINES: { state: PetAnimState; text: string }[] = [
  { state: "wave", text: "Chào bạn! Cùng vào lớp học nha!" },
  { state: "celebrate", text: "Chơi game ôn từ nhận XP nuôi mình nhé!" },
  { state: "study", text: "Nhập mã lớp bên dưới để bắt đầu ngay." },
];

/**
 * Single Representative Landing Mascot — Mochi (Mèo Đậu Đỏ).
 * Speech bubble is hidden by default and only pops transiently on tap.
 * Supports gentle horizontal drag & patrol across the sculpted clay pedestal.
 */
export function HomeMascotWelcome() {
  const [lineIdx, setLineIdx] = useState(0);
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [animState, setAnimState] = useState<PetAnimState>("idle");
  const [offsetX, setOffsetX] = useState(0);
  const [facing, setFacing] = useState<"left" | "right">("right");
  const [isDragging, setIsDragging] = useState(false);

  const bubbleTimerRef = useRef<number | null>(null);
  const animTimerRef = useRef<number | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    originX: number;
    moved: boolean;
  } | null>(null);

  // Gentle ambient patrol loop on the clay pedestal
  useEffect(() => {
    let dir: 1 | -1 = 1;
    let stopTimer: number | null = null;
    const patrol = window.setInterval(() => {
      setAnimState((current) => {
        if (current !== "idle") return current;
        setFacing(dir > 0 ? "right" : "left");
        setOffsetX(dir * 38);
        dir = dir > 0 ? -1 : 1;
        stopTimer = window.setTimeout(() => {
          setAnimState((st) => (st === "walk" ? "idle" : st));
        }, 1600);
        return "walk";
      });
    }, 6500);

    return () => {
      window.clearInterval(patrol);
      if (stopTimer) window.clearTimeout(stopTimer);
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    };
  }, []);

  function triggerTap() {
    const line = MOCHI_TAP_LINES[lineIdx % MOCHI_TAP_LINES.length];
    setLineIdx((i) => i + 1);
    setAnimState(line.state);
    setBubbleText(line.text);

    if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    animTimerRef.current = window.setTimeout(() => setAnimState("idle"), 2200);

    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => setBubbleText(null), 3600);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      originX: offsetX,
      moved: false,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) >= 6) {
      drag.moved = true;
      setIsDragging(true);
      setAnimState("drag");
      setBubbleText(null);
    }
    if (drag.moved) {
      if (Math.abs(dx) > 2) {
        setFacing(dx < 0 ? "left" : "right");
      }
      setOffsetX(Math.max(-90, Math.min(90, drag.originX + dx)));
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (drag.moved) {
      setIsDragging(false);
      setAnimState("idle");
    } else {
      triggerTap();
    }
  }

  return (
    <div className="clay-card relative overflow-visible px-6 py-5">
      {/* Subtle decorative clay glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      >
        <div className="absolute -top-10 -right-10 h-28 w-28 rounded-full bg-amber-300/25 dark:bg-amber-400/10 blur-2xl" />
        <div className="absolute -bottom-10 -left-10 h-28 w-28 rounded-full bg-primary/15 blur-2xl" />
      </div>

      {/* Sculpted Clay Stage for Mochi */}
      <div className="relative flex h-32 w-full flex-col items-center justify-end rounded-[1.5rem] bg-gradient-to-b from-amber-100/75 via-violet-50/65 to-emerald-100/70 dark:from-violet-950/65 dark:via-indigo-950/55 dark:to-emerald-950/45 pb-4 shadow-(--clay-inset) border border-border/60">
        {/* On-demand transient speech bubble (ONLY appears on tap) */}
        {bubbleText && !isDragging && (
          <div
            role="status"
            className="clay-bubble absolute -top-9 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap px-3.5 py-2 text-xs font-semibold text-foreground"
          >
            {bubbleText}
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 h-3 w-3 rotate-45 border-b border-r border-(--clay-border-tint) bg-popover"
            />
          </div>
        )}

        {/* Interactive Draggable / Tappable Mochi */}
        <div
          role="button"
          tabIndex={0}
          aria-label="Mochi — chạm hoặc kéo nhẹ"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              triggerTap();
            }
          }}
          className={cn(
            "relative z-10 flex flex-col items-center select-none touch-none focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring rounded-2xl",
            isDragging
              ? "cursor-grabbing scale-110"
              : "cursor-grab transition-transform duration-1000 ease-in-out"
          )}
          style={{ transform: `translateX(${offsetX}px)` }}
        >
          <PixelPet
            petId="mochi"
            stage={3}
            accessory="none"
            size={74}
            animState={isDragging ? "drag" : animState}
            facing={facing}
          />
          <div
            aria-hidden="true"
            className={cn(
              "-mt-0.5 h-2.5 rounded-full bg-primary/20 dark:bg-primary/30 transition-all",
              isDragging ? "w-10 opacity-40 translate-y-1.5" : "w-16 opacity-80"
            )}
          />
        </div>
      </div>
    </div>
  );
}
