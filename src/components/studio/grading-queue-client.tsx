"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import { gradeSubmissionAction } from "@/lib/actions/grading";
import { buildTeacherFeedbackAudioPath } from "@/lib/storage/paths";
import { EmbedPlayer } from "@/components/shared/embed-player";
import { AudioRecorder } from "@/components/shared/audio-recorder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface GradingQueueItem {
  id: string;
  classroom_id: string;
  classroom_name: string;
  assignment_id: string;
  assignment_title: string;
  instructions: string | null;
  rubric_text: string | null;
  max_score: number;
  student_name: string;
  attempt_number: number;
  status: "submitted" | "graded" | "redo_requested";
  score: number | null;
  teacher_feedback_text: string | null;
  teacher_feedback_audio_path: string | null;
  submitted_at: string | null;
  due_at: string | null;
  is_late: boolean;
  manual_payload: {
    text?: string;
    video_url?: string;
    video_embed_url?: string;
  };
  signed_audio_url: string | null;
  signed_image_urls: string[];
}

const CANNED_FEEDBACK = [
  "Phát âm rõ ràng, tự nhiên!",
  "Chú ý trường âm và âm ngắt nhé.",
  "Viết chữ Hán rất cẩn thận!",
  "Cần nói trôi chảy hơn, thử ghi âm lại nhé.",
];

export function GradingQueueClient({
  initialItems,
  initialClassroomFilter = "all",
  initialAssignmentFilter = "all",
}: {
  initialItems: GradingQueueItem[];
  initialClassroomFilter?: string;
  initialAssignmentFilter?: string;
}) {
  const [items, setItems] = useState<GradingQueueItem[]>(initialItems);
  const [queueTab, setQueueTab] = useState<"pending" | "reviewed">("pending");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filterClassroom, setFilterClassroom] = useState(
    initialClassroomFilter
  );
  const [filterAssignment, setFilterAssignment] = useState(
    initialAssignmentFilter
  );
  const [showInstructions, setShowInstructions] = useState(false);

  // Image viewer state
  const [imgRotate, setImgRotate] = useState<Record<number, number>>({});
  const [imgZoom, setImgZoom] = useState<number | null>(null);

  // Grading form state
  const [score, setScore] = useState("");
  const [status, setStatus] = useState<"graded" | "redo_requested">("graded");
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackAudioPath, setFeedbackAudioPath] = useState<string | null>(
    null
  );
  const [isSaving, setIsSaving] = useState(false);
  const [audioRate, setAudioRate] = useState(1);

  const classrooms = useMemo(() => {
    const map = new Map<string, string>();
    items.forEach((i) => map.set(i.classroom_id, i.classroom_name));
    return [...map.entries()];
  }, [items]);

  const assignments = useMemo(() => {
    const map = new Map<string, string>();
    items
      .filter((i) => filterClassroom === "all" || i.classroom_id === filterClassroom)
      .forEach((i) => map.set(i.assignment_id, i.assignment_title));
    return [...map.entries()];
  }, [items, filterClassroom]);

  const pendingCount = useMemo(
    () => items.filter((i) => i.status === "submitted").length,
    [items]
  );
  const reviewedCount = items.length - pendingCount;

  const filtered = useMemo(
    () =>
      items.filter(
        (i) =>
          (queueTab === "pending"
            ? i.status === "submitted"
            : i.status !== "submitted") &&
          (filterClassroom === "all" || i.classroom_id === filterClassroom) &&
          (filterAssignment === "all" || i.assignment_id === filterAssignment)
      ),
    [items, queueTab, filterClassroom, filterAssignment]
  );

  const current =
    filtered.find((i) => i.id === selectedId) ?? filtered[0] ?? null;

  const loadItemIntoForm = useCallback((item: GradingQueueItem | null) => {
    setScore(item?.score !== null && item?.score !== undefined ? String(item.score) : "");
    setStatus(item?.status === "redo_requested" ? "redo_requested" : "graded");
    setFeedbackText(item?.teacher_feedback_text ?? "");
    setFeedbackAudioPath(item?.teacher_feedback_audio_path ?? null);
    setImgRotate({});
    setImgZoom(null);
    setShowInstructions(false);
  }, []);

  const resetForm = useCallback(() => {
    setScore("");
    setStatus("graded");
    setFeedbackText("");
    setFeedbackAudioPath(null);
    setImgRotate({});
    setImgZoom(null);
    setShowInstructions(false);
  }, []);

  const handleSaveAndNext = useCallback(async () => {
    if (!current || isSaving) return;
    const trimmed = score.trim();
    const numericScore = trimmed === "" ? null : Number.parseFloat(trimmed);

    if (status === "graded") {
      if (
        numericScore === null ||
        Number.isNaN(numericScore) ||
        numericScore < 0 ||
        numericScore > current.max_score
      ) {
        toast.error(`Vui lòng nhập điểm từ 0 đến ${current.max_score}.`);
        return;
      }
    } else if (
      numericScore !== null &&
      (Number.isNaN(numericScore) ||
        numericScore < 0 ||
        numericScore > current.max_score)
    ) {
      toast.error(`Điểm phải nằm trong khoảng 0 đến ${current.max_score}.`);
      return;
    }

    setIsSaving(true);
    try {
      const res = await gradeSubmissionAction({
        submission_id: current.id,
        score: numericScore,
        status,
        teacher_feedback_text: feedbackText,
        teacher_feedback_audio_path: feedbackAudioPath,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success(
        status === "graded"
          ? `Đã chấm ${numericScore}/${current.max_score} cho ${current.student_name}!`
          : `Đã yêu cầu ${current.student_name} làm lại bài.`
      );
      setItems((prev) =>
        prev.map((item) =>
          item.id === current.id
            ? {
                ...item,
                status,
                score: numericScore,
                teacher_feedback_text: feedbackText.trim() || null,
                teacher_feedback_audio_path: feedbackAudioPath,
              }
            : item
        )
      );
      setSelectedId(null);
      resetForm();
    } finally {
      setIsSaving(false);
    }
  }, [current, isSaving, score, status, feedbackText, feedbackAudioPath, resetForm]);

  // Ctrl+Enter / Cmd+Enter shortcut
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        void handleSaveAndNext();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSaveAndNext]);

  return (
    <div className="space-y-5">
      {/* Header & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Hàng đợi chấm bài
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Còn <strong>{filtered.length}</strong> bài chờ chấm (sắp xếp FIFO —
            nộp sớm nhất trước).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Lọc theo lớp"
            value={filterClassroom}
            onChange={(e) => {
              setFilterClassroom(e.target.value);
              setFilterAssignment("all");
              setSelectedId(null);
              resetForm();
            }}
            className="min-h-10 rounded-lg border border-border bg-card px-3 text-sm"
          >
            <option value="all">Tất cả lớp</option>
            {classrooms.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo bài tập"
            value={filterAssignment}
            onChange={(e) => {
              setFilterAssignment(e.target.value);
              setSelectedId(null);
              resetForm();
            }}
            className="min-h-10 rounded-lg border border-border bg-card px-3 text-sm"
          >
            <option value="all">Tất cả bài tập</option>
            {assignments.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabs + Quick Submission Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setQueueTab("pending");
              setSelectedId(null);
              resetForm();
            }}
            className={cn(
              "min-h-10 rounded-lg px-3.5 text-sm font-medium transition-colors",
              queueTab === "pending"
                ? "bg-indigo-600 text-white"
                : "border border-border bg-card text-muted-foreground hover:bg-muted/70"
            )}
          >
            Chờ chấm ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setQueueTab("reviewed");
              setSelectedId(null);
              resetForm();
            }}
            className={cn(
              "min-h-10 rounded-lg px-3.5 text-sm font-medium transition-colors",
              queueTab === "reviewed"
                ? "bg-slate-900 text-white"
                : "border border-border bg-card text-muted-foreground hover:bg-muted/70"
            )}
          >
            Đã chấm / Làm lại ({reviewedCount})
          </button>
        </div>

        {filtered.length > 1 && (
          <select
            aria-label="Chọn bài nộp để chấm"
            value={current?.id ?? ""}
            onChange={(e) => {
              const chosen =
                filtered.find((item) => item.id === e.target.value) ?? null;
              setSelectedId(chosen?.id ?? null);
              loadItemIntoForm(chosen);
            }}
            className="min-h-10 rounded-lg border border-border bg-card px-3 text-sm max-w-xs"
          >
            {filtered.map((item, idx) => (
              <option key={item.id} value={item.id}>
                #{idx + 1} {item.student_name} — {item.assignment_title}
              </option>
            ))}
          </select>
        )}
      </div>

      {!current ? (
        <Card className="border-dashed border-border bg-card">
          <CardContent className="py-16 text-center space-y-2">
            <CheckCircle2 className="h-10 w-10 mx-auto text-emerald-500" />
            <p className="text-lg font-semibold text-foreground">
              Tuyệt vời! Bạn đã chấm hết bài trong hàng đợi 🎉
            </p>
            <p className="text-sm text-muted-foreground">
              Các bài Nói/Viết mới học sinh nộp sẽ tự động xuất hiện tại đây.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT 60% — Student Submission */}
          <div className="lg:col-span-7 space-y-4">
            <Card className="bg-card border-border shadow-xs">
              <CardHeader className="pb-3 border-b border-border/70">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg text-foreground">
                      {current.student_name}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {current.classroom_name} • {current.assignment_title} •
                      Lần nộp #{current.attempt_number}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {current.is_late && (
                      <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20">
                        Trễ hạn
                      </Badge>
                    )}
                    {current.submitted_at && (
                      <Badge variant="outline" className="text-muted-foreground">
                        {new Date(current.submitted_at).toLocaleString("vi-VN")}
                      </Badge>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-4 sm:p-5 space-y-4">
                {(current.instructions || current.rubric_text) && (
                  <div className="rounded-lg border border-border bg-muted/50 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowInstructions((v) => !v)}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-foreground/90"
                    >
                      <span>Xem đề bài &amp; Tiêu chí chấm điểm</span>
                      {showInstructions ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                    {showInstructions && (
                      <div className="px-3 pb-3 text-xs text-muted-foreground space-y-2 border-t border-border pt-2">
                        {current.instructions && (
                          <p className="whitespace-pre-wrap">
                            {current.instructions}
                          </p>
                        )}
                        {current.rubric_text && (
                          <p className="whitespace-pre-wrap text-amber-800 dark:text-amber-300 bg-amber-500/10 rounded p-2">
                            <strong>Rubric:</strong> {current.rubric_text}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {current.manual_payload.video_embed_url && (
                  <EmbedPlayer
                    embedUrl={current.manual_payload.video_embed_url}
                    rawUrl={
                      current.manual_payload.video_url ??
                      current.manual_payload.video_embed_url
                    }
                    provider="youtube"
                  />
                )}

                {current.signed_audio_url && (
                  <div className="rounded-lg border border-border bg-muted/50 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-foreground/90">
                        Bản ghi âm của học sinh
                      </span>
                      <div className="flex gap-1">
                        {[1, 1.25, 1.5].map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setAudioRate(r)}
                            className={cn(
                              "px-2 py-0.5 rounded text-[11px] font-medium",
                              audioRate === r
                                ? "bg-indigo-600 text-white"
                                : "bg-card border border-border text-muted-foreground"
                            )}
                          >
                            {r}x
                          </button>
                        ))}
                      </div>
                    </div>
                    <audio
                      controls
                      src={current.signed_audio_url}
                      ref={(el) => {
                        if (el) el.playbackRate = audioRate;
                      }}
                      className="w-full h-10"
                    />
                  </div>
                )}

                {current.signed_image_urls.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-muted-foreground">
                      Ảnh bài làm ({current.signed_image_urls.length} ảnh — bấm
                      để phóng to hoặc xoay 90°):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {current.signed_image_urls.map((url, idx) => {
                        const deg = imgRotate[idx] ?? 0;
                        const zoomed = imgZoom === idx;
                        return (
                          <div
                            key={url}
                            className={cn(
                              "rounded-lg border border-border bg-slate-900/5 overflow-hidden",
                              zoomed && "sm:col-span-2"
                            )}
                          >
                            <div className="flex items-center justify-end gap-1 bg-card border-b border-border px-2 py-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setImgRotate((prev) => ({
                                    ...prev,
                                    [idx]: ((prev[idx] ?? 0) + 90) % 360,
                                  }))
                                }
                                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted"
                              >
                                <RotateCw className="h-3.5 w-3.5" />
                                Xoay 90°
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setImgZoom(zoomed ? null : idx)
                                }
                                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted"
                              >
                                {zoomed ? (
                                  <>
                                    <ZoomOut className="h-3.5 w-3.5" />
                                    Thu nhỏ
                                  </>
                                ) : (
                                  <>
                                    <ZoomIn className="h-3.5 w-3.5" />
                                    Phóng to
                                  </>
                                )}
                              </button>
                            </div>
                            <div className="p-2 flex items-center justify-center overflow-hidden min-h-[200px]">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={url}
                                alt={`Ảnh bài làm ${idx + 1}`}
                                style={{ transform: `rotate(${deg}deg)` }}
                                className={cn(
                                  "object-contain transition-transform duration-200 rounded",
                                  zoomed ? "max-h-[520px]" : "max-h-[260px]"
                                )}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {current.manual_payload.text && (
                  <div className="rounded-lg border border-border bg-muted/50 p-4 text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                    {current.manual_payload.text}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* RIGHT 40% — Grading Panel */}
          <div className="lg:col-span-5">
            <Card className="bg-card border-indigo-500/30 shadow-xs sticky top-20">
              <CardHeader className="pb-3 border-b border-border/70">
                <CardTitle className="text-base text-foreground">
                  Bảng chấm điểm
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="grade-score">
                      Điểm số (tối đa {current.max_score})
                    </Label>
                    <Input
                      id="grade-score"
                      type="number"
                      step="0.5"
                      min="0"
                      max={current.max_score}
                      value={score}
                      onChange={(e) => setScore(e.target.value)}
                      placeholder="VD: 8.5"
                      className="min-h-11 text-lg font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Kết quả</Label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setStatus("graded")}
                        className={cn(
                          "min-h-11 rounded-lg border text-xs font-semibold",
                          status === "graded"
                            ? "border-emerald-600 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                            : "border-border text-muted-foreground hover:bg-muted/70"
                        )}
                      >
                        Đạt
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatus("redo_requested")}
                        className={cn(
                          "min-h-11 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1",
                          status === "redo_requested"
                            ? "border-amber-500 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                            : "border-border text-muted-foreground hover:bg-muted/70"
                        )}
                      >
                        <RotateCcw className="h-3 w-3" />
                        Làm lại
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="grade-feedback">Nhận xét văn bản</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {CANNED_FEEDBACK.map((text) => (
                      <button
                        key={text}
                        type="button"
                        onClick={() =>
                          setFeedbackText((prev) =>
                            prev ? `${prev} ${text}` : text
                          )
                        }
                        className="rounded-md border border-border bg-muted/50 px-2 py-1 text-[11px] text-muted-foreground hover:bg-indigo-500/15 hover:border-indigo-200 hover:text-indigo-700"
                      >
                        + {text}
                      </button>
                    ))}
                  </div>
                  <Textarea
                    id="grade-feedback"
                    rows={4}
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    placeholder="Ghi nhận xét chi tiết cho học sinh..."
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Ghi âm sửa phát âm (tối đa 90 giây)</Label>
                  <AudioRecorder
                    key={current.id}
                    bucket="teacher-feedback-audio"
                    maxSeconds={90}
                    buildPath={(f) =>
                      buildTeacherFeedbackAudioPath(
                        current.classroom_id,
                        current.id,
                        f
                      )
                    }
                    onReset={() => setFeedbackAudioPath(null)}
                    onUploaded={({ path }) => setFeedbackAudioPath(path)}
                  />
                </div>

                <Button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleSaveAndNext()}
                  className="w-full min-h-12 bg-indigo-600 text-white hover:bg-indigo-700 font-semibold"
                >
                  {isSaving && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Lưu &amp; Bài kế tiếp (Ctrl+Enter)
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
