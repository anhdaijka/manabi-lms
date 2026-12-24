"use client";

import { cn } from "@/lib/utils";

interface PixelLogoProps {
  size?: number;
  className?: string;
}

/**
 * Crisp 16x16 pixel-art brand mark for ManabiLMS:
 * An emerald study book cradling a glowing golden learning sprout.
 */
export function PixelLogo({ size = 36, className }: PixelLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={cn("pixel-art shrink-0 rounded-xl shadow-xs", className)}
      role="img"
      aria-label="Logo ManabiLMS"
    >
      {/* Rounded deep-emerald pixel tile backdrop */}
      <rect x="0" y="0" width="16" height="16" rx="3" fill="#064E3B" />
      <rect x="1" y="1" width="14" height="14" rx="2" fill="#059669" />
      <rect x="1" y="1" width="14" height="2" fill="#10B981" />

      {/* Golden pixel sprout rising from open book */}
      <rect x="7" y="4" width="2" height="4" fill="#FDE047" />
      <rect x="5" y="3" width="2" height="2" fill="#BEF264" />
      <rect x="9" y="2" width="2" height="2" fill="#FACC15" />
      <rect x="10" y="3" width="1" height="1" fill="#FEF08A" />
      <rect x="4" y="4" width="1" height="1" fill="#86EFAC" />

      {/* Open cream pages */}
      <rect x="2" y="8" width="5" height="4" fill="#FFFBEB" />
      <rect x="9" y="8" width="5" height="4" fill="#FEF3C7" />
      <rect x="7" y="9" width="2" height="4" fill="#D97706" />

      {/* Tiny ink lines on pages */}
      <rect x="3" y="9" width="3" height="1" fill="#94A3B8" />
      <rect x="3" y="11" width="2" height="1" fill="#CBD5E1" />
      <rect x="10" y="9" width="3" height="1" fill="#94A3B8" />
      <rect x="10" y="11" width="2" height="1" fill="#CBD5E1" />

      {/* Crisp dark book spine & cover base */}
      <rect x="2" y="12" width="12" height="2" fill="#0F172A" />
      <rect x="3" y="12" width="4" height="1" fill="#F59E0B" />
      <rect x="9" y="12" width="4" height="1" fill="#F59E0B" />
    </svg>
  );
}
