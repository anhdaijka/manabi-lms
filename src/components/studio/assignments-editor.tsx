"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Loader2,
  Mic,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  createAssignmentAction,
  deleteAssignmentAction,
  updateAssignmentAction,
} from "@/lib/actions/assignments";
import type {
  AssignmentConfig,
  ManualSubmissionType,
} from "@/lib/schemas/contracts";
import {
  QuizBuilder,
  type StudioQuestion,
  type StudioQuestionGroup,
} from "@/components/studio/quiz-builder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface StudioAssignmentItem {
  id: string;
  title: string;
  instructions: string | null;
  type: "quiz" | "manual_task" | "mock_exam";
  quiz_mode: "practice" | "homework" | "exam";
  max_score: number;
  config: AssignmentConfig;
  sort_order: number;
  question_groups: StudioQuestionGroup[];
  questions: StudioQuestion[];
}

const SUBMISSION_TYPE_OPTIONS: Array<{
  value: ManualSubmissionType;
  label: string;
}> = [
  { value: "text", label: "Văn bản trực tiếp (Text)" },
  { value: "video_url", label: "Link Video (YouTube/Drive/Loom)" },
  { value: "audio_record", label: "Ghi âm trực tiếp (<= 3 phút)" },
  { value: "image_upload", label: "Chụp / Tải ảnh vở (<= 5 ảnh WebP)" },
];

interface AssignmentsEditorProps {
  workspaceId: string;
  courseId: string;
  lessonId: string;
  skillTags: string[];
  canEdit: boolean;
  assignments: StudioAssignmentItem[];
}

export function AssignmentsEditor({
  workspaceId,
  courseId,
  lessonId,
  skillTags,
  canEdit,
  assignments,
}: AssignmentsEditorProps) {
  const router = useRouter();
  const [expandedId, setExpandedId] = useState<string | null>(
    assignments[0]?.id ?? null
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<StudioAssignmentItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Form state
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [type, setType] = useState<"quiz" | "manual_task">("quiz");
  const [quizMode, setQuizMode] = useState<"practice" | "homework" | "exam">(
    "practice"
  );
  const [maxScore, setMaxScore] = useState("10");
  const [timeLimit, setTimeLimit] = useState("0");
  const [maxAttempts, setMaxAttempts] = useState("0");
  const [maxPracticeChecks, setMaxPracticeChecks] = useState("3");
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [allowedTypes, setAllowedTypes] = useState<ManualSubmissionType[]>([
    "text",
    "video_url",
    "audio_record",
    "image_upload",
  ]);
  const [rubricText, setRubricText] = useState("");
  const [sampleAnswer, setSampleAnswer] = useState("");

  function openAdd(defaultType: "quiz" | "manual_task") {
    setEditing(null);
    setTitle("");
    setInstructions("");
    setType(defaultType);
    setQuizMode("practice");
    setMaxScore("10");
    setTimeLimit("0");
    setMaxAttempts("0");
    setMaxPracticeChecks("3");
    setShuffleQuestions(false);
    setShuffleOptions(false);
    setAllowedTypes(["text", "video_url", "audio_record", "image_upload"]);
    setRubricText("");
    setSampleAnswer("");
    setDialogOpen(true);
  }

  function openEdit(asg: StudioAssignmentItem) {
    setEditing(asg);
    setTitle(asg.title);
    setInstructions(asg.instructions ?? "");
    setType(asg.type === "manual_task" ? "manual_task" : "quiz");
    setQuizMode(asg.quiz_mode);
    setMaxScore(String(asg.max_score));
    setTimeLimit(String(asg.config.time_limit_minutes ?? 0));
    setMaxAttempts(String(asg.config.max_attempts ?? 0));
    setMaxPracticeChecks(String(asg.config.max_practice_checks ?? 3));
    setShuffleQuestions(Boolean(asg.config.shuffle_questions));
    setShuffleOptions(Boolean(asg.config.shuffle_options));
    setAllowedTypes(
      asg.config.allowed_submission_types ?? [
        "text",
        "video_url",
        "audio_record",
        "image_upload",
      ]
    );
    setRubricText(asg.config.rubric_text ?? "");
    setSampleAnswer(asg.config.sample_answer ?? "");
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (type === "manual_task" && allowedTypes.length === 0) {
      toast.error("Chọn ít nhất 1 định dạng nộp bài cho phép.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        course_id: courseId,
        lesson_id: lessonId,
        title,
        instructions,
        type,
        quiz_mode: quizMode,
        max_score: Number.parseFloat(maxScore) || 10,
        config: {
          shuffle_questions: shuffleQuestions,
          shuffle_options: shuffleOptions,
          time_limit_minutes: Number.parseInt(timeLimit, 10) || 0,
          max_attempts: Number.parseInt(maxAttempts, 10) || 0,
          max_practice_checks:
            maxPracticeChecks.trim() === ""
              ? 3
              : Math.max(0, Math.min(50, Number.parseInt(maxPracticeChecks, 10) || 0)),
          allowed_submission_types: allowedTypes,
          rubric_text: rubricText.trim() || undefined,
          sample_answer: sampleAnswer.trim() || undefined,
        },
        sort_order: editing?.sort_order ?? assignments.length,
      };

      const res = editing
        ? await updateAssignmentAction(editing.id, payload)
        : await createAssignmentAction(payload);

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success(editing ? "Đã cập nhật bài tập!" : "Đã tạo bài tập mới!");
      setDialogOpen(false);
      if (!editing && "data" in res && res.data) {
        setExpandedId(res.data.id);
      }
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(asg: StudioAssignmentItem) {
    if (!window.confirm(`Xóa bài tập "${asg.title}"?`)) return;
    const res = await deleteAssignmentAction(courseId, lessonId, asg.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Đã xóa bài tập.");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            <strong>{assignments.length}</strong> bài tập trong bài học.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => openAdd("quiz")}
              className="min-h-10 bg-indigo-600 text-white hover:bg-indigo-700"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Tạo Quiz tự động
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => openAdd("manual_task")}
              className="min-h-10 bg-card"
            >
              <Mic className="mr-1.5 h-4 w-4" />
              Tạo bài Nói / Viết
            </Button>
          </div>
        </div>
      )}

      {assignments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card py-12 text-center space-y-2">
          <ClipboardList className="h-8 w-8 mx-auto text-indigo-500" />
          <p className="font-semibold text-foreground">
            Chưa có bài tập nào cho bài học này
          </p>
          <p className="text-sm text-muted-foreground">
            Tạo bài Quiz (hỗ trợ 6 dạng + Đọc/Nghe hiểu) hoặc bài tập Nói Kaiwa
            / Viết.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {assignments.map((asg) => {
            const expanded = expandedId === asg.id;
            return (
              <div
                key={asg.id}
                className="rounded-xl border border-border bg-card shadow-xs overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2 px-4 py-3 bg-muted/50">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : asg.id)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left"
                  >
                    {expanded ? (
                      <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                    )}
                    <span className="font-semibold text-foreground truncate">
                      {asg.title}
                    </span>
                    <Badge
                      variant="outline"
                      className={
                        asg.type === "manual_task"
                          ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
                          : "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30"
                      }
                    >
                      {asg.type === "manual_task"
                        ? "Nói / Viết"
                        : `Quiz (${asg.quiz_mode})`}
                    </Badge>
                    {asg.type !== "manual_task" && (
                      <span className="hidden sm:inline text-xs text-muted-foreground">
                        {asg.questions.length} câu
                      </span>
                    )}
                  </button>

                  {canEdit && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(asg)}
                        aria-label="Sửa bài tập"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground/80 hover:bg-slate-200/70 hover:text-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(asg)}
                        aria-label="Xóa bài tập"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground/80 hover:bg-rose-500/15 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {expanded && (
                  <div className="p-4 space-y-3">
                    {asg.instructions && (
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                        {asg.instructions}
                      </p>
                    )}

                    {asg.type === "manual_task" ? (
                      <div className="space-y-2 text-xs text-muted-foreground">
                        <div className="flex flex-wrap gap-1.5">
                          <span className="font-medium text-foreground/90">
                            Cho phép nộp:
                          </span>
                          {(asg.config.allowed_submission_types ?? []).map((t) => (
                            <Badge key={t} variant="secondary">
                              {t}
                            </Badge>
                          ))}
                        </div>
                        {asg.config.rubric_text && (
                          <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3">
                            <p className="font-semibold text-amber-900 dark:text-amber-300 mb-1">
                              Tiêu chí chấm điểm:
                            </p>
                            <p className="whitespace-pre-wrap text-amber-900 dark:text-amber-300/90">
                              {asg.config.rubric_text}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <QuizBuilder
                        workspaceId={workspaceId}
                        courseId={courseId}
                        lessonId={lessonId}
                        assignmentId={asg.id}
                        skillTags={skillTags}
                        canEdit={canEdit}
                        groups={asg.question_groups}
                        questions={asg.questions}
                        onRefresh={() => router.refresh()}
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Assignment Form Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-card">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Chỉnh sửa bài tập" : "Tạo bài tập mới"}
            </DialogTitle>
            <DialogDescription>
              {type === "quiz"
                ? "Cấu hình bài tập tự động chấm điểm."
                : "Cấu hình bài tập Nói / Viết / Chụp vở để giáo viên chấm tay."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="asg-title">Tên bài tập *</Label>
              <Input
                id="asg-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  type === "quiz"
                    ? "VD: Quiz Ngữ pháp bài 1"
                    : "VD: Kaiwa: Giới thiệu bản thân 1 phút"
                }
                className="min-h-10"
                required
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="asg-inst">Hướng dẫn / Đề bài</Label>
              <Textarea
                id="asg-inst"
                rows={3}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Yêu cầu chi tiết (hỗ trợ Furigana)..."
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="asg-score">Thang điểm tối đa</Label>
                <Input
                  id="asg-score"
                  type="number"
                  step="0.5"
                  min="1"
                  value={maxScore}
                  onChange={(e) => setMaxScore(e.target.value)}
                  className="min-h-10"
                />
              </div>

              {type === "quiz" && (
                <div className="space-y-1">
                  <Label htmlFor="asg-mode">Chế độ làm bài</Label>
                  <select
                    id="asg-mode"
                    value={quizMode}
                    onChange={(e) =>
                      setQuizMode(
                        e.target.value as "practice" | "homework" | "exam"
                      )
                    }
                    className="flex min-h-10 w-full rounded-lg border border-border bg-card px-2.5 text-sm"
                  >
                    <option value="practice">Practice (có lượt kiểm tra giới hạn)</option>
                    <option value="homework">Homework (nộp mới chấm)</option>
                    <option value="exam">Exam (kiểm tra nghiêm ngặt)</option>
                  </select>
                </div>
              )}
            </div>

            {type === "quiz" ? (
              <div className="space-y-3 rounded-lg border border-border bg-muted/50 p-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="asg-time" className="text-xs">
                      Giới hạn phút (0 = không)
                    </Label>
                    <Input
                      id="asg-time"
                      type="number"
                      min="0"
                      max="300"
                      value={timeLimit}
                      onChange={(e) => setTimeLimit(e.target.value)}
                      className="min-h-9 bg-card"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="asg-att" className="text-xs">
                      Số lần làm tối đa (0 = ∞)
                    </Label>
                    <Input
                      id="asg-att"
                      type="number"
                      min="0"
                      max="100"
                      value={maxAttempts}
                      onChange={(e) => setMaxAttempts(e.target.value)}
                      className="min-h-9 bg-card"
                    />
                  </div>
                </div>
                {quizMode === "practice" && (
                  <div className="space-y-1">
                    <Label htmlFor="asg-checks" className="text-xs">
                      Lượt kiểm tra tối đa / bài (Practice, 0 = tắt)
                    </Label>
                    <Input
                      id="asg-checks"
                      type="number"
                      min="0"
                      max="50"
                      value={maxPracticeChecks}
                      onChange={(e) => setMaxPracticeChecks(e.target.value)}
                      className="min-h-9 bg-card"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Học sinh chỉ biết Đúng/Sai &amp; gợi ý nhẹ, không lộ đáp án trước khi nộp bài.
                    </p>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Xáo trộn thứ tự câu hỏi</Label>
                  <Switch
                    checked={shuffleQuestions}
                    onCheckedChange={setShuffleQuestions}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Xáo trộn phương án A–D</Label>
                  <Switch
                    checked={shuffleOptions}
                    onCheckedChange={setShuffleOptions}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-2 rounded-lg border border-border bg-muted/50 p-3">
                  <p className="text-xs font-medium text-foreground/90">
                    Định dạng nộp bài cho phép:
                  </p>
                  {SUBMISSION_TYPE_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className="flex items-center gap-2 text-sm text-foreground/90"
                    >
                      <input
                        type="checkbox"
                        checked={allowedTypes.includes(opt.value)}
                        onChange={(e) =>
                          setAllowedTypes((prev) =>
                            e.target.checked
                              ? [...prev, opt.value]
                              : prev.filter((t) => t !== opt.value)
                          )
                        }
                        className="h-4 w-4 accent-indigo-600"
                      />
                      {opt.label}
                    </label>
                  ))}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="asg-rubric">Tiêu chí chấm điểm (Rubric)</Label>
                  <Textarea
                    id="asg-rubric"
                    rows={2}
                    value={rubricText}
                    onChange={(e) => setRubricText(e.target.value)}
                    placeholder="VD: Phát âm rõ 4đ, Ngữ điệu tự nhiên 3đ, Trôi chảy 3đ"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="asg-sample">
                    Bài mẫu (hiện sau khi GV chấm xong)
                  </Label>
                  <Textarea
                    id="asg-sample"
                    rows={2}
                    value={sampleAnswer}
                    onChange={(e) => setSampleAnswer(e.target.value)}
                  />
                </div>
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                className="bg-indigo-600 text-white hover:bg-indigo-700"
              >
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editing ? "Lưu thay đổi" : "Tạo bài tập"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
