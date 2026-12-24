"use client";

import type { PetAccessoryId } from "@/lib/constants/atmosphere";
import { cn } from "@/lib/utils";

interface PixelPetProps {
  stage: 1 | 2 | 3 | 4 | 5;
  accessory?: PetAccessoryId;
  size?: number;
  className?: string;
  excited?: boolean;
}

/**
 * Crisp 16x16 pixel-art study companion ("Mèo Mochi Học Bài").
 * Evolves through 5 stages and wears seasonal/holiday pixel accessories.
 */
export function PixelPet({
  stage,
  accessory = "none",
  size = 44,
  className,
  excited = false,
}: PixelPetProps) {
  function renderAccessory() {
    if (stage === 1 || accessory === "none") return null;
    switch (accessory) {
      case "santa":
        return (
          <g>
            {/* Red Santa hat */}
            <rect x="5" y="1" width="6" height="2" fill="#DC2626" />
            <rect x="7" y="0" width="4" height="1" fill="#DC2626" />
            <rect x="11" y="1" width="2" height="2" fill="#FFFFFF" />
            <rect x="4" y="3" width="8" height="1" fill="#FFFFFF" />
          </g>
        );
      case "tet":
        return (
          <g>
            {/* Khăn đóng đỏ vàng ngày Tết + hoa mai nhỏ */}
            <rect x="4" y="2" width="8" height="2" fill="#DC2626" />
            <rect x="5" y="2" width="6" height="1" fill="#FACC15" />
            <rect x="7" y="1" width="2" height="1" fill="#FACC15" />
            {/* Hoa mai bên tai */}
            <rect x="12" y="4" width="2" height="2" fill="#FACC15" />
          </g>
        );
      case "witch":
        return (
          <g>
            {/* Mũ phù thủy Halloween */}
            <rect x="7" y="0" width="2" height="1" fill="#581C87" />
            <rect x="6" y="1" width="4" height="2" fill="#6B21A8" />
            <rect x="3" y="3" width="10" height="1" fill="#581C87" />
            <rect x="5" y="2" width="6" height="1" fill="#F97316" />
          </g>
        );
      case "sakura":
        return (
          <g>
            {/* Cánh hoa anh đào trên tai */}
            <rect x="10" y="3" width="2" height="1" fill="#F9A8D4" />
            <rect x="11" y="2" width="2" height="2" fill="#F472B6" />
            <rect x="11" y="3" width="1" height="1" fill="#FDF2F8" />
          </g>
        );
      case "shades":
        return (
          <g>
            {/* Kính râm mùa hè */}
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
            {/* Khăn choàng ấm mùa thu/đông */}
            <rect x="4" y="11" width="8" height="2" fill="#EA580C" />
            <rect x="5" y="11" width="2" height="1" fill="#FED7AA" />
            <rect x="9" y="11" width="2" height="1" fill="#FED7AA" />
            <rect x="10" y="13" width="2" height="2" fill="#EA580C" />
          </g>
        );
      case "lantern":
        return (
          <g>
            {/* Đèn lồng ngôi sao Trung Thu cạnh mèo */}
            <rect x="13" y="6" width="1" height="2" fill="#F59E0B" />
            <rect x="12" y="8" width="3" height="3" fill="#EF4444" />
            <rect x="13" y="9" width="1" height="1" fill="#FDE047" />
          </g>
        );
      default:
        return null;
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={cn(
        "pixel-art shrink-0 transition-transform duration-300",
        excited && "-translate-y-0.5 scale-105",
        className
      )}
      role="img"
      aria-label={`Mèo Mochi cấp ${stage}`}
    >
      {stage === 1 ? (
        /* Stage 1: Cozy Pixel Egg */
        <g>
          <rect x="5" y="3" width="6" height="1" fill="#475569" />
          <rect x="4" y="4" width="8" height="1" fill="#FEF3C7" />
          <rect x="3" y="5" width="10" height="7" fill="#FFFBEB" />
          <rect x="4" y="12" width="8" height="2" fill="#FEF3C7" />
          <rect x="5" y="14" width="6" height="1" fill="#CBD5E1" />
          {/* Cute emerald spots */}
          <rect x="5" y="6" width="2" height="2" fill="#34D399" />
          <rect x="9" y="8" width="2" height="2" fill="#10B981" />
          <rect x="6" y="10" width="1" height="1" fill="#6EE7B7" />
        </g>
      ) : (
        /* Stage 2–5: Pixel Cat Mochi */
        <g>
          {/* Ears */}
          <rect x="4" y="3" width="2" height="2" fill="#F59E0B" />
          <rect x="10" y="3" width="2" height="2" fill="#F59E0B" />
          <rect x="4" y="4" width="1" height="1" fill="#FDA4AF" />
          <rect x="11" y="4" width="1" height="1" fill="#FDA4AF" />

          {/* Head */}
          <rect x="3" y="5" width="10" height="6" fill="#FDE68A" />
          <rect x="4" y="4" width="8" height="1" fill="#FDE68A" />
          {/* Forehead stripes */}
          <rect x="7" y="4" width="2" height="2" fill="#D97706" />

          {/* Eyes */}
          <rect x="5" y="7" width="1" height="2" fill="#1E293B" />
          <rect x="10" y="7" width="1" height="2" fill="#1E293B" />
          {/* Rosy cheeks */}
          <rect x="4" y="9" width="1" height="1" fill="#FB7185" />
          <rect x="11" y="9" width="1" height="1" fill="#FB7185" />
          {/* Nose / smile */}
          <rect x="7" y="9" width="2" height="1" fill="#92400E" />

          {/* Body */}
          <rect x="4" y="11" width="8" height="4" fill="#FEF3C7" />
          <rect x="3" y="12" width="1" height="3" fill="#F59E0B" />
          <rect x="12" y="12" width="1" height="3" fill="#F59E0B" />
          {/* Tail */}
          <rect x="13" y="11" width="2" height="1" fill="#D97706" />
          <rect x="14" y="10" width="1" height="1" fill="#F59E0B" />

          {/* Stage 3+: Reading glasses (when not wearing summer shades) */}
          {stage >= 3 && accessory !== "shades" && (
            <g>
              <rect x="4" y="7" width="3" height="2" fill="none" stroke="#0F766E" strokeWidth="0.6" />
              <rect x="9" y="7" width="3" height="2" fill="none" stroke="#0F766E" strokeWidth="0.6" />
              <rect x="7" y="8" width="2" height="0.6" fill="#0F766E" />
            </g>
          )}

          {/* Stage 4+: Scholar emerald ribbon / book badge */}
          {stage >= 4 && (
            <g>
              <rect x="6" y="12" width="4" height="2" fill="#059669" />
              <rect x="7" y="12" width="2" height="1" fill="#FACC15" />
            </g>
          )}

          {/* Stage 5: Grandmaster golden aura sparkles */}
          {stage === 5 && (
            <g>
              <rect x="1" y="4" width="1" height="1" fill="#FACC15" />
              <rect x="14" y="3" width="1" height="1" fill="#FACC15" />
              <rect x="2" y="10" width="1" height="1" fill="#34D399" />
            </g>
          )}

          {renderAccessory()}
        </g>
      )}
    </svg>
  );
}
