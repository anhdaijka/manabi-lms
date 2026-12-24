"use client";

import { useEffect, useState } from "react";
import { Heart, Sparkles } from "lucide-react";
import { PixelPet, type PetAnimState } from "@/components/atmosphere/pixel-pet";
import { cn } from "@/lib/utils";

const MOCHI_HERO_DIALOGUES: { state: PetAnimState; text: string }[] = [
  {
    state: "wave",
    text: "Xin chào! Mình là Mochi — bạn đồng hành học ngoại ngữ của bạn nè!",
  },
  {
    state: "celebrate",
    text: "Học xong bài hoặc đấu game 2D là mình có thêm XP để lớn lên đó!",
  },
  {
    state: "study",
    text: "Nhập mã lớp hoặc đăng nhập bên cạnh để tụi mình mở bài ngay nha.",
  },
  {
    state: "walk",
    text: "Bấm vào mình bất cứ lúc nào để đổi biểu cảm và nghe lời cổ vũ nhé!",
  },
];

/**
 * Single Representative Landing Mascot — Mochi (Mèo Đậu Đỏ):
 * Stands proudly on a sculpted Playful Claymorphism pedestal with Codex-style
 * multi-state animations (idle blink, mini patrol walk, wave, study, jump)
 * and a floating Clay speech bubble.
 */
export function HomeMascotWelcome() {
  const [lineIdx, setLineIdx] = useState(0);
  const [animState, setAnimState] = useState<PetAnimState>("wave");
  const [walkOffset, setWalkOffset] = useState(0);
  const [facing, setFacing] = useState<"left" | "right">("right");

  // Subtle Codex-style ambient loop on the landing pedestal
  useEffect(() => {
    const t0 = window.setTimeout(() => {
      setAnimState("idle");
    }, 2600);

    let stepDir: 1 | -1 = 1;
    let stopTimer: number | null = null;
    const patrol = window.setInterval(() => {
      setAnimState((current) => {
        if (current === "celebrate") return current;
        setFacing(stepDir > 0 ? "right" : "left");
        setWalkOffset(stepDir * 22);
        stepDir = stepDir > 0 ? -1 : 1;
        stopTimer = window.setTimeout(() => {
          setAnimState("idle");
        }, 1800);
        return "walk";
      });
    }, 6800);

    return () => {
      window.clearTimeout(t0);
      window.clearInterval(patrol);
      if (stopTimer) window.clearTimeout(stopTimer);
    };
  }, []);

  function handlePokeMochi() {
    const nextIdx = (lineIdx + 1) % MOCHI_HERO_DIALOGUES.length;
    const nextDialogue = MOCHI_HERO_DIALOGUES[nextIdx];
    setLineIdx(nextIdx);
    setAnimState(nextDialogue.state);
    if (nextDialogue.state === "walk") {
      setFacing((prev) => (prev === "right" ? "left" : "right"));
      setWalkOffset((prev) => (prev >= 0 ? -24 : 24));
    } else {
      setWalkOffset(0);
    }
    window.setTimeout(() => {
      setAnimState("idle");
    }, 2400);
  }

  const currentLine = MOCHI_HERO_DIALOGUES[lineIdx];

  return (
    <div className="clay-card relative overflow-hidden p-5 sm:p-6">
      {/* Subtle decorative clay glow circles */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-amber-300/25 dark:bg-amber-400/10 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-primary/15 blur-2xl"
      />

      <div className="relative flex flex-col sm:flex-row items-center gap-5">
        {/* Single Representative Mascot Stage (Mochi ONLY) */}
        <button
          type="button"
          onClick={handlePokeMochi}
          onMouseEnter={() => {
            if (animState === "idle") setAnimState("wave");
          }}
          aria-label="Chạm vào Mochi để chào hỏi"
          className="group relative flex h-32 w-36 shrink-0 flex-col items-center justify-end rounded-[1.5rem] bg-gradient-to-b from-amber-100/80 via-violet-50/70 to-emerald-100/75 dark:from-violet-950/70 dark:via-indigo-950/60 dark:to-emerald-950/50 pb-4 shadow-(--clay-inset) border border-border/60 cursor-pointer focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          {/* Floating Mochi Sprite patrolling gently on the pedestal */}
          <div
            className="relative z-10 transition-transform duration-1000 ease-in-out"
            style={{ transform: `translateX(${walkOffset}px)` }}
          >
            <PixelPet
              petId="mochi"
              stage={3}
              accessory="none"
              size={68}
              animState={animState}
              facing={facing}
            />
          </div>

          {/* Molded Clay Perch Ledge */}
          <div
            aria-hidden="true"
            className="mt-0.5 h-3 w-24 rounded-full bg-primary/15 dark:bg-primary/25 shadow-inner transition-transform duration-1000 ease-in-out"
            style={{ transform: `translateX(${walkOffset * 0.35}px)` }}
          />
        </button>

        {/* Codex-Style Interactive Clay Speech Bubble */}
        <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left">
          <div className="clay-bubble relative px-4 py-3 text-left">
            {/* Speech pointer triangle on desktop */}
            <span
              aria-hidden="true"
              className="hidden sm:block absolute -left-2 top-6 h-3.5 w-3.5 rotate-45 border-b border-l border-(--clay-border-tint) bg-popover"
            />
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold font-heading text-primary">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                Mochi · Mèo Đậu Đỏ
              </span>
              <span className="text-[11px] font-medium text-muted-foreground">
                {animState === "walk"
                  ? "Đang dạo chơi"
                  : animState === "study"
                    ? "Đang đọc bài"
                    : animState === "celebrate"
                      ? "Đang cổ vũ"
                      : "Sẵn sàng học"}
              </span>
            </div>
            <p className="text-sm font-medium leading-relaxed text-foreground">
              “{currentLine.text}”
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              Linh vật đại diện ManabiLMS · Bấm vào Mochi để tương tác
            </span>
            <button
              type="button"
              onClick={handlePokeMochi}
              className={cn(
                "clay-btn-soft inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-foreground cursor-pointer"
              )}
            >
              <Heart className="h-3.5 w-3.5 text-rose-500 fill-rose-500" />
              Chào Mochi
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
