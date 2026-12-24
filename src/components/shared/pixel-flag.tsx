"use client";

import type { SubjectType } from "@/lib/schemas/contracts";
import { SUBJECT_PRESETS } from "@/lib/constants/subjects";
import { cn } from "@/lib/utils";

interface PixelFlagProps {
  subject: SubjectType;
  size?: "sm" | "md" | "lg";
  className?: string;
  showLabel?: boolean;
}

const SIZE_CLASSES = {
  sm: "w-5 h-3.5",
  md: "w-6 h-4",
  lg: "w-8 h-5.5",
};

/**
 * Crisp pixel-art country flag emblems for each supported course language.
 * Rendered on a 12x8 pixel grid with crispEdges for authentic retro clarity.
 */
export function PixelFlag({
  subject,
  size = "md",
  className,
  showLabel = false,
}: PixelFlagProps) {
  const preset = SUBJECT_PRESETS[subject] ?? SUBJECT_PRESETS.general;

  function renderSvg() {
    switch (subject) {
      case "japanese":
        return (
          <svg
            viewBox="0 0 12 8"
            shapeRendering="crispEdges"
            className={cn(
              "pixel-art shrink-0 rounded-[2px] border border-slate-300/80 dark:border-slate-600/80 shadow-[0_1px_0_rgba(0,0,0,0.08)]",
              SIZE_CLASSES[size],
              className
            )}
            aria-label={preset.countryName}
            role="img"
          >
            <rect width="12" height="8" fill="#FFFFFF" />
            <rect x="5" y="2" width="2" height="4" fill="#DC2626" />
            <rect x="4" y="3" width="4" height="2" fill="#DC2626" />
          </svg>
        );
      case "english":
        return (
          <svg
            viewBox="0 0 12 8"
            shapeRendering="crispEdges"
            className={cn(
              "pixel-art shrink-0 rounded-[2px] border border-slate-300/80 dark:border-slate-600/80 shadow-[0_1px_0_rgba(0,0,0,0.08)]",
              SIZE_CLASSES[size],
              className
            )}
            aria-label={preset.countryName}
            role="img"
          >
            <rect width="12" height="8" fill="#1D4ED8" />
            {/* White diagonals */}
            <rect x="0" y="0" width="2" height="1" fill="#FFFFFF" />
            <rect x="2" y="1" width="2" height="1" fill="#FFFFFF" />
            <rect x="10" y="0" width="2" height="1" fill="#FFFFFF" />
            <rect x="8" y="1" width="2" height="1" fill="#FFFFFF" />
            <rect x="0" y="7" width="2" height="1" fill="#FFFFFF" />
            <rect x="2" y="6" width="2" height="1" fill="#FFFFFF" />
            <rect x="10" y="7" width="2" height="1" fill="#FFFFFF" />
            <rect x="8" y="6" width="2" height="1" fill="#FFFFFF" />
            {/* White cross */}
            <rect x="4" y="0" width="4" height="8" fill="#FFFFFF" />
            <rect x="0" y="2" width="12" height="4" fill="#FFFFFF" />
            {/* Red cross */}
            <rect x="5" y="0" width="2" height="8" fill="#DC2626" />
            <rect x="0" y="3" width="12" height="2" fill="#DC2626" />
          </svg>
        );
      case "chinese":
        return (
          <svg
            viewBox="0 0 12 8"
            shapeRendering="crispEdges"
            className={cn(
              "pixel-art shrink-0 rounded-[2px] border border-slate-300/80 dark:border-slate-600/80 shadow-[0_1px_0_rgba(0,0,0,0.08)]",
              SIZE_CLASSES[size],
              className
            )}
            aria-label={preset.countryName}
            role="img"
          >
            <rect width="12" height="8" fill="#DC2626" />
            {/* Main gold star */}
            <rect x="2" y="2" width="2" height="2" fill="#FACC15" />
            {/* Arc of 4 small pixel stars */}
            <rect x="5" y="1" width="1" height="1" fill="#FACC15" />
            <rect x="6" y="2" width="1" height="1" fill="#FACC15" />
            <rect x="6" y="4" width="1" height="1" fill="#FACC15" />
            <rect x="5" y="5" width="1" height="1" fill="#FACC15" />
          </svg>
        );
      case "korean":
        return (
          <svg
            viewBox="0 0 12 8"
            shapeRendering="crispEdges"
            className={cn(
              "pixel-art shrink-0 rounded-[2px] border border-slate-300/80 dark:border-slate-600/80 shadow-[0_1px_0_rgba(0,0,0,0.08)]",
              SIZE_CLASSES[size],
              className
            )}
            aria-label={preset.countryName}
            role="img"
          >
            <rect width="12" height="8" fill="#FFFFFF" />
            {/* Corner trigrams */}
            <rect x="1" y="1" width="2" height="1" fill="#1E293B" />
            <rect x="9" y="1" width="2" height="1" fill="#1E293B" />
            <rect x="1" y="6" width="2" height="1" fill="#1E293B" />
            <rect x="9" y="6" width="2" height="1" fill="#1E293B" />
            {/* Taegeuk */}
            <rect x="4" y="2" width="4" height="2" fill="#DC2626" />
            <rect x="4" y="4" width="4" height="2" fill="#2563EB" />
          </svg>
        );
      default:
        return (
          <svg
            viewBox="0 0 12 8"
            shapeRendering="crispEdges"
            className={cn(
              "pixel-art shrink-0 rounded-[2px] border border-slate-300/80 dark:border-slate-600/80 shadow-[0_1px_0_rgba(0,0,0,0.08)]",
              SIZE_CLASSES[size],
              className
            )}
            aria-label={preset.countryName}
            role="img"
          >
            <rect width="12" height="8" fill="#0F766E" />
            <rect x="2" y="1" width="3" height="6" fill="#F8FAFC" />
            <rect x="7" y="1" width="3" height="6" fill="#E2E8F0" />
            <rect x="5" y="1" width="2" height="6" fill="#14B8A6" />
            <rect x="3" y="3" width="1" height="1" fill="#0F766E" />
            <rect x="8" y="3" width="1" height="1" fill="#0F766E" />
          </svg>
        );
    }
  }

  if (!showLabel) {
    return renderSvg();
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      {renderSvg()}
      <span>{preset.shortLabel}</span>
    </span>
  );
}
