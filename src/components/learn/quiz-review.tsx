"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  RotateCcw,
  Target,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { saveQuestionBookmarkAction } from "@/lib/actions/quiz-player";
import {
  formatQuestionAnswerReadable,
  type ReadableAnswer,
} from "@/lib/utils/quiz-helpers";
import {
  FuriganaProvider,
  FuriganaToggle,
} from "@/components/shared/furigana-provider";
import { FuriganaText } from "@/components/shared/furigana-text";
import { RichFuriganaMarkdown } from "@/components/shared/rich-furigana-markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ReviewDetail {
  question_id: string;
  is_correct: boolean;
  points_earned: number;
  max_points: number;
  student_answer: unknown;
}

interface ReviewAnswer {
  question_id: string;
  correct_answer_json: unknown;
  explanation: string | null;
}

interface QuizReviewProps {
  classroomId: string;
  enableFurigana: boolean;
  backHref: string;
  assignmentTitle: string;
  score: number;
  maxScore: number;
  submittedAt: string | null;
  answersUnlocked: boolean;
  unlockAt: string | null;
  canRetake: boolean;
  onRetake?: () => void;
  onRetryWrongOnly?: (wrongQuestionIds: string[]) => void;
  questions: Array<{
    id: string;
    group_id: string | null;
    type: string;
    prompt: string;
    options_json: unknown;
    knowledge_tags?: string[];
  }>;
  groups: Array<{
    id: string;
    title: string | null;
    audio_transcript: string | null;
  }>;
  details: ReviewDetail[];
  reviewAnswers: ReviewAnswer[];
  bookmarkedNotes: Record<string, string>;
}

function ReadableAnswerDisplay({
  parsed,
  tone,
  correctPairsMap,
}: {
  parsed: ReadableAnswer;
  tone: "correct" | "wrong" | "neutral";
  correctPairsMap?: Map<string, string>;
}) {
  if (parsed.kind === "empty") {
    return <span className="italic text-muted-foreground/80">Chưa trả lời</span>;
  }

  if (parsed.kind === "text") {
    return (
      <span
        className={cn(
          "font-semibold leading-[2.2]",
          tone === "correct"
            ? "text-emerald-800 dark:text-emerald-300"
            : tone === "wrong"
              ? "text-rose-800 dark:text-rose-300"
              : "text-foreground"
        )}
      >
        <FuriganaText text={parsed.text} />
      </span>
    );
  }

  if (parsed.kind === "list") {
    return (
      <div className="flex flex-wrap items-center gap-1.5 mt-1">
        {parsed.items.map((item, idx) => (
          <span key={idx} className="inline-flex items-center gap-1.5">
            <span
              className={cn(
                "rounded-md border px-2 py-0.5 text-xs sm:text-sm font-medium leading-[2]",
                tone === "correct"
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-950"
                  : tone === "wrong"
                    ? "border-rose-500/40 bg-rose-500/15 text-rose-950"
                    : "border-border bg-card text-foreground"
              )}
            >
              <FuriganaText text={item} />
            </span>
            {idx < parsed.items.length - 1 && (
              <span className="text-xs font-bold text-muted-foreground/80">
                {parsed.separator.trim()}
              </span>
            )}
          </span>
        ))}
      </div>
    );
  }

  // Matching pairs
  return (
    <div className="flex flex-col gap-1.5 mt-1">
      {parsed.pairs.map((p) => {
        const expectedRight = correctPairsMap?.get(p.leftId);
        const pairOk = expectedRight ? expectedRight === p.rightId : tone === "correct";
        return (
          <div
            key={`${p.leftId}-${p.rightId}`}
            className={cn(
              "flex flex-wrap items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs sm:text-sm font-medium leading-[2]",
              tone === "correct" || (correctPairsMap && pairOk)
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-950"
                : "border-rose-500/40 bg-rose-500/15 text-rose-950"
            )}
          >
            <FuriganaText text={p.leftText} />
            <span className="opacity-60 font-bold">→</span>
            <FuriganaText text={p.rightText} />
            {correctPairsMap && (
              pairOk ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 ml-auto shrink-0" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-rose-600 ml-auto shrink-0" />
              )
            )}
          </div>
        );
      })}
    </div>
  );
}

export function QuizReview({
  classroomId,
  enableFurigana,
  backHref,
  assignmentTitle,
  score,
  maxScore,
  submittedAt,
  answersUnlocked,
  unlockAt,
  canRetake,
  onRetake,
  onRetryWrongOnly,
  questions,
  groups,
  details,
  reviewAnswers,
  bookmarkedNotes,
}: QuizReviewProps) {
  const [askOpenId, setAskOpenId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>(bookmarkedNotes);
  const [savedBookmarkIds, setSavedBookmarkIds] = useState<Set<string>>(
    () => new Set(Object.keys(bookmarkedNotes))
  );
  const [savingId, setSavingId] = useState<string | null>(null);

  const detailMap = useMemo(
    () => new Map(details.map((d) => [d.question_id, d])),
    [details]
  );
  const answerMap = useMemo(
    () => new Map(reviewAnswers.map((a) => [a.question_id, a])),
    [reviewAnswers]
  );

  const wrongQuestionIds = useMemo(
    () => details.filter((d) => !d.is_correct).map((d) => d.question_id),
    [details]
  );

  // Breakdown by knowledge_tags
  const tagBreakdown = useMemo(() => {
    const map = new Map<string, { correct: number; total: number }>();
    for (const q of questions) {
      const d = detailMap.get(q.id);
      if (!d) continue;
      const tags = q.knowledge_tags ?? [];
      for (const tag of tags) {
        const cur = map.get(tag) ?? { correct: 0, total: 0 };
        cur.total += 1;
        if (d.is_correct) cur.correct += 1;
        map.set(tag, cur);
      }
    }
    return Array.from(map.entries())
      .map(([tag, stat]) => ({
        tag,
        correct: stat.correct,
        total: stat.total,
        percent: stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0,
      }))
      .sort((a, b) => a.percent - b.percent);
  }, [questions, detailMap]);

  async function handleAskSensei(questionId: string) {
    setSavingId(questionId);
    try {
      const res = await saveQuestionBookmarkAction({
        classroomId,
        questionId,
        noteForTeacher: notes[questionId] ?? "",
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Đã gửi câu hỏi tới Sensei!");
      setSavedBookmarkIds((prev) => {
        const next = new Set(prev);
        next.add(questionId);
        return next;
      });
      setAskOpenId(null);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <FuriganaProvider enabled={enableFurigana}>
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href={backHref}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Kết quả bài làm</p>
              <h1 className="truncate font-bold text-foreground">
                {assignmentTitle}
              </h1>
            </div>
          </div>
          <FuriganaToggle />
        </div>

        {/* Summary Score Card */}
        <Card className="border-emerald-500/30 bg-emerald-500/10">
          <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs uppercase font-semibold tracking-wider text-emerald-700 dark:text-emerald-300">
                Điểm số đạt được
              </p>
              <p className="text-3xl font-bold text-foreground">
                {score}{" "}
                <span className="text-lg font-normal text-muted-foreground">
                  / {maxScore}
                </span>
              </p>
              {submittedAt && (
                <p className="text-xs text-muted-foreground">
                  Nộp lúc {new Date(submittedAt).toLocaleString("vi-VN")}
                </p>
              )}
            </div>

            {canRetake && (onRetake || onRetryWrongOnly) && (
              <div className="flex flex-wrap items-center gap-2">
                {wrongQuestionIds.length > 0 && onRetryWrongOnly && (
                  <Button
                    type="button"
                    onClick={() => onRetryWrongOnly(wrongQuestionIds)}
                    className="min-h-11 bg-amber-600 text-white hover:bg-amber-700"
                  >
                    <Target className="mr-2 h-4 w-4" />
                    Chỉ làm lại {wrongQuestionIds.length} câu sai
                  </Button>
                )}
                {onRetake && (
                  <Button
                    type="button"
                    variant={wrongQuestionIds.length > 0 && onRetryWrongOnly ? "outline" : "default"}
                    onClick={onRetake}
                    className={cn(
                      "min-h-11",
                      wrongQuestionIds.length > 0 && onRetryWrongOnly
                        ? "bg-card border-emerald-500/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/15"
                        : "bg-emerald-600 text-white hover:bg-emerald-700"
                    )}
                  >
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Làm lại toàn bài
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Knowledge-Tag Breakdown */}
        {answersUnlocked && tagBreakdown.length > 0 && (
          <Card className="border-border bg-card">
            <CardContent className="p-4 sm:p-5 space-y-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <BarChart3 className="h-4 w-4 text-indigo-600" />
                Phân tích kết quả theo nhóm kiến thức
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {tagBreakdown.map((item) => (
                  <div
                    key={item.tag}
                    className="rounded-lg border border-border/70 bg-muted/60 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="font-medium text-foreground">
                        {item.tag}
                      </span>
                      <span
                        className={cn(
                          "font-bold",
                          item.percent >= 80
                            ? "text-emerald-700 dark:text-emerald-300"
                            : item.percent >= 50
                              ? "text-amber-700 dark:text-amber-300"
                              : "text-rose-700 dark:text-rose-300"
                        )}
                      >
                        {item.correct}/{item.total} ({item.percent}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          item.percent >= 80
                            ? "bg-emerald-500"
                            : item.percent >= 50
                              ? "bg-amber-500"
                              : "bg-rose-500"
                        )}
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {!answersUnlocked ? (
          <Card className="border-amber-500/30 bg-amber-500/10">
            <CardContent className="py-10 text-center space-y-2">
              <Clock className="h-9 w-9 mx-auto text-amber-600" />
              <p className="font-semibold text-amber-950">
                Đã nộp bài thành công — Đáp án đang được ẩn
              </p>
              <p className="text-sm text-amber-900 dark:text-amber-300/80">
                {unlockAt
                  ? `Đáp án và lời giải chi tiết sẽ tự động mở lúc ${new Date(
                      unlockAt
                    ).toLocaleString("vi-VN")}.`
                  : "Giáo viên sẽ mở đáp án sau hạn nộp bài."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {/* Unlocked Audio Transcripts */}
            {groups
              .filter((g) => g.audio_transcript)
              .map((g) => (
                <Card key={g.id} className="border-border bg-card">
                  <CardContent className="p-4 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Transcript: {g.title || "Bài nghe"}
                    </p>
                    <RichFuriganaMarkdown markdown={g.audio_transcript!} />
                  </CardContent>
                </Card>
              ))}

            {questions.map((q, idx) => {
              const d = detailMap.get(q.id);
              const ans = answerMap.get(q.id);
              const isCorrect = Boolean(d?.is_correct);
              const hasAsked = savedBookmarkIds.has(q.id);

              const readableStudent = formatQuestionAnswerReadable(
                q,
                d?.student_answer
              );
              const readableCorrect = ans
                ? formatQuestionAnswerReadable(q, ans.correct_answer_json)
                : null;

              const correctPairsMap =
                q.type === "matching" &&
                readableCorrect?.kind === "pairs"
                  ? new Map(
                      readableCorrect.pairs.map((p) => [p.leftId, p.rightId])
                    )
                  : undefined;

              return (
                <Card
                  key={q.id}
                  className={cn(
                    "bg-card border",
                    isCorrect ? "border-emerald-500/30" : "border-rose-500/30"
                  )}
                >
                  <CardContent className="p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          className={
                            isCorrect
                              ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/20"
                              : "bg-rose-500/15 text-rose-800 dark:text-rose-300 hover:bg-rose-500/20"
                          }
                        >
                          {isCorrect ? (
                            <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                          ) : (
                            <XCircle className="mr-1 h-3.5 w-3.5" />
                          )}
                          Câu {idx + 1} ({d?.points_earned ?? 0}/{d?.max_points ?? 1}đ)
                        </Badge>
                        {(q.knowledge_tags ?? []).map((tag) => (
                          <Badge
                            key={tag}
                            variant="outline"
                            className="text-[11px] text-muted-foreground"
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setAskOpenId(askOpenId === q.id ? null : q.id)
                        }
                        className={cn(
                          "min-h-9 text-xs",
                          hasAsked
                            ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                            : "text-muted-foreground"
                        )}
                      >
                        <HelpCircle className="mr-1.5 h-3.5 w-3.5" />
                        {hasAsked ? "Đã gửi Sensei" : "Hỏi Sensei"}
                      </Button>
                    </div>

                    <div className="text-base text-foreground leading-[2.45]">
                      <FuriganaText text={q.prompt} />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm">
                      <div
                        className={cn(
                          "rounded-lg border p-3 space-y-1",
                          isCorrect
                            ? "bg-emerald-500/10 border-emerald-500/30"
                            : "bg-rose-500/10 border-rose-500/30"
                        )}
                      >
                        <p className="text-xs font-medium text-muted-foreground">
                          Bạn đã chọn:
                        </p>
                        <ReadableAnswerDisplay
                          parsed={readableStudent}
                          tone={isCorrect ? "correct" : "wrong"}
                          correctPairsMap={correctPairsMap}
                        />
                      </div>

                      {readableCorrect && (
                        <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3 space-y-1">
                          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                            Đáp án đúng:
                          </p>
                          <ReadableAnswerDisplay
                            parsed={readableCorrect}
                            tone="correct"
                          />
                        </div>
                      )}
                    </div>

                    {ans?.explanation && (
                      <div className="rounded-lg bg-muted/50 border border-border p-3 text-sm text-foreground/90 leading-[2.2]">
                        <span className="font-semibold text-foreground">
                          Giải thích:{" "}
                        </span>
                        <FuriganaText text={ans.explanation} />
                      </div>
                    )}

                    {askOpenId === q.id && (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 space-y-2">
                        <Textarea
                          rows={2}
                          value={notes[q.id] ?? ""}
                          onChange={(e) =>
                            setNotes((prev) => ({
                              ...prev,
                              [q.id]: e.target.value,
                            }))
                          }
                          placeholder="VD: Em chưa hiểu sao không dùng trợ từ に ở câu này..."
                          className="bg-card"
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setAskOpenId(null)}
                          >
                            Hủy
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={savingId === q.id}
                            onClick={() => void handleAskSensei(q.id)}
                            className="bg-amber-600 text-white hover:bg-amber-700"
                          >
                            {savingId === q.id && (
                              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                            )}
                            Gửi câu hỏi
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </FuriganaProvider>
  );
}
