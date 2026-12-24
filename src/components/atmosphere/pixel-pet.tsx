"use client";

import { useEffect, useState } from "react";
import type { PetAccessoryId } from "@/lib/constants/atmosphere";
import type { MascotId } from "@/lib/constants/mascots";
import { MASCOT_MAP } from "@/lib/constants/mascots";
import { cn } from "@/lib/utils";

export type PetAnimState =
  | "idle"
  | "walk"
  | "wave"
  | "study"
  | "sleep"
  | "celebrate"
  | "dizzy";

interface PixelPetProps {
  petId?: MascotId;
  stage: 1 | 2 | 3 | 4 | 5;
  accessory?: PetAccessoryId;
  size?: number;
  className?: string;
  excited?: boolean;
  animState?: PetAnimState;
  facing?: "left" | "right";
  animated?: boolean;
}

const ANIM_CLASS_MAP: Record<PetAnimState, string> = {
  idle: "animate-pet-idle",
  walk: "animate-pet-walk",
  wave: "animate-pet-wave",
  study: "animate-pet-study",
  sleep: "animate-pet-sleep",
  celebrate: "animate-pet-celebrate",
  dizzy: "animate-pet-dizzy",
};

/**
 * Crisp 16x16 multi-frame Codex-style animated pixel-art renderer for all 6
 * collectible ManabiLMS Mascots: Mochi, Kitsune, Koro, Hoot, Bao, Sora.
 * Supports natural eye blinking, 2-frame walk stride, waving paw, study book,
 * sleeping Zzz, joyful celebration stars/hearts, and dizzy stars.
 */
export function PixelPet({
  petId = "mochi",
  stage,
  accessory = "none",
  size = 44,
  className,
  excited = false,
  animState,
  facing = "right",
  animated = true,
}: PixelPetProps) {
  const mascot = MASCOT_MAP[petId] ?? MASCOT_MAP.mochi;
  const resolvedState: PetAnimState =
    animState ?? (excited ? "celebrate" : "idle");

  // 2-frame sprite clock for walk paws, wave paw, tail wag & particle phases
  const [frame, setFrame] = useState<0 | 1>(0);
  // Natural periodic eye blink during idle / walk / study
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    if (!animated) return;
    const intervalMs =
      resolvedState === "walk"
        ? 220
        : resolvedState === "wave" ||
            resolvedState === "celebrate" ||
            resolvedState === "dizzy"
          ? 260
          : resolvedState === "sleep"
            ? 850
            : 650;
    const id = window.setInterval(() => {
      setFrame((prev) => (prev === 0 ? 1 : 0));
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [animated, resolvedState]);

  useEffect(() => {
    if (
      !animated ||
      stage === 1 ||
      resolvedState === "sleep" ||
      resolvedState === "celebrate" ||
      resolvedState === "wave" ||
      resolvedState === "dizzy"
    ) {
      return;
    }
    let blinkTimeout: number | null = null;
    const schedule = window.setInterval(() => {
      setBlinking(true);
      blinkTimeout = window.setTimeout(() => {
        setBlinking(false);
      }, 170);
    }, 3900);
    return () => {
      window.clearInterval(schedule);
      if (blinkTimeout) window.clearTimeout(blinkTimeout);
    };
  }, [animated, stage, resolvedState]);

  const isHappyEyes =
    resolvedState === "celebrate" || resolvedState === "wave";
  const isClosedEyes =
    resolvedState === "sleep" || (blinking && resolvedState !== "dizzy");
  const isDizzy = resolvedState === "dizzy";

  function renderAccessory() {
    if (stage === 1 || accessory === "none") return null;
    switch (accessory) {
      case "santa":
        return (
          <g>
            <rect x="5" y="1" width="6" height="2" fill="#DC2626" />
            <rect x="7" y="0" width="4" height="1" fill="#DC2626" />
            <rect x="11" y="1" width="2" height="2" fill="#FFFFFF" />
            <rect x="4" y="3" width="8" height="1" fill="#FFFFFF" />
          </g>
        );
      case "tet":
        return (
          <g>
            <rect x="4" y="2" width="8" height="2" fill="#DC2626" />
            <rect x="5" y="2" width="6" height="1" fill="#FACC15" />
            <rect x="7" y="1" width="2" height="1" fill="#FACC15" />
            <rect x="12" y="4" width="2" height="2" fill="#FACC15" />
          </g>
        );
      case "witch":
        return (
          <g>
            <rect x="7" y="0" width="2" height="1" fill="#581C87" />
            <rect x="6" y="1" width="4" height="2" fill="#6B21A8" />
            <rect x="3" y="3" width="10" height="1" fill="#581C87" />
            <rect x="5" y="2" width="6" height="1" fill="#F97316" />
          </g>
        );
      case "sakura":
        return (
          <g>
            <rect x="10" y="3" width="2" height="1" fill="#F9A8D4" />
            <rect x="11" y="2" width="2" height="2" fill="#F472B6" />
            <rect x="11" y="3" width="1" height="1" fill="#FDF2F8" />
          </g>
        );
      case "shades":
        return (
          <g>
            <rect x="4" y="7" width="3" height="2" fill="#0F172A" />
            <rect x="9" y="7" width="3" height="2" fill="#0F172A" />
            <rect x="7" y="7" width="2" height="1" fill="#0F172A" />
            <rect x="5" y="7" width="1" height="1" fill="#38BDF8" />
            <rect x="10" y="7" width="1" height="1" fill="#38BDF8" />
          </g>
        );
      case "scarf":
        return (
          <g>
            <rect x="4" y="11" width="8" height="2" fill="#EA580C" />
            <rect x="5" y="11" width="2" height="1" fill="#FED7AA" />
            <rect x="9" y="11" width="2" height="1" fill="#FED7AA" />
            <rect x="10" y="13" width="2" height="2" fill="#EA580C" />
          </g>
        );
      case "lantern":
        return (
          <g>
            <rect x="13" y="6" width="1" height="2" fill="#F59E0B" />
            <rect x="12" y="8" width="3" height="3" fill="#EF4444" />
            <rect x="13" y="9" width="1" height="1" fill="#FDE047" />
          </g>
        );
      default:
        return null;
    }
  }

  function renderEvolutionOverlays() {
    return (
      <g>
        {/* Stage 3+: Scholar reading glasses */}
        {stage >= 3 && accessory !== "shades" && (
          <g>
            <rect
              x="4"
              y="7"
              width="3"
              height="2"
              fill="none"
              stroke="#0F766E"
              strokeWidth="0.6"
            />
            <rect
              x="9"
              y="7"
              width="3"
              height="2"
              fill="none"
              stroke="#0F766E"
              strokeWidth="0.6"
            />
            <rect x="7" y="8" width="2" height="0.6" fill="#0F766E" />
          </g>
        )}

        {/* Stage 4+: Scholar ribbon badge */}
        {stage >= 4 && (
          <g>
            <rect x="6" y="12" width="4" height="2" fill="#059669" />
            <rect x="7" y="12" width="2" height="1" fill="#FACC15" />
          </g>
        )}

        {/* Stage 5: Master golden aura sparkles */}
        {stage === 5 && (
          <g>
            <rect
              x="1"
              y={frame === 0 ? "3" : "2"}
              width="1"
              height="1"
              fill="#FACC15"
            />
            <rect
              x="14"
              y={frame === 0 ? "2" : "3"}
              width="1"
              height="1"
              fill="#FACC15"
            />
            <rect
              x="1"
              y={frame === 0 ? "10" : "11"}
              width="1"
              height="1"
              fill="#34D399"
            />
            <rect
              x="14"
              y={frame === 0 ? "12" : "11"}
              width="1"
              height="1"
              fill="#38BDF8"
            />
          </g>
        )}
      </g>
    );
  }

  /** Expressive eye layer synced across all 6 mascots for every Codex state */
  function renderEyes(
    baseColor = "#1E293B",
    sparkleColor?: string,
    y = 7
  ) {
    if (isClosedEyes) {
      return (
        <g>
          <rect x="4" y={y + 1} width="3" height="1" fill={baseColor} />
          <rect x="9" y={y + 1} width="3" height="1" fill={baseColor} />
        </g>
      );
    }
    if (isHappyEyes) {
      return (
        <g>
          <rect x="4" y={y + 1} width="1" height="1" fill={baseColor} />
          <rect x="5" y={y} width="1" height="1" fill={baseColor} />
          <rect x="6" y={y + 1} width="1" height="1" fill={baseColor} />
          <rect x="9" y={y + 1} width="1" height="1" fill={baseColor} />
          <rect x="10" y={y} width="1" height="1" fill={baseColor} />
          <rect x="11" y={y + 1} width="1" height="1" fill={baseColor} />
        </g>
      );
    }
    if (isDizzy) {
      return (
        <g>
          <rect x="4" y={y} width="1" height="1" fill={baseColor} />
          <rect x="6" y={y} width="1" height="1" fill={baseColor} />
          <rect x="5" y={y + 1} width="1" height="1" fill={baseColor} />
          <rect x="9" y={y} width="1" height="1" fill={baseColor} />
          <rect x="11" y={y} width="1" height="1" fill={baseColor} />
          <rect x="10" y={y + 1} width="1" height="1" fill={baseColor} />
        </g>
      );
    }
    return (
      <g>
        <rect x="5" y={y} width="1.5" height="2" fill={baseColor} />
        <rect x="9.5" y={y} width="1.5" height="2" fill={baseColor} />
        {sparkleColor && (
          <>
            <rect x="5" y={y} width="1" height="1" fill={sparkleColor} />
            <rect x="9.5" y={y} width="1" height="1" fill={sparkleColor} />
          </>
        )}
      </g>
    );
  }

  /** Kinetic Codex state overlays: walking paws, waving paw, study book, Zzz, stars & hearts */
  function renderKineticOverlays() {
    if (stage === 1) return null;
    const pawFill = mascot.accentHex;
    const pawHi = "#FFFBEB";

    return (
      <g>
        {/* Walk cycle: alternating 2-frame feet + tiny dust puff */}
        {resolvedState === "walk" && (
          <g>
            <rect
              x={frame === 0 ? "4" : "5"}
              y="15"
              width="2"
              height="1"
              fill={pawFill}
            />
            <rect
              x={frame === 0 ? "10" : "9"}
              y="15"
              width="2"
              height="1"
              fill={pawFill}
            />
            <rect
              x={frame === 0 ? "1" : "2"}
              y="14"
              width="1"
              height="1"
              fill="#CBD5E1"
              opacity="0.85"
            />
          </g>
        )}

        {/* Wave state: raised friendly paw oscillating */}
        {resolvedState === "wave" && (
          <g>
            <rect
              x="12"
              y={frame === 0 ? "8" : "7"}
              width="2"
              height="2"
              fill={pawFill}
            />
            <rect
              x="13"
              y={frame === 0 ? "8" : "7"}
              width="1"
              height="1"
              fill={pawHi}
            />
            <rect
              x="14"
              y={frame === 0 ? "5" : "4"}
              width="1"
              height="1"
              fill="#FACC15"
            />
          </g>
        )}

        {/* Study state: mini pixel open book + focus spark */}
        {resolvedState === "study" && (
          <g>
            <rect x="4" y="13" width="8" height="3" fill="#4F46E5" />
            <rect x="5" y="13" width="3" height="2" fill="#FFFBEB" />
            <rect x="8" y="13" width="3" height="2" fill="#FEF3C7" />
            <rect x="7.5" y="13" width="1" height="3" fill="#312E81" />
            <rect
              x="13"
              y={frame === 0 ? "3" : "2"}
              width="1"
              height="1"
              fill="#FDE047"
            />
            <rect
              x="14"
              y={frame === 0 ? "2" : "1"}
              width="1"
              height="1"
              fill="#38BDF8"
            />
          </g>
        )}

        {/* Sleep state: floating Z z z */}
        {resolvedState === "sleep" && (
          <g>
            <rect
              x="12"
              y={frame === 0 ? "3" : "2"}
              width="2"
              height="1"
              fill="#818CF8"
            />
            <rect
              x="12"
              y={frame === 0 ? "4" : "3"}
              width="1"
              height="1"
              fill="#A5B4FC"
            />
            <rect
              x="12"
              y={frame === 0 ? "5" : "4"}
              width="2"
              height="1"
              fill="#818CF8"
            />
            <rect
              x="14"
              y={frame === 0 ? "1" : "0"}
              width="2"
              height="1"
              fill="#C7D2FE"
            />
          </g>
        )}

        {/* Celebrate state: joyful raised paws + pixel heart & star */}
        {resolvedState === "celebrate" && (
          <g>
            <rect
              x="1"
              y={frame === 0 ? "3" : "2"}
              width="1"
              height="1"
              fill="#F43F5E"
            />
            <rect
              x="2"
              y={frame === 0 ? "2" : "1"}
              width="1"
              height="1"
              fill="#FB7185"
            />
            <rect
              x="13"
              y={frame === 0 ? "2" : "1"}
              width="2"
              height="1"
              fill="#FACC15"
            />
            <rect
              x="14"
              y={frame === 0 ? "1" : "0"}
              width="1"
              height="2"
              fill="#FDE047"
            />
          </g>
        )}

        {/* Dizzy state: orbiting stars above head */}
        {resolvedState === "dizzy" && (
          <g>
            <rect
              x={frame === 0 ? "3" : "5"}
              y="1"
              width="2"
              height="1"
              fill="#FACC15"
            />
            <rect
              x={frame === 0 ? "11" : "9"}
              y="1"
              width="2"
              height="1"
              fill="#F59E0B"
            />
            <rect
              x={frame === 0 ? "7" : "8"}
              y="0"
              width="1"
              height="1"
              fill="#FDE047"
            />
          </g>
        )}
      </g>
    );
  }

  function renderPetBody() {
    if (stage === 1) {
      return (
        <g>
          <rect x="5" y="3" width="6" height="1" fill="#475569" />
          <rect x="4" y="4" width="8" height="1" fill={mascot.eggTint} />
          <rect x="3" y="5" width="10" height="7" fill="#FFFBEB" />
          <rect x="4" y="12" width="8" height="2" fill={mascot.eggTint} />
          <rect x="5" y="14" width="6" height="1" fill="#94A3B8" />
          <rect x="5" y="6" width="2" height="2" fill={mascot.accentHex} />
          <rect x="9" y="8" width="2" height="2" fill={mascot.accentHex} />
          <rect x="6" y="10" width="1" height="1" fill={mascot.accentHex} />
        </g>
      );
    }

    const tailShift = frame === 1 ? -1 : 0;

    switch (petId) {
      case "kitsune":
        return (
          <g>
            <rect x="3" y="2" width="2" height="3" fill="#EA580C" />
            <rect x="11" y="2" width="2" height="3" fill="#EA580C" />
            <rect x="4" y="3" width="1" height="2" fill="#FFF7ED" />
            <rect x="11" y="3" width="1" height="2" fill="#FFF7ED" />
            <rect x="3" y="5" width="10" height="5" fill="#F97316" />
            <rect x="4" y="4" width="8" height="1" fill="#EA580C" />
            <rect x="3" y="9" width="10" height="2" fill="#FFF7ED" />
            <rect x="7" y="5" width="2" height="1" fill="#DC2626" />
            {renderEyes("#1E293B", "#FFFFFF", 7)}
            <rect x="7" y="9" width="2" height="1" fill="#1E293B" />
            <rect x="4" y="11" width="8" height="4" fill="#F97316" />
            <rect x="6" y="11" width="4" height="3" fill="#FFF7ED" />
            <rect
              x="12"
              y={10 + tailShift}
              width="3"
              height="3"
              fill="#EA580C"
            />
            <rect
              x="13"
              y={9 + tailShift}
              width="2"
              height="2"
              fill="#FFFFFF"
            />
          </g>
        );

      case "koro":
        return (
          <g>
            <rect x="3" y="3" width="2" height="2" fill="#D97706" />
            <rect x="11" y="3" width="2" height="2" fill="#D97706" />
            <rect x="3" y="5" width="10" height="6" fill="#F59E0B" />
            <rect x="4" y="4" width="8" height="1" fill="#F59E0B" />
            <rect x="5" y="6" width="1" height="1" fill="#FFFBEB" />
            <rect x="10" y="6" width="1" height="1" fill="#FFFBEB" />
            <rect x="4" y="8" width="8" height="3" fill="#FFFBEB" />
            {renderEyes("#1E293B", "#FFFFFF", 7)}
            <rect x="7" y="8" width="2" height="1" fill="#1E293B" />
            <rect
              x="7"
              y="9"
              width="2"
              height={resolvedState === "sleep" ? "1" : "2"}
              fill="#FB7185"
            />
            <rect x="4" y="11" width="8" height="4" fill="#F59E0B" />
            <rect x="6" y="11" width="4" height="4" fill="#FFFBEB" />
            <rect
              x="12"
              y={11 + tailShift}
              width="2"
              height="2"
              fill="#D97706"
            />
            <rect
              x="13"
              y={10 + tailShift}
              width="2"
              height="1"
              fill="#FEF3C7"
            />
          </g>
        );

      case "hoot":
        return (
          <g>
            <rect x="3" y="3" width="2" height="2" fill="#78350F" />
            <rect x="11" y="3" width="2" height="2" fill="#78350F" />
            <rect x="4" y="4" width="8" height="11" fill="#B45309" />
            <rect x="3" y="5" width="10" height="8" fill="#B45309" />
            <rect x="4" y="6" width="8" height="4" fill="#FEF3C7" />
            {renderEyes("#1E293B", "#FFFFFF", 7)}
            <rect x="7" y="9" width="2" height="1" fill="#F59E0B" />
            <rect x="5" y="11" width="6" height="3" fill="#FDE68A" />
            <rect x="6" y="12" width="1" height="1" fill="#92400E" />
            <rect x="9" y="12" width="1" height="1" fill="#92400E" />
            <rect
              x="2"
              y={8 + (resolvedState === "celebrate" ? tailShift : 0)}
              width="1"
              height="5"
              fill="#78350F"
            />
            <rect
              x="13"
              y={8 + (resolvedState === "celebrate" ? tailShift : 0)}
              width="1"
              height="5"
              fill="#78350F"
            />
            <rect x="5" y="15" width="2" height="1" fill="#F59E0B" />
            <rect x="9" y="15" width="2" height="1" fill="#F59E0B" />
          </g>
        );

      case "bao":
        return (
          <g>
            <rect x="3" y="3" width="3" height="2" fill="#1E293B" />
            <rect x="10" y="3" width="3" height="2" fill="#1E293B" />
            <rect x="3" y="5" width="10" height="6" fill="#F8FAFC" />
            <rect x="4" y="4" width="8" height="1" fill="#F8FAFC" />
            <rect x="4" y="6" width="3" height="3" fill="#1E293B" />
            <rect x="9" y="6" width="3" height="3" fill="#1E293B" />
            {isClosedEyes ? (
              <>
                <rect x="5" y="8" width="2" height="0.7" fill="#FFFFFF" />
                <rect x="9" y="8" width="2" height="0.7" fill="#FFFFFF" />
              </>
            ) : isHappyEyes ? (
              <>
                <rect x="5" y="7" width="1" height="1" fill="#FDE047" />
                <rect x="10" y="7" width="1" height="1" fill="#FDE047" />
              </>
            ) : (
              <>
                <rect x="5" y="7" width="1" height="1" fill="#FFFFFF" />
                <rect x="10" y="7" width="1" height="1" fill="#FFFFFF" />
              </>
            )}
            <rect x="7" y="9" width="2" height="1" fill="#0F172A" />
            <rect x="4" y="9" width="1" height="1" fill="#FDA4AF" />
            <rect x="11" y="9" width="1" height="1" fill="#FDA4AF" />
            <rect x="3" y="11" width="10" height="2" fill="#1E293B" />
            <rect x="5" y="12" width="6" height="3" fill="#F8FAFC" />
            <rect x="3" y="13" width="2" height="2" fill="#1E293B" />
            <rect x="11" y="13" width="2" height="2" fill="#1E293B" />
            <rect
              x="12"
              y={10 + tailShift}
              width="2"
              height="1"
              fill="#22C55E"
            />
            <rect
              x="13"
              y={9 + tailShift}
              width="2"
              height="1"
              fill="#16A34A"
            />
          </g>
        );

      case "sora":
        return (
          <g>
            <rect x="4" y="2" width="2" height="2" fill="#FACC15" />
            <rect x="10" y="2" width="2" height="2" fill="#FACC15" />
            <rect x="7" y="3" width="2" height="1" fill="#059669" />
            <rect x="3" y="4" width="10" height="7" fill="#10B981" />
            <rect x="4" y="10" width="8" height="1" fill="#6EE7B7" />
            {renderEyes("#0F172A", "#FEF08A", 7)}
            <rect x="7" y="9" width="2" height="1" fill="#065F46" />
            <rect
              x="1"
              y={8 + tailShift}
              width="2"
              height="3"
              fill="#38BDF8"
            />
            <rect
              x="13"
              y={8 + tailShift}
              width="2"
              height="3"
              fill="#38BDF8"
            />
            <rect x="4" y="11" width="8" height="4" fill="#10B981" />
            <rect x="6" y="11" width="4" height="4" fill="#A7F3D0" />
            <rect
              x="12"
              y={13 + tailShift}
              width="3"
              height="2"
              fill="#059669"
            />
          </g>
        );

      case "mochi":
      default:
        return (
          <g>
            {/* Calico ears (gentle twitch on frame 1 in idle/wave) */}
            <rect
              x="4"
              y={resolvedState === "wave" && frame === 1 ? "2" : "3"}
              width="2"
              height="2"
              fill="#F59E0B"
            />
            <rect x="10" y="3" width="2" height="2" fill="#F59E0B" />
            <rect
              x="4"
              y={resolvedState === "wave" && frame === 1 ? "3" : "4"}
              width="1"
              height="1"
              fill="#FDA4AF"
            />
            <rect x="11" y="4" width="1" height="1" fill="#FDA4AF" />
            {/* Head */}
            <rect x="3" y="5" width="10" height="6" fill="#FDE68A" />
            <rect x="4" y="4" width="8" height="1" fill="#FDE68A" />
            <rect x="7" y="4" width="2" height="2" fill="#D97706" />
            {/* Expressive Eyes, blush cheeks & smile */}
            {renderEyes("#1E293B", "#FFFFFF", 7)}
            <rect x="4" y="9" width="1.5" height="1" fill="#FB7185" />
            <rect x="10.5" y="9" width="1.5" height="1" fill="#FB7185" />
            <rect x="7" y="9" width="2" height="1" fill="#92400E" />
            {/* Body & wagging tail */}
            <rect x="4" y="11" width="8" height="4" fill="#FEF3C7" />
            <rect x="3" y="12" width="1" height="3" fill="#F59E0B" />
            <rect x="12" y="12" width="1" height="3" fill="#F59E0B" />
            <rect
              x="13"
              y={11 + tailShift}
              width="2"
              height="1"
              fill="#D97706"
            />
            <rect
              x="14"
              y={10 + tailShift}
              width="1"
              height="1"
              fill="#F59E0B"
            />
          </g>
        );
    }
  }

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center shrink-0 select-none",
        animated && ANIM_CLASS_MAP[resolvedState],
        className
      )}
      style={{
        width: size,
        height: size,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        className={cn(
          "pixel-art shrink-0 transition-transform duration-200",
          facing === "left" && "-scale-x-100"
        )}
        role="img"
        aria-label={`${mascot.name} cấp ${stage}`}
      >
        {renderPetBody()}
        {stage > 1 && renderEvolutionOverlays()}
        {renderAccessory()}
        {renderKineticOverlays()}
      </svg>
    </span>
  );
}

export type PixelMonsterType = "ink_slime" | "kanji_spirit" | "rune_golem";

export function PixelMonsterSprite({
  kind,
  isGolden = false,
  hurt = false,
  size = 76,
  className,
}: {
  kind: PixelMonsterType;
  isGolden?: boolean;
  hurt?: boolean;
  size?: number;
  className?: string;
}) {
  const primary = isGolden
    ? "#F59E0B"
    : kind === "ink_slime"
      ? "#6366F1"
      : kind === "kanji_spirit"
        ? "#EC4899"
        : "#475569";
  const highlight = isGolden
    ? "#FDE047"
    : kind === "ink_slime"
      ? "#A5B4FC"
      : kind === "kanji_spirit"
        ? "#F9A8D4"
        : "#94A3B8";
  const dark = isGolden ? "#B45309" : "#1E293B";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={cn(
        "pixel-art shrink-0 transition-transform duration-150",
        hurt && "translate-x-1.5 scale-95 brightness-150",
        className
      )}
      role="img"
      aria-label="Quái vật Pixel"
    >
      {kind === "ink_slime" && (
        <g>
          <rect x="5" y="4" width="6" height="2" fill={primary} />
          <rect x="3" y="6" width="10" height="7" fill={primary} />
          <rect x="2" y="9" width="12" height="5" fill={primary} />
          <rect x="4" y="6" width="3" height="2" fill={highlight} />
          <rect x="5" y="9" width="2" height="2" fill="#0F172A" />
          <rect x="9" y="9" width="2" height="2" fill="#0F172A" />
          <rect x="5" y="9" width="1" height="1" fill="#FFFFFF" />
          <rect x="9" y="9" width="1" height="1" fill="#FFFFFF" />
          <rect x="7" y="11" width="2" height="1" fill={dark} />
          {isGolden && (
            <>
              <rect x="6" y="2" width="4" height="2" fill="#FACC15" />
              <rect x="7" y="1" width="2" height="1" fill="#FEF08A" />
            </>
          )}
        </g>
      )}
      {kind === "kanji_spirit" && (
        <g>
          <rect x="4" y="2" width="8" height="2" fill={highlight} />
          <rect x="3" y="4" width="10" height="9" fill={primary} />
          <rect x="3" y="13" width="2" height="2" fill={primary} />
          <rect x="7" y="13" width="2" height="2" fill={primary} />
          <rect x="11" y="13" width="2" height="2" fill={primary} />
          <rect x="5" y="6" width="2" height="3" fill="#0F172A" />
          <rect x="9" y="6" width="2" height="3" fill="#0F172A" />
          <rect x="5" y="6" width="1" height="1" fill="#FDE047" />
          <rect x="9" y="6" width="1" height="1" fill="#FDE047" />
          <rect x="6" y="10" width="4" height="1" fill="#FFFFFF" />
          {isGolden && <rect x="1" y="4" width="1" height="1" fill="#FDE047" />}
        </g>
      )}
      {kind === "rune_golem" && (
        <g>
          <rect x="4" y="2" width="8" height="4" fill={primary} />
          <rect x="2" y="6" width="12" height="6" fill={primary} />
          <rect x="4" y="12" width="3" height="3" fill={dark} />
          <rect x="9" y="12" width="3" height="3" fill={dark} />
          <rect
            x="5"
            y="4"
            width="2"
            height="1"
            fill={isGolden ? "#FEF08A" : "#38BDF8"}
          />
          <rect
            x="9"
            y="4"
            width="2"
            height="1"
            fill={isGolden ? "#FEF08A" : "#38BDF8"}
          />
          <rect x="6" y="7" width="4" height="3" fill={highlight} />
          <rect
            x="7"
            y="8"
            width="2"
            height="1"
            fill={isGolden ? "#DC2626" : "#10B981"}
          />
        </g>
      )}
    </svg>
  );
}
