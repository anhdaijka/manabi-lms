"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  FileText,
  Layers,
  Loader2,
  StickyNote,
} from "lucide-react";
import { toast } from "sonner";
import {
  saveLessonNoteAction,
  toggleLessonCompleteAction,
} from "@/lib/actions/learning";
import {
  FuriganaProvider,
  FuriganaToggle,
} from "@/components/shared/furigana-provider";
import { RichFuriganaMarkdown } from "@/components/shared/rich-furigana-markdown";
import { EmbedPlayer } from "@/components/shared/embed-player";
import { AudioPlayer } from "@/components/shared/audio-player";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface ResolvedLessonBlock {
  id: string;
  type: "slide_embed" | "video_url" | "richtext" | "pdf" | "audio";
  title: string | null;
  content: Record<string, unknown>;
  resolvedUrl?: string | null;
}

export interface ViewerAssignmentItem {
  id: string;
  title: string;
  type: "quiz" | "manual_task" | "mock_exam";
  max_score: number;
}

interface LessonViewerContentProps {
  mode: "student" | "preview";
  enableFurigana: boolean;
  backHref: string;
  backLabel: string;
  onExitPreview?: () => void;
  classroomId?: string;
  lesson: {
    id: string;
    title: string;
    skill_tag: string | null;
    summary: string | null;
    module_title: string;
  };
  blocks: ResolvedLessonBlock[];
  flashcardCount: number;
  assignments: ViewerAssignmentItem[];
  initialCompleted?: boolean;
  initialNote?: string;
  prevLesson?: { id: string; title: string; href: string } | null;
  nextLesson?: { id: string; title: string; href: string } | null;
}

function formatFileSize(bytes?: unknown): string | null {
  if (typeof bytes !== "number" || bytes <= 0) return null;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function LessonViewerContent({
  mode,
  enableFurigana,
  backHref,
  backLabel,
  onExitPreview,
  classroomId,
  lesson,
  blocks,
  flashcardCount,
  assignments,
  initialCompleted = false,
  initialNote = "",
  prevLesson,
  nextLesson,
}: LessonViewerContentProps) {
  const [isCompleted, setIsCompleted] = useState(initialCompleted);
  const [isTogglingComplete, setIsTogglingComplete] = useState(false);
  const [noteContent, setNoteContent] = useState(initialNote);
  const [noteStatus, setNoteStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const noteInitialized = useRef(false);

  useEffect(() => {
    if (mode !== "student" || !classroomId) return;
    if (!noteInitialized.current) {
      noteInitialized.current = true;
      return;
    }

    setNoteStatus("saving");
    const timer = window.setTimeout(async () => {
      const res = await saveLessonNoteAction({
        classroom_id: classroomId,
        lesson_id: lesson.id,
        content: noteContent,
      });
      setNoteStatus(res.ok ? "saved" : "error");
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [noteContent, mode, classroomId, lesson.id]);

  async function handleToggleComplete() {
    if (mode !== "student" || !classroomId) return;
    setIsTogglingComplete(true);
    try {
      const next = !isCompleted;
      const res = await toggleLessonCompleteAction({
        classroom_id: classroomId,
        lesson_id: lesson.id,
        is_completed: next,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setIsCompleted(next);
      toast.success(
        next ? "Đã đánh dấu hoàn thành bài học!" : "Đã bỏ đánh dấu hoàn thành."
      );
    } finally {
      setIsTogglingComplete(false);
    }
  }

  return (
    <FuriganaProvider enabled={enableFurigana}>
      <div className="space-y-5 max-w-4xl mx-auto">
        {mode === "preview" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span className="inline-flex items-center gap-2 font-medium">
              <Eye className="h-4 w-4 text-amber-700" />
              Chế độ xem trước dưới góc nhìn Học sinh (không lưu tiến độ)
            </span>
            {onExitPreview && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onExitPreview}
                className="min-h-9 border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
              >
                Quay lại trình soạn
              </Button>
            )}
          </div>
        )}

        {/* Sticky Top Toolbar */}
        <div className="sticky top-16 z-10 -mx-2 px-2 py-3 bg-slate-50/95 backdrop-blur border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2.5">
            {mode === "preview" && onExitPreview ? (
              <button
                type="button"
                onClick={onExitPreview}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                aria-label="Thoát xem trước"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <Link
                href={backHref}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                aria-label={backLabel}
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs text-slate-500">
                {lesson.module_title}
              </p>
              <h1 className="truncate text-base sm:text-lg font-bold text-slate-900">
                {lesson.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {lesson.skill_tag && (
              <Badge
                variant="secondary"
                className="hidden sm:inline-flex bg-emerald-50 text-emerald-700 border border-emerald-200"
              >
                {lesson.skill_tag}
              </Badge>
            )}
            <FuriganaToggle />
          </div>
        </div>

        {/* 3 Main Tabs */}
        <Tabs defaultValue="content" className="space-y-5">
          <TabsList className="grid grid-cols-3 w-full sm:w-auto sm:inline-grid min-h-11">
            <TabsTrigger value="content" className="gap-1.5 min-h-9">
              <BookOpen className="h-4 w-4" />
              <span>Bài giảng</span>
            </TabsTrigger>
            <TabsTrigger value="flashcards" className="gap-1.5 min-h-9">
              <Layers className="h-4 w-4" />
              <span>Flashcard ({flashcardCount})</span>
            </TabsTrigger>
            <TabsTrigger value="assignments" className="gap-1.5 min-h-9">
              <ClipboardList className="h-4 w-4" />
              <span>Bài tập ({assignments.length})</span>
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Lesson Blocks */}
          <TabsContent value="content" className="space-y-6">
            {lesson.summary && (
              <p className="text-sm text-slate-600 rounded-xl bg-white border border-slate-200 p-4">
                {lesson.summary}
              </p>
            )}

            {blocks.length === 0 ? (
              <Card className="border-dashed border-slate-300 bg-white">
                <CardContent className="py-12 text-center text-sm text-slate-500">
                  Bài học này chưa có khối nội dung nào.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                {blocks.map((block) => (
                  <section key={block.id} className="space-y-2">
                    {block.title && (
                      <h2 className="text-base font-semibold text-slate-900">
                        {block.title}
                      </h2>
                    )}

                    {(block.type === "slide_embed" ||
                      block.type === "video_url") && (
                      <EmbedPlayer
                        embedUrl={String(block.content.embed_url ?? "")}
                        rawUrl={String(block.content.raw_url ?? "")}
                        provider={String(block.content.provider ?? "")}
                        title={block.title ?? undefined}
                        aspectRatio={
                          block.content.aspect_ratio === "4:3" ? "4:3" : "16:9"
                        }
                      />
                    )}

                    {block.type === "richtext" && (
                      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
                        <RichFuriganaMarkdown
                          markdown={String(block.content.markdown ?? "")}
                        />
                      </div>
                    )}

                    {block.type === "pdf" && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                            <FileText className="h-5 w-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">
                              {String(block.content.file_name ?? "Tài liệu PDF")}
                            </p>
                            <p className="text-xs text-slate-500">
                              PDF{" "}
                              {formatFileSize(block.content.file_size_bytes)
                                ? `• ${formatFileSize(block.content.file_size_bytes)}`
                                : ""}
                            </p>
                          </div>
                        </div>

                        {block.resolvedUrl ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <a
                              href={block.resolvedUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={cn(
                                buttonVariants({ variant: "outline" }),
                                "min-h-10"
                              )}
                            >
                              Xem PDF
                            </a>
                            {block.content.allow_download !== false && (
                              <a
                                href={block.resolvedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                download={String(
                                  block.content.file_name ?? "document.pdf"
                                )}
                                className={cn(
                                  buttonVariants(),
                                  "min-h-10 bg-emerald-600 text-white hover:bg-emerald-700"
                                )}
                              >
                                <Download className="mr-1.5 h-4 w-4" />
                                Tải về
                              </a>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-amber-700">
                            Không tải được liên kết PDF
                          </span>
                        )}
                      </div>
                    )}

                    {block.type === "audio" &&
                      (block.resolvedUrl ? (
                        <AudioPlayer
                          src={block.resolvedUrl}
                          transcript={
                            typeof block.content.transcript === "string"
                              ? block.content.transcript
                              : undefined
                          }
                        />
                      ) : (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                          Không tải được tệp âm thanh.
                        </div>
                      ))}
                  </section>
                ))}
              </div>
            )}

            {/* Quick Notes (Student mode) */}
            {mode === "student" && classroomId && (
              <Accordion className="rounded-xl border border-slate-200 bg-white px-4">
                <AccordionItem value="quick-notes" className="border-0">
                  <AccordionTrigger className="py-3.5 text-sm font-semibold text-slate-800 hover:no-underline">
                    <span className="inline-flex items-center gap-2">
                      <StickyNote className="h-4 w-4 text-amber-500" />
                      Ghi chú cá nhân của bạn
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="pb-4 space-y-2">
                    <Textarea
                      rows={4}
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      placeholder="Ghi lại mẹo nhớ từ vựng, cấu trúc ngữ pháp hoặc câu hỏi muốn hỏi Sensei..."
                    />
                    <p className="text-xs text-slate-400 text-right">
                      {noteStatus === "saving" && "Đang lưu ghi chú..."}
                      {noteStatus === "saved" && "Đã tự động lưu ✓"}
                      {noteStatus === "error" && "Lỗi lưu ghi chú"}
                      {noteStatus === "idle" &&
                        "Tự động lưu sau khi dừng gõ 1.5 giây"}
                    </p>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            )}

            {/* Footer actions: Complete + Prev/Next */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-200">
              {mode === "student" ? (
                <Button
                  type="button"
                  onClick={handleToggleComplete}
                  disabled={isTogglingComplete}
                  className={cn(
                    "min-h-11",
                    isCompleted
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100"
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  )}
                >
                  {isTogglingComplete ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                  )}
                  {isCompleted
                    ? "Đã hoàn thành bài học"
                    : "Đánh dấu hoàn thành bài học"}
                </Button>
              ) : (
                <span className="text-xs text-slate-400">
                  Nút đánh dấu hoàn thành chỉ hoạt động với học sinh thật.
                </span>
              )}

              <div className="flex items-center gap-2">
                {prevLesson && (
                  <Link
                    href={prevLesson.href}
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "min-h-11 flex-1 sm:flex-none"
                    )}
                  >
                    <ArrowLeft className="mr-1.5 h-4 w-4" />
                    Bài trước
                  </Link>
                )}
                {nextLesson && (
                  <Link
                    href={nextLesson.href}
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "min-h-11 flex-1 sm:flex-none border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                    )}
                  >
                    Bài kế tiếp
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>
          </TabsContent>

          {/* Tab 2: Flashcards */}
          <TabsContent value="flashcards">
            <Card className="border-slate-200 bg-white">
              <CardContent className="py-10 text-center space-y-3">
                <Layers className="h-8 w-8 mx-auto text-emerald-600" />
                <p className="font-semibold text-slate-900">
                  {flashcardCount > 0
                    ? `Bài học có ${flashcardCount} thẻ Flashcard`
                    : "Bài học chưa có bộ Flashcard"}
                </p>
                {mode === "student" && classroomId && flashcardCount > 0 ? (
                  <Link
                    href={`/learn/classrooms/${classroomId}/lessons/${lesson.id}/flashcards`}
                    className={cn(
                      buttonVariants(),
                      "min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
                    )}
                  >
                    Bắt đầu học Flashcard →
                  </Link>
                ) : (
                  <p className="text-sm text-slate-500">
                    {flashcardCount > 0
                      ? "Học sinh sẽ mở trình lật thẻ 3D tại đây."
                      : "Chưa có thẻ từ vựng cho bài học này."}
                  </p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 3: Assignments */}
          <TabsContent value="assignments" className="space-y-3">
            {assignments.length === 0 ? (
              <Card className="border-slate-200 bg-white">
                <CardContent className="py-12 text-center space-y-2">
                  <ClipboardList className="h-8 w-8 mx-auto text-emerald-600" />
                  <p className="font-semibold text-slate-900">
                    Bài học chưa có bài tập
                  </p>
                </CardContent>
              </Card>
            ) : (
              assignments.map((asg) => (
                <Card key={asg.id} className="border-slate-200 bg-white">
                  <CardContent className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{asg.title}</p>
                      <p className="text-xs text-slate-500">
                        {asg.type === "quiz"
                          ? "Quiz tự động chấm"
                          : asg.type === "manual_task"
                            ? "Bài tập Nói / Viết (GV chấm)"
                            : "Đề thi thử"}{" "}
                        • Tối đa {asg.max_score} điểm
                      </p>
                    </div>
                    {mode === "student" && classroomId ? (
                      <Link
                        href={`/learn/classrooms/${classroomId}/lessons/${lesson.id}/assignments/${asg.id}`}
                        className={cn(
                          buttonVariants({ size: "sm" }),
                          "min-h-10 bg-emerald-600 text-white hover:bg-emerald-700 shrink-0"
                        )}
                      >
                        Mở bài tập →
                      </Link>
                    ) : (
                      <Badge variant="outline">Xem trước</Badge>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>
        </Tabs>
      </div>
    </FuriganaProvider>
  );
}
