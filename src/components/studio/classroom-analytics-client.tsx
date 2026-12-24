"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  HelpCircle,
  MessageSquare,
  Presentation,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { resolveBookmarkAction } from "@/lib/actions/analytics";
import {
  FuriganaProvider,
  FuriganaToggle,
} from "@/components/shared/furigana-provider";
import { FuriganaText } from "@/components/shared/furigana-text";
import { RichFuriganaMarkdown } from "@/components/shared/rich-furigana-markdown";
import { AudioPlayer } from "@/components/shared/audio-player";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export interface AnalyticsQuizFilter {
  id: string;
  title: string;
}

export interface AnalyticsQuestionSlide {
  questionId: string;
  assignmentId: string;
  assignmentTitle: string;
  questionType: string;
  prompt: string;
  optionsJson: unknown;
  correctAnswerJson: unknown;
  explanation: string | null;
  wrongStudentCount: number;
  totalWrongCount: number;
  activeStudentCount: number;
  wrongRatePercent: number;
  groupTitle?: string | null;
  groupPassage?: string | null;
  groupAudioUrl?: string | null;
  groupImageUrl?: string | null;
}

export interface BookmarkQueueItem {
  id: string;
  questionId: string;
  studentName: string;
  assignmentTitle: string;
  prompt: string;
  noteForTeacher: string | null;
  isResolved: boolean;
  createdAtLabel: string;
  slide: AnalyticsQuestionSlide | null;
}

interface ClassroomAnalyticsClientProps {
  classroomId: string;
  enableFurigana?: boolean;
  activeStudentCount: number;
  quizFilters: AnalyticsQuizFilter[];
  topWrongQuestions: AnalyticsQuestionSlide[];
  bookmarks: BookmarkQueueItem[];
}

interface ChoiceOption {
  id: string;
  text: string;
}

const QUESTION_TYPE_LABELS: Record<string, string> = {
  single_choice: "Trắc nghiệm 1 đáp án",
  multi_choice: "Trắc nghiệm nhiều đáp án",
  true_false: "Đúng / Sai",
  fill_blank: "Điền từ",
  ordering: "Sắp xếp câu",
  matching: "Nối cặp",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractChoices(optionsJson: unknown): ChoiceOption[] {
  if (!Array.isArray(optionsJson)) return [];
  const choices: ChoiceOption[] = [];
  for (const item of optionsJson) {
    if (isRecord(item) && typeof item.id === "string" && typeof item.text === "string") {
      choices.push({ id: item.id, text: item.text });
    }
  }
  return choices;
}

function getCorrectOptionIds(
  questionType: string,
  correctAnswerJson: unknown
): Set<string> {
  const result = new Set<string>();
  if (!isRecord(correctAnswerJson)) return result;

  if (questionType === "single_choice" && typeof correctAnswerJson.option_id === "string") {
    result.add(correctAnswerJson.option_id);
  } else if (
    questionType === "multi_choice" &&
    Array.isArray(correctAnswerJson.option_ids)
  ) {
    for (const id of correctAnswerJson.option_ids) {
      if (typeof id === "string") result.add(id);
    }
  } else if (
    questionType === "true_false" &&
    typeof correctAnswerJson.value === "boolean"
  ) {
    result.add(correctAnswerJson.value ? "true" : "false");
  }
  return result;
}

function renderNonChoiceAnswerSummary(slide: AnalyticsQuestionSlide): React.ReactNode {
  const correct = slide.correctAnswerJson;
  const opts = slide.optionsJson;

  if (!isRecord(correct)) return null;

  if (slide.questionType === "fill_blank" && Array.isArray(correct.accepted_answers)) {
    const answers = correct.accepted_answers.filter((a): a is string => typeof a === "string");
    return (
      <div className="space-y-2">
        <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">Đáp án chấp nhận:</p>
        <div className="flex flex-wrap gap-2">
          {answers.map((ans, idx) => (
            <Badge
              key={idx}
              className="bg-emerald-500/15 text-emerald-900 dark:text-emerald-300 border border-emerald-500/40 px-3 py-1.5 text-lg"
            >
              <FuriganaText text={ans} />
            </Badge>
          ))}
        </div>
      </div>
    );
  }

  if (slide.questionType === "ordering" && Array.isArray(correct.ordered_ids)) {
    const itemMap = new Map<string, string>();
    if (isRecord(opts) && Array.isArray(opts.items)) {
      for (const item of opts.items) {
        if (isRecord(item) && typeof item.id === "string" && typeof item.text === "string") {
          itemMap.set(item.id, item.text);
        }
      }
    }
    const orderedIds = correct.ordered_ids.filter((id): id is string => typeof id === "string");
    return (
      <div className="space-y-2">
        <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">Thứ tự đúng:</p>
        <div className="flex flex-wrap items-center gap-2">
          {orderedIds.map((id, idx) => (
            <span
              key={id}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-lg font-medium text-emerald-950"
            >
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">{idx + 1}.</span>
              <FuriganaText text={itemMap.get(id) ?? id} />
            </span>
          ))}
        </div>
      </div>
    );
  }

  if (slide.questionType === "matching" && isRecord(correct.pairs)) {
    const leftMap = new Map<string, string>();
    const rightMap = new Map<string, string>();
    if (isRecord(opts)) {
      if (Array.isArray(opts.left_items)) {
        for (const item of opts.left_items) {
          if (isRecord(item) && typeof item.id === "string" && typeof item.text === "string") {
            leftMap.set(item.id, item.text);
          }
        }
      }
      if (Array.isArray(opts.right_items)) {
        for (const item of opts.right_items) {
          if (isRecord(item) && typeof item.id === "string" && typeof item.text === "string") {
            rightMap.set(item.id, item.text);
          }
        }
      }
    }
    return (
      <div className="space-y-2">
        <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">Các cặp đúng:</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {Object.entries(correct.pairs).map(([leftId, rightId]) => (
            <div
              key={leftId}
              className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-base text-emerald-950"
            >
              <FuriganaText text={leftMap.get(leftId) ?? leftId} />
              <span className="text-emerald-600 font-bold">→</span>
              <FuriganaText
                text={typeof rightId === "string" ? (rightMap.get(rightId) ?? rightId) : ""}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return null;
}

function getOrderingItems(optionsJson: unknown): ChoiceOption[] {
  if (!isRecord(optionsJson) || !Array.isArray(optionsJson.items)) return [];
  const items: ChoiceOption[] = [];
  for (const item of optionsJson.items) {
    if (isRecord(item) && typeof item.id === "string" && typeof item.text === "string") {
      items.push({ id: item.id, text: item.text });
    }
  }
  return items;
}

export function ClassroomAnalyticsClient({
  classroomId,
  enableFurigana = true,
  activeStudentCount,
  quizFilters,
  topWrongQuestions,
  bookmarks: initialBookmarks,
}: ClassroomAnalyticsClientProps) {
  const router = useRouter();
  const [selectedQuizId, setSelectedQuizId] = useState<string>("all");
  const [bookmarkFilter, setBookmarkFilter] = useState<"unresolved" | "resolved" | "all">(
    "unresolved"
  );
  const [bookmarks, setBookmarks] = useState<BookmarkQueueItem[]>(initialBookmarks);
  const [busyBookmarkId, setBusyBookmarkId] = useState<string | null>(null);

  // Zoom presentation state
  const [zoomSlides, setZoomSlides] = useState<AnalyticsQuestionSlide[]>([]);
  const [zoomIndex, setZoomIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);

  const filteredWrong = useMemo(() => {
    if (selectedQuizId === "all") return topWrongQuestions;
    return topWrongQuestions.filter((q) => q.assignmentId === selectedQuizId);
  }, [selectedQuizId, topWrongQuestions]);

  const unresolvedCount = useMemo(
    () => bookmarks.filter((b) => !b.isResolved).length,
    [bookmarks]
  );
  const resolvedCount = useMemo(
    () => bookmarks.filter((b) => b.isResolved).length,
    [bookmarks]
  );

  const filteredBookmarks = useMemo(() => {
    if (bookmarkFilter === "unresolved") return bookmarks.filter((b) => !b.isResolved);
    if (bookmarkFilter === "resolved") return bookmarks.filter((b) => b.isResolved);
    return bookmarks;
  }, [bookmarkFilter, bookmarks]);

  function openZoomSlides(slides: AnalyticsQuestionSlide[], startIndex: number) {
    if (slides.length === 0) return;
    setZoomSlides(slides);
    setZoomIndex(startIndex);
    setShowAnswer(false);
    setZoomOpen(true);
  }

  function handleSlideChange(nextIndex: number) {
    if (nextIndex < 0 || nextIndex >= zoomSlides.length) return;
    setZoomIndex(nextIndex);
    setShowAnswer(false);
  }

  async function handleToggleResolved(bookmark: BookmarkQueueItem) {
    const nextResolved = !bookmark.isResolved;
    setBusyBookmarkId(bookmark.id);
    const res = await resolveBookmarkAction({
      classroomId,
      bookmarkId: bookmark.id,
      isResolved: nextResolved,
    });
    setBusyBookmarkId(null);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    setBookmarks((prev) =>
      prev.map((item) =>
        item.id === bookmark.id ? { ...item, isResolved: nextResolved } : item
      )
    );
    toast.success(
      nextResolved
        ? "Đã đánh dấu câu hỏi đã được giải đáp."
        : "Đã mở lại câu hỏi trong hàng đợi."
    );
    router.refresh();
  }

  const currentSlide = zoomSlides[zoomIndex] ?? null;
  const currentChoices = currentSlide ? extractChoices(currentSlide.optionsJson) : [];
  const currentCorrectIds = currentSlide
    ? getCorrectOptionIds(currentSlide.questionType, currentSlide.correctAnswerJson)
    : new Set<string>();
  const currentOrderingItems = currentSlide
    ? getOrderingItems(currentSlide.optionsJson)
    : [];

  return (
    <FuriganaProvider enabled={enableFurigana}>
    <div className="space-y-6">
      {/* Block 1: Top Wrong Questions */}
      <Card className="bg-card border-border">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/70 pb-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg text-foreground">
              <AlertTriangle className="h-5 w-5 text-rose-500" />
              Top câu sai nhiều nhất
            </CardTitle>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Tổng hợp từ sổ lỗi sai của {activeStudentCount} học viên đang học trong lớp.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Lọc theo bài Quiz"
              value={selectedQuizId}
              onChange={(e) => setSelectedQuizId(e.target.value)}
              className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm text-foreground focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">Tất cả bài Quiz ({topWrongQuestions.length})</option>
              {quizFilters.map((quiz) => (
                <option key={quiz.id} value={quiz.id}>
                  {quiz.title}
                </option>
              ))}
            </select>

            {filteredWrong.length > 0 && (
              <Button
                type="button"
                onClick={() => openZoomSlides(filteredWrong, 0)}
                className="min-h-11 bg-slate-900 text-white hover:bg-slate-800"
              >
                <Presentation className="mr-2 h-4 w-4" />
                Trình chiếu chữa bài
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          {filteredWrong.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <p className="text-sm font-medium text-foreground/90">
                Chưa có dữ liệu câu sai nào trong phạm vi lọc này.
              </p>
              <p className="text-xs text-muted-foreground">
                Khi học viên làm bài Quiz và có câu sai, hệ thống sẽ tự động xếp hạng tại đây.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {filteredWrong.map((item, idx) => (
                <div
                  key={item.questionId}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className="border-border bg-muted/50 text-foreground/90 font-semibold"
                      >
                        #{idx + 1}
                      </Badge>
                      <Badge
                        className={cn(
                          "font-semibold",
                          item.wrongRatePercent >= 50
                            ? "bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30"
                            : "bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30"
                        )}
                      >
                        {item.wrongStudentCount}/{item.activeStudentCount} HV sai (
                        {item.wrongRatePercent}%)
                      </Badge>
                      <Badge
                        variant="outline"
                        className="border-border bg-card text-muted-foreground"
                      >
                        {item.assignmentTitle}
                      </Badge>
                      <span className="text-xs text-muted-foreground/80">
                        {item.totalWrongCount} lượt sai ·{" "}
                        {QUESTION_TYPE_LABELS[item.questionType] ?? item.questionType}
                      </span>
                    </div>

                    <p className="text-sm sm:text-base font-medium text-foreground leading-relaxed">
                      <FuriganaText text={item.prompt} />
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => openZoomSlides(filteredWrong, idx)}
                    className="min-h-11 shrink-0 border-border text-foreground hover:bg-muted/70"
                  >
                    <Presentation className="mr-2 h-4 w-4" />
                    Trình chiếu chữa bài
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Block 2: Student "Hỏi Sensei" Bookmarks Queue */}
      <Card className="bg-card border-border">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/70 pb-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg text-foreground">
              <HelpCircle className="h-5 w-5 text-sky-600" />
              Hàng đợi câu &quot;Hỏi Sensei&quot;
            </CardTitle>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Các câu hỏi học viên đánh dấu cần giáo viên giải đáp thêm trên lớp.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setBookmarkFilter("unresolved")}
              className={cn(
                "min-h-10 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors",
                bookmarkFilter === "unresolved"
                  ? "bg-sky-600 text-white"
                  : "border border-border bg-card text-foreground/90 hover:bg-muted/70"
              )}
            >
              Chưa giải đáp ({unresolvedCount})
            </button>
            <button
              type="button"
              onClick={() => setBookmarkFilter("resolved")}
              className={cn(
                "min-h-10 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors",
                bookmarkFilter === "resolved"
                  ? "bg-emerald-600 text-white"
                  : "border border-border bg-card text-foreground/90 hover:bg-muted/70"
              )}
            >
              Đã giải đáp ({resolvedCount})
            </button>
            <button
              type="button"
              onClick={() => setBookmarkFilter("all")}
              className={cn(
                "min-h-10 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors",
                bookmarkFilter === "all"
                  ? "bg-slate-900 text-white"
                  : "border border-border bg-card text-foreground/90 hover:bg-muted/70"
              )}
            >
              Tất cả ({bookmarks.length})
            </button>
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          {filteredBookmarks.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <p className="text-sm font-medium text-foreground/90">
                {bookmarkFilter === "unresolved"
                  ? "Tuyệt vời! Hiện không còn câu hỏi nào chưa giải đáp."
                  : "Chưa có câu hỏi nào trong mục này."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {filteredBookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between"
                >
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {bm.studentName}
                      </span>
                      <Badge
                        variant="outline"
                        className="border-border bg-muted/50 text-muted-foreground"
                      >
                        {bm.assignmentTitle}
                      </Badge>
                      {bm.isResolved ? (
                        <Badge className="bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                          Đã giải đáp
                        </Badge>
                      ) : (
                        <Badge className="bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-500/30">
                          Chờ giải đáp
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground/80">{bm.createdAtLabel}</span>
                    </div>

                    <p className="text-sm sm:text-base text-foreground leading-relaxed">
                      <FuriganaText text={bm.prompt} />
                    </p>

                    {bm.noteForTeacher && (
                      <div className="flex items-start gap-2 rounded-lg border border-sky-100 bg-sky-500/10 px-3 py-2 text-sm text-sky-900 dark:text-sky-300">
                        <MessageSquare className="h-4 w-4 shrink-0 mt-0.5 text-sky-600" />
                        <span>{bm.noteForTeacher}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {bm.slide && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => openZoomSlides([bm.slide!], 0)}
                        className="min-h-11 border-border text-foreground/90 hover:bg-muted/70"
                      >
                        <Presentation className="mr-2 h-4 w-4" />
                        Chiếu câu này
                      </Button>
                    )}

                    <Button
                      type="button"
                      disabled={busyBookmarkId === bm.id}
                      onClick={() => void handleToggleResolved(bm)}
                      variant={bm.isResolved ? "outline" : "default"}
                      className={cn(
                        "min-h-11",
                        !bm.isResolved && "bg-emerald-600 text-white hover:bg-emerald-700"
                      )}
                    >
                      {bm.isResolved ? (
                        <>
                          <RotateCcw className="mr-2 h-4 w-4" />
                          Mở lại
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="mr-2 h-4 w-4" />
                          Đánh dấu đã giải đáp
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Zoom Presentation Mode Dialog */}
      <Dialog
        open={zoomOpen}
        onOpenChange={(next) => {
          setZoomOpen(next);
          if (!next) setShowAnswer(false);
        }}
      >
        <DialogContent className="sm:max-w-4xl w-[95vw] max-h-[92vh] overflow-y-auto bg-card p-6 sm:p-8">
          {currentSlide && (
            <>
              <DialogHeader className="space-y-3 border-b border-border pb-4 pr-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="bg-slate-900 text-white text-sm px-3 py-1">
                      Câu {zoomIndex + 1} / {zoomSlides.length}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="border-border text-foreground/90 text-sm"
                    >
                      {currentSlide.assignmentTitle}
                    </Badge>
                    {currentSlide.wrongStudentCount > 0 && (
                      <Badge className="bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30 text-sm">
                        {currentSlide.wrongStudentCount}/{currentSlide.activeStudentCount} HV
                        sai ({currentSlide.wrongRatePercent}%)
                      </Badge>
                    )}
                  </div>
                  <FuriganaToggle />
                </div>
                <DialogTitle className="sr-only">
                  Trình chiếu chữa bài câu {zoomIndex + 1}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Chế độ trình chiếu chia sẻ màn hình Zoom ·{" "}
                  {QUESTION_TYPE_LABELS[currentSlide.questionType] ??
                    currentSlide.questionType}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-6 py-4">
                {/* Reading / Listening Group Context */}
                {(currentSlide.groupPassage ||
                  currentSlide.groupAudioUrl ||
                  currentSlide.groupImageUrl) && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-3">
                    {currentSlide.groupTitle && (
                      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                        {currentSlide.groupTitle}
                      </p>
                    )}
                    {currentSlide.groupAudioUrl && (
                      <AudioPlayer src={currentSlide.groupAudioUrl} />
                    )}
                    {currentSlide.groupImageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={currentSlide.groupImageUrl}
                        alt={currentSlide.groupTitle || "Hình minh họa"}
                        className="w-full max-h-60 rounded-lg border border-border bg-card object-contain"
                      />
                    )}
                    {currentSlide.groupPassage && (
                      <div className="rounded-lg border border-border bg-card p-4 max-h-56 overflow-y-auto leading-[2.45]">
                        <RichFuriganaMarkdown markdown={currentSlide.groupPassage} />
                      </div>
                    )}
                  </div>
                )}

                {/* Big Prompt */}
                <div className="rounded-xl border border-border bg-muted/50 p-5 sm:p-7">
                  <p className="text-xl sm:text-2xl lg:text-3xl font-semibold text-foreground leading-relaxed">
                    <FuriganaText text={currentSlide.prompt} />
                  </p>
                </div>

                {/* Choices (if single_choice / multi_choice / true_false) */}
                {currentChoices.length > 0 && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {currentChoices.map((choice, idx) => {
                      const isCorrect = currentCorrectIds.has(choice.id);
                      const letter = String.fromCharCode(65 + idx);
                      return (
                        <div
                          key={choice.id}
                          className={cn(
                            "flex items-start gap-3 rounded-xl border-2 p-4 text-lg sm:text-xl transition-colors",
                            showAnswer && isCorrect
                              ? "border-emerald-500 bg-emerald-500/10 text-emerald-950"
                              : "border-border bg-card text-foreground"
                          )}
                        >
                          <span
                            className={cn(
                              "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                              showAnswer && isCorrect
                                ? "bg-emerald-600 text-white"
                                : "bg-muted text-foreground/90"
                            )}
                          >
                            {letter}
                          </span>
                          <span className="leading-snug flex-1">
                            <FuriganaText text={choice.text} />
                          </span>
                          {showAnswer && isCorrect && (
                            <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Ordering items preview before reveal */}
                {currentSlide.questionType === "ordering" &&
                  currentOrderingItems.length > 0 &&
                  !showAnswer && (
                    <div className="flex flex-wrap gap-2">
                      {currentOrderingItems.map((item) => (
                        <span
                          key={item.id}
                          className="rounded-lg border border-border bg-card px-4 py-2 text-lg font-medium text-foreground"
                        >
                          <FuriganaText text={item.text} />
                        </span>
                      ))}
                    </div>
                  )}

                {/* Matching columns preview before reveal */}
                {currentSlide.questionType === "matching" &&
                  !showAnswer &&
                  isRecord(currentSlide.optionsJson) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        {Array.isArray(currentSlide.optionsJson.left_items) &&
                          currentSlide.optionsJson.left_items.map(
                            (item: unknown, idx: number) =>
                              isRecord(item) && typeof item.text === "string" ? (
                                <div
                                  key={String(item.id ?? idx)}
                                  className="rounded-xl border-2 border-border bg-card px-4 py-3 text-lg font-medium text-foreground"
                                >
                                  <span className="text-muted-foreground/80 font-bold mr-2">
                                    {idx + 1}.
                                  </span>
                                  <FuriganaText text={item.text} />
                                </div>
                              ) : null
                          )}
                      </div>
                      <div className="space-y-2">
                        {Array.isArray(currentSlide.optionsJson.right_items) &&
                          currentSlide.optionsJson.right_items.map(
                            (item: unknown, idx: number) =>
                              isRecord(item) && typeof item.text === "string" ? (
                                <div
                                  key={String(item.id ?? idx)}
                                  className="rounded-xl border-2 border-border bg-muted/50 px-4 py-3 text-lg font-medium text-foreground"
                                >
                                  <FuriganaText text={item.text} />
                                </div>
                              ) : null
                          )}
                      </div>
                    </div>
                  )}

                {/* Reveal Answer & Explanation Panel */}
                {showAnswer && (
                  <div className="rounded-xl border-2 border-emerald-500/30 bg-emerald-500/10 p-5 space-y-4">
                    {renderNonChoiceAnswerSummary(currentSlide)}

                    <div className="space-y-1.5">
                      <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-300">
                        Giải thích:
                      </p>
                      <p className="text-base sm:text-lg text-foreground leading-relaxed whitespace-pre-line">
                        {currentSlide.explanation ? (
                          <FuriganaText text={currentSlide.explanation} />
                        ) : (
                          <span className="italic text-muted-foreground">
                            Chưa có giải thích chi tiết cho câu hỏi này.
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Presentation Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border pt-4">
                <Button
                  type="button"
                  onClick={() => setShowAnswer((prev) => !prev)}
                  className={cn(
                    "min-h-11 text-base px-5",
                    showAnswer
                      ? "bg-slate-200 text-foreground hover:bg-slate-300"
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  )}
                >
                  {showAnswer ? (
                    <>
                      <EyeOff className="mr-2 h-4 w-4" />
                      Ẩn đáp án
                    </>
                  ) : (
                    <>
                      <Eye className="mr-2 h-4 w-4" />
                      Hiện đáp án &amp; giải thích
                    </>
                  )}
                </Button>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={zoomIndex <= 0}
                    onClick={() => handleSlideChange(zoomIndex - 1)}
                    className="min-h-11 px-4"
                  >
                    <ChevronLeft className="mr-1 h-4 w-4" />
                    Câu trước
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={zoomIndex >= zoomSlides.length - 1}
                    onClick={() => handleSlideChange(zoomIndex + 1)}
                    className="min-h-11 px-4"
                  >
                    Câu sau
                    <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
    </FuriganaProvider>
  );
}
