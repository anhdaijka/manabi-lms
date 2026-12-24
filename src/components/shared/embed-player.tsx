"use client";

import { useRef } from "react";
import { ExternalLink, Maximize2 } from "lucide-react";
import { getEmbedProviderLabel } from "@/lib/parsers/embed-url";
import { cn } from "@/lib/utils";

interface EmbedPlayerProps {
  embedUrl: string;
  rawUrl: string;
  provider: string;
  title?: string;
  aspectRatio?: "16:9" | "4:3";
  className?: string;
}

export function EmbedPlayer({
  embedUrl,
  rawUrl,
  provider,
  title,
  aspectRatio = "16:9",
  className,
}: EmbedPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  function handleFullscreen() {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (el.requestFullscreen) {
      void el.requestFullscreen();
    }
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-card shadow-xs",
        className
      )}
    >
      <div
        ref={containerRef}
        className={cn(
          "relative w-full bg-slate-900",
          aspectRatio === "4:3" ? "aspect-[4/3]" : "aspect-video"
        )}
      >
        <iframe
          src={embedUrl}
          title={title || `Nội dung ${getEmbedProviderLabel(provider)}`}
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
        <span className="font-medium text-foreground/90">
          {getEmbedProviderLabel(provider)}
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleFullscreen}
            className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground transition-colors min-h-8"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Toàn màn hình
          </button>
          <a
            href={rawUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 hover:underline min-h-8"
          >
            Mở trong tab mới
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
