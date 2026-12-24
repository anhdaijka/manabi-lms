"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, PenTool, RotateCcw, Trash2 } from "lucide-react";
import { useStudyAtmosphere } from "@/components/atmosphere/study-atmosphere-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  points: Point[];
  width: number;
  color: string;
}

const SAMPLE_CHARS: Record<"kanji" | "hanzi" | "hangul", string[]> = {
  kanji: ["学", "語", "日", "本", "勉", "強", "会", "食"],
  hanzi: ["你", "好", "学", "习", "中", "文", "谢", "爱"],
  hangul: ["한", "글", "안", "녕", "학", "교", "사", "랑"],
};

const BRUSH_COLORS = [
  { id: "ink", label: "Mực đen", hex: "#0f172a" },
  { id: "emerald", label: "Mực ngọc", hex: "#047857" },
  { id: "vermilion", label: "Mực son", hex: "#be123c" },
];

export function HandwritingScratchpad() {
  const {
    scratchpadOpen,
    setScratchpadOpen,
    scratchpadGuide,
    setScratchpadGuide,
    scratchpadGhostChar,
  } = useStudyAtmosphere();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const isDrawingRef = useRef(false);

  const [brushWidth, setBrushWidth] = useState<number>(6);
  const [brushColor, setBrushColor] = useState<string>("#0f172a");
  const [ghostChar, setGhostChar] = useState<string>(scratchpadGhostChar);
  const [prevExternalGhost, setPrevExternalGhost] = useState<string>(
    scratchpadGhostChar
  );
  if (scratchpadGhostChar !== prevExternalGhost) {
    setPrevExternalGhost(scratchpadGhostChar);
    if (scratchpadGhostChar) {
      setGhostChar(scratchpadGhostChar.slice(0, 2));
    }
  }

  const redraw = useCallback(
    (strokeList: Stroke[], currentStroke: Stroke | null = null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const size = canvas.width;
      ctx.clearRect(0, 0, size, size);

      // Paper fill
      ctx.fillStyle = "#fffdf8";
      ctx.fillRect(0, 0, size, size);

      // Calligraphic guide lines
      ctx.save();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 6]);

      // Outer margin box
      const pad = 16;
      ctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);

      // Center cross
      ctx.beginPath();
      ctx.moveTo(size / 2, pad);
      ctx.lineTo(size / 2, size - pad);
      ctx.moveTo(pad, size / 2);
      ctx.lineTo(size - pad, size / 2);
      ctx.stroke();

      if (scratchpadGuide === "hanzi") {
        // Tianzige diagonals
        ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
        ctx.beginPath();
        ctx.moveTo(pad, pad);
        ctx.lineTo(size - pad, size - pad);
        ctx.moveTo(size - pad, pad);
        ctx.lineTo(pad, size - pad);
        ctx.stroke();
      } else if (scratchpadGuide === "kanji") {
        // Inner Genkouyoushi balance frame
        const inner = size * 0.22;
        ctx.strokeStyle = "rgba(16, 185, 129, 0.22)";
        ctx.strokeRect(inner, inner, size - inner * 2, size - inner * 2);
      } else if (scratchpadGuide === "hangul") {
        // Hangul syllabic thirds
        ctx.strokeStyle = "rgba(99, 102, 241, 0.25)";
        ctx.beginPath();
        ctx.moveTo(pad, size * 0.64);
        ctx.lineTo(size - pad, size * 0.64);
        ctx.stroke();
      }
      ctx.restore();

      // Ghost tracing character
      const trace = ghostChar.trim();
      if (trace) {
        ctx.save();
        ctx.fillStyle = "rgba(100, 116, 139, 0.16)";
        ctx.font = `500 ${trace.length > 1 ? size * 0.42 : size * 0.68}px "Noto Sans JP", "Inter", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(trace, size / 2, size / 2 + 6);
        ctx.restore();
      }

      // Draw all committed strokes + active stroke
      const all = currentStroke ? [...strokeList, currentStroke] : strokeList;
      for (const stroke of all) {
        if (stroke.points.length === 0) continue;
        ctx.save();
        ctx.strokeStyle = stroke.color;
        ctx.fillStyle = stroke.color;
        ctx.lineWidth = stroke.width;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        if (stroke.points.length === 1) {
          ctx.beginPath();
          ctx.arc(
            stroke.points[0].x,
            stroke.points[0].y,
            stroke.width / 2,
            0,
            Math.PI * 2
          );
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
          for (let i = 1; i < stroke.points.length; i += 1) {
            ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    },
    [ghostChar, scratchpadGuide]
  );

  useEffect(() => {
    if (!scratchpadOpen) return;
    const raf = window.requestAnimationFrame(() => {
      redraw(strokes, activeStrokeRef.current);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [scratchpadOpen, strokes, redraw]);

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>): Point {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getPoint(e);
    activeStrokeRef.current = {
      points: [pt],
      width: brushWidth,
      color: brushColor,
    };
    redraw(strokes, activeStrokeRef.current);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const pt = getPoint(e);
    activeStrokeRef.current.points.push(pt);
    redraw(strokes, activeStrokeRef.current);
  }

  function finishStroke() {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const committed = activeStrokeRef.current;
    activeStrokeRef.current = null;
    isDrawingRef.current = false;
    setStrokes((prev) => [...prev, committed]);
  }

  function handleUndo() {
    setStrokes((prev) => prev.slice(0, -1));
  }

  function handleClear() {
    setStrokes([]);
  }

  return (
    <Sheet open={scratchpadOpen} onOpenChange={setScratchpadOpen}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md bg-card text-card-foreground border-border flex flex-col p-5 overflow-y-auto"
      >
        <SheetHeader className="text-left pb-3 border-b border-border">
          <SheetTitle className="flex items-center gap-2 text-base">
            <PenTool className="h-4 w-4 text-primary" />
            Bảng nháp luyện viết chữ
          </SheetTitle>
          <SheetDescription className="text-xs">
            Tập viết Kanji, Hán tự hoặc Hangul bằng chuột, cảm ứng hay bút vẽ (phím
            tắt Alt + D).
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 space-y-4 flex-1">
          {/* Guide Type Selector */}
          <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-muted p-1">
            {(
              [
                { id: "kanji", label: "Ô Kanji" },
                { id: "hanzi", label: "Điền tự Hán" },
                { id: "hangul", label: "Ô Hangul" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setScratchpadGuide(item.id)}
                className={cn(
                  "rounded-md py-1.5 text-xs font-medium transition-colors",
                  scratchpadGuide === item.id
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Ghost tracing char input + samples */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Input
                value={ghostChar}
                onChange={(e) => setGhostChar(e.target.value.slice(0, 2))}
                placeholder="Nhập chữ mẫu mờ để đồ theo..."
                className="h-9 text-sm bg-background"
              />
              {ghostChar && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setGhostChar("")}
                  className="h-9 px-2.5 text-xs"
                >
                  Ẩn mẫu
                </Button>
              )}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-muted-foreground">Mẫu nhanh:</span>
              {SAMPLE_CHARS[scratchpadGuide].map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setGhostChar(ch)}
                  className={cn(
                    "h-7 w-7 rounded-md border text-sm font-medium transition-colors",
                    ghostChar === ch
                      ? "border-primary bg-accent text-accent-foreground"
                      : "border-border bg-background text-foreground hover:bg-muted"
                  )}
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Drawing Canvas */}
          <div className="relative mx-auto w-full max-w-[340px] aspect-square rounded-2xl border-2 border-border overflow-hidden shadow-xs bg-[#fffdf8]">
            <canvas
              ref={canvasRef}
              width={360}
              height={360}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishStroke}
              onPointerCancel={finishStroke}
              className="h-full w-full touch-none cursor-crosshair"
            />
            <span className="pointer-events-none absolute bottom-2 right-2.5 text-[11px] font-mono tabular-nums text-slate-400">
              {strokes.length} nét
            </span>
          </div>

          {/* Brush Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3">
            <div className="flex items-center gap-1.5">
              {BRUSH_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  onClick={() => setBrushColor(c.hex)}
                  className={cn(
                    "h-6 w-6 rounded-full border-2 transition-transform",
                    brushColor === c.hex
                      ? "scale-110 border-primary ring-2 ring-primary/30"
                      : "border-white/80"
                  )}
                  style={{ backgroundColor: c.hex }}
                  aria-label={c.label}
                />
              ))}
            </div>

            <div className="flex items-center gap-1">
              {[
                { label: "Mảnh", size: 3 },
                { label: "Vừa", size: 6 },
                { label: "Đậm", size: 10 },
              ].map((w) => (
                <button
                  key={w.size}
                  type="button"
                  onClick={() => setBrushWidth(w.size)}
                  className={cn(
                    "rounded-md px-2 py-1 text-xs font-medium transition-colors",
                    brushWidth === w.size
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={strokes.length === 0}
              onClick={handleUndo}
              className="min-h-10"
            >
              <RotateCcw className="mr-1.5 h-4 w-4" />
              Hoàn tác nét
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={strokes.length === 0}
              onClick={handleClear}
              className="min-h-10 text-rose-600 hover:text-rose-700"
            >
              <Trash2 className="mr-1.5 h-4 w-4" />
              Xóa bảng
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
            <Eraser className="h-3.5 w-3.5 shrink-0" />
            Mẹo: Bấm nút viết tay cạnh từ vựng trong bài học để đưa chữ mẫu thẳng vào bảng này.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
