"use client";

import { useEffect, useRef } from "react";
import type { ParticleEffectId } from "@/lib/constants/atmosphere";

interface ParticleCanvasProps {
  effect: ParticleEffectId;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  alpha: number;
  color: string;
}

function getPalette(effect: ParticleEffectId): string[] {
  switch (effect) {
    case "sakura":
      return ["#FBCFE8", "#F9A8D4", "#F472B6", "#FDF2F8"];
    case "rain":
      return ["rgba(148, 197, 255, 0.55)", "rgba(186, 230, 253, 0.45)"];
    case "maple":
      return ["#EA580C", "#DC2626", "#F59E0B", "#D97706"];
    case "snow":
      return ["#FFFFFF", "#E0F2FE", "#F1F5F9"];
    case "tet_blossom":
      return ["#FACC15", "#FDE047", "#F43F5E", "#FB7185"];
    case "lanterns":
      return ["#F97316", "#F59E0B", "#EF4444", "#FACC15"];
    case "halloween":
      return ["#C084FC", "#F97316", "#FDE047", "#818CF8"];
    default:
      return [];
  }
}

export function ParticleCanvas({ effect }: ParticleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (effect === "none") return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    function resize() {
      if (!canvas) return;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    }

    resize();
    window.addEventListener("resize", resize);

    const palette = getPalette(effect);
    const count =
      effect === "rain"
        ? 38
        : effect === "lanterns"
          ? 14
          : effect === "halloween"
            ? 20
            : 26;

    const particles: Particle[] = Array.from({ length: count }, () => {
      const rising = effect === "lanterns";
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx:
          effect === "rain"
            ? -0.8
            : rising
              ? (Math.random() - 0.5) * 0.25
              : (Math.random() - 0.5) * 0.65,
        vy:
          effect === "rain"
            ? 5.5 + Math.random() * 3.5
            : rising
              ? -(0.35 + Math.random() * 0.45)
              : 0.55 + Math.random() * 0.85,
        size:
          effect === "lanterns"
            ? 8 + Math.floor(Math.random() * 5)
            : effect === "rain"
              ? 2
              : 4 + Math.floor(Math.random() * 4),
        phase: Math.random() * Math.PI * 2,
        alpha: 0.45 + Math.random() * 0.4,
        color: palette[Math.floor(Math.random() * palette.length)] ?? "#FFFFFF",
      };
    });

    function drawPixelParticle(p: Particle, time: number) {
      if (!ctx) return;
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      const px = Math.round(p.x);
      const py = Math.round(p.y);
      const s = p.size;

      if (effect === "rain") {
        ctx.fillRect(px, py, 2, 12);
      } else if (effect === "snow") {
        ctx.fillRect(px, py, s, s);
      } else if (effect === "lanterns") {
        // Cozy pixel sky lantern floating upward
        ctx.fillStyle = p.color;
        ctx.fillRect(px, py, s, Math.round(s * 1.25));
        ctx.fillStyle = "#FEF08A";
        ctx.fillRect(px + 2, py + Math.round(s * 0.6), Math.max(2, s - 4), 3);
      } else if (effect === "halloween") {
        // Twinkling stars & tiny pixel bats
        if (p.size >= 6) {
          ctx.fillStyle = "#4C1D95";
          const wingY = Math.sin(time * 0.008 + p.phase) > 0 ? -1 : 1;
          ctx.fillRect(px, py, 3, 2);
          ctx.fillRect(px - 3, py + wingY, 3, 2);
          ctx.fillRect(px + 3, py + wingY, 3, 2);
        } else {
          ctx.fillStyle = p.color;
          ctx.fillRect(px, py, 3, 3);
        }
      } else if (effect === "maple" || effect === "sakura" || effect === "tet_blossom") {
        // Crisp 2-block pixel petal / leaf
        ctx.fillRect(px, py, s, Math.max(2, Math.round(s * 0.65)));
        ctx.fillRect(px + 2, py + 2, Math.max(2, s - 2), Math.max(2, Math.round(s * 0.5)));
      }
    }

    function step(time: number) {
      if (!document.hidden && ctx) {
        ctx.clearRect(0, 0, width, height);
        const rising = effect === "lanterns";

        for (const p of particles) {
          const sway =
            effect === "rain"
              ? 0
              : Math.sin(time * 0.0012 + p.phase) * 0.45;
          p.x += p.vx + sway;
          p.y += p.vy;

          if (rising) {
            if (p.y < -24) {
              p.y = height + 20;
              p.x = Math.random() * width;
            }
          } else if (p.y > height + 20) {
            p.y = -20;
            p.x = Math.random() * width;
          }

          if (p.x < -24) p.x = width + 20;
          if (p.x > width + 24) p.x = -20;

          drawPixelParticle(p, time);
        }
        ctx.globalAlpha = 1;
      }
      rafId = window.requestAnimationFrame(step);
    }

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [effect]);

  if (effect === "none") return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] pixel-art"
    />
  );
}
