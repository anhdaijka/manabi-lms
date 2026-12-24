"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  Play,
  RotateCcw,
  Star,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { reviewMistakeAnswerAction } from "@/lib/actions/mistakes";
import { aggregateWeakTopics } from "@/lib/grading/mistake-engine";
import {
  assignMatchPair,
  formatQuestionAnswerReadable,
  getQuestionCompletionState,
  MATCH_PAIR_PALETTE,
  unpairMatch,
  unpairMatchByRight,
} from "@/lib/utils/quiz-helpers";
import type { StudentAnswerValue } from "@/lib/schemas/contracts";
import {
  FuriganaProvider,
  FuriganaToggle,
} from "@/components/shared/furigana-provider";
import { FuriganaText } from "@/components/shared/furigana-text";
import { RichFuriganaMarkdown } from "@/components/shared/rich-furigana-markdown";
import { AudioPlayer } from "@/components/shared/audio-player";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface MistakeQuestionItem {
  mistake_id: string;
  classroom_id: string;
  classroom_name: string;
  question_id: string;
  wrong_count: number;
  consecutive_correct: number;
  last_reviewed_at?: string | null;
  type:
    | "single_choice"
    | "multi_choice"
    | "true_false"
    | "fill_blank"
    | "ordering"
    | "matching";
  prompt: string;
  options_json: unknown;
  knowledge_tags: string[];
  group_title?: string | null;
  group_passage?: string | null;
  group_audio_url?: string | null;
  group_image_url?: string | null;
}

interface MistakesClientProps {
  classrooms: Array<{ id: string; name: string }>;
  initialClassroomId: string;
  masteredCount: number;
  masteredByClassroom?: Record<string, number>;
  currentStreak?: number;
  longestStreak?: number;
  mistakes: MistakeQuestionItem[];
}

const COOLDOWN_MS = 30 * 60 * 1000;

function getCooldownMinutesLeft(
  item: MistakeQuestionItem,
  nowMs: number | null
): number {
  if (!nowMs || item.consecutive_correct < 1 || !item.last_reviewed_at) {
    return 0;
  }
  const reviewedAt = new Date(item.last_reviewed_at).getTime();
  const remainingMs = reviewedAt + COOLDOWN_MS - nowMs;
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / 60000);
}

export function MistakesClient({
  classrooms,
  initialClassroomId,
  masteredCount,
  masteredByClassroom,
  currentStreak = 0,
  longestStreak = 0,
  mistakes,
}: MistakesClientProps) {
  const router = useRouter();
  const [selectedClassroom, setSelectedClassroom] =
    useState(initialClassroomId);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const initTimer = window.setTimeout(() => setNowMs(Date.now()), 0);
    const interval = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, []);

  // Active review session
  const [sessionQueue, setSessionQueue] = useState<MistakeQuestionItem[]>([]);
  const [sessionIdx, setSessionIdx] = useState(0);
  const [sessionLabel, setSessionLabel] = useState("");
  const [answer, setAnswer] = useState<StudentAnswerValue | null>(null);
  const [activeMatch, setActiveMatch] = useState<{
    side: "left" | "right";
    id: string;
  } | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    consecutiveCorrect: number;
    isMastered: boolean;
    cooldownSkipped: boolean;
    correctAnswer: unknown;
    explanation: string | null;
  } | null>(null);

  const filteredMistakes = useMemo(
    () =>
      selectedClassroom === "all"
        ? mistakes
        : mistakes.filter((m) => m.classroom_id === selectedClassroom),
    [mistakes, selectedClassroom]
  );

  const displayMasteredCount =
    selectedClassroom === "all"
      ? masteredCount
      : (masteredByClassroom?.[selectedClassroom] ?? 0);

  const weakTopics = useMemo(
    () => aggregateWeakTopics(filteredMistakes),
    [filteredMistakes]
  );

  const readyCount = useMemo(() => {
    return filteredMistakes.filter(
      (m) => getCooldownMinutesLeft(m, nowMs) === 0
    ).length;
  }, [filteredMistakes, nowMs]);

  const cooldownCount = filteredMistakes.length - readyCount;
  const activeItem = sessionQueue[sessionIdx] ?? null;

  function startSession(list: MistakeQuestionItem[], label: string) {
    if (list.length === 0) {
      toast.info("Không có câu hỏi nào trong chủ đề này.");
      return;
    }
    setSessionQueue(list.slice(0, 10));
    setSessionIdx(0);
    setSessionLabel(label);
    setAnswer(null);
    setActiveMatch(null);
    setFeedback(null);
  }

  async function handleCheck() {
    if (!activeItem) return;
    const state = getQuestionCompletionState(activeItem, answer);
    if (state === "empty") {
      toast.error("Hãy chọn hoặc nhập đáp án trước.");
      return;
    }
    if (state === "partial") {
      toast.info("Hãy hoàn thành đầy đủ các cặp nối / vị trí trước khi kiểm tra.");
      return;
    }
    setIsChecking(true);
    try {
      const res = await reviewMistakeAnswerAction({
        mistakeId: activeItem.mistake_id,
        studentAnswer: answer!,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setFeedback({
        isCorrect: res.data.isCorrect,
        consecutiveCorrect: res.data.consecutiveCorrect,
        isMastered: res.data.isMastered,
        cooldownSkipped: res.data.cooldownSkipped,
        correctAnswer: res.data.correctAnswer,
        explanation: res.data.explanation,
      });
      if (res.data.isMastered) {
        toast.success("Xuất sắc! Bạn đã làm chủ (Mastered) câu này 🎉");
      }
    } finally {
      setIsChecking(false);
    }
  }

  function handleNext() {
    if (sessionIdx + 1 >= sessionQueue.length) {
      setSessionQueue([]);
      setFeedback(null);
      setAnswer(null);
      setActiveMatch(null);
      toast.success("Đã hoàn thành phiên ôn tập lỗi sai!");
      router.refresh();
      return;
    }
    setSessionIdx((i) => i + 1);
    setAnswer(null);
    setActiveMatch(null);
    setFeedback(null);
  }

  const readableCorrect =
    activeItem && feedback && !feedback.isCorrect
      ? formatQuestionAnswerReadable(activeItem, feedback.correctAnswer)
      : null;

  return (
    <FuriganaProvider enabled>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Sổ tay lỗi sai thông minh
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Câu sai chỉ thoát khỏi sổ khi làm đúng{" "}
              <strong>2 lần liên tiếp</strong> (lần 2 cách lần 1 ít nhất 30
              phút).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Lọc theo lớp học"
              value={selectedClassroom}
              onChange={(e) => setSelectedClassroom(e.target.value)}
              className="min-h-10 rounded-lg border border-border bg-card px-3 text-sm"
            >
              <option value="all">Tất cả lớp</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <FuriganaToggle />
          </div>
        </div>

        {/* Active Review Session */}
        {activeItem ? (
          <Card className="bg-card border-emerald-500/30 shadow-sm">
            <CardHeader className="border-b border-border/70 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    {sessionLabel} • Câu {sessionIdx + 1}/{sessionQueue.length}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {activeItem.classroom_name} • Đã sai{" "}
                    <strong>{activeItem.wrong_count}</strong> lần • Chuỗi đúng:{" "}
                    <strong>{activeItem.consecutive_correct}/2</strong>
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {answer !== null && !feedback && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setAnswer(null);
                        setActiveMatch(null);
                      }}
                      className="min-h-9"
                    >
                      <RotateCcw className="mr-1 h-3.5 w-3.5" />
                      Làm lại câu
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSessionQueue([]);
                      setFeedback(null);
                      setAnswer(null);
                      router.refresh();
                    }}
                  >
                    Kết thúc phiên
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-5 space-y-4">
              {/* Reading / Listening Group Context */}
              {(activeItem.group_passage ||
                activeItem.group_audio_url ||
                activeItem.group_image_url) && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-3">
                  {activeItem.group_title && (
                    <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                      {activeItem.group_title}
                    </p>
                  )}
                  {activeItem.group_audio_url && (
                    <AudioPlayer src={activeItem.group_audio_url} />
                  )}
                  {activeItem.group_image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={activeItem.group_image_url}
                      alt={activeItem.group_title || "Hình minh họa"}
                      className="w-full max-h-64 rounded-lg border border-border bg-card object-contain"
                    />
                  )}
                  {activeItem.group_passage && (
                    <div className="rounded-lg border border-border bg-card p-3.5 max-h-56 overflow-y-auto leading-[2.45]">
                      <RichFuriganaMarkdown markdown={activeItem.group_passage} />
                    </div>
                  )}
                </div>
              )}

              <div className="text-lg text-foreground leading-[2.45]">
                <FuriganaText text={activeItem.prompt} />
              </div>

              {/* 1. Single Choice (A/B/C/D badges) */}
              {activeItem.type === "single_choice" &&
                Array.isArray(activeItem.options_json) && (
                  <div className="grid grid-cols-1 gap-2">
                    {(
                      activeItem.options_json as Array<{
                        id: string;
                        text: string;
                      }>
                    ).map((opt, idx) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => setAnswer(opt.id)}
                        className={cn(
                          "flex items-center gap-3 rounded-xl border p-3.5 text-left min-h-11 leading-[2.3]",
                          answer === opt.id
                            ? "border-emerald-600 bg-emerald-500/10"
                            : "border-border bg-card hover:bg-muted/70"
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                            answer === opt.id
                              ? "bg-emerald-600 text-white"
                              : "bg-muted text-foreground/90"
                          )}
                        >
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <FuriganaText text={opt.text} />
                      </button>
                    ))}
                  </div>
                )}

              {/* 2. Multi Choice */}
              {activeItem.type === "multi_choice" &&
                Array.isArray(activeItem.options_json) && (
                  <div className="grid grid-cols-1 gap-2">
                    {(
                      activeItem.options_json as Array<{
                        id: string;
                        text: string;
                      }>
                    ).map((opt) => {
                      const selectedArr = Array.isArray(answer) ? answer : [];
                      const selected = selectedArr.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={Boolean(feedback)}
                          onClick={() =>
                            setAnswer(
                              selected
                                ? selectedArr.filter((id) => id !== opt.id)
                                : [...selectedArr, opt.id]
                            )
                          }
                          className={cn(
                            "flex items-center gap-3 rounded-xl border p-3.5 text-left min-h-11 leading-[2.3]",
                            selected
                              ? "border-emerald-600 bg-emerald-500/10"
                              : "border-border bg-card hover:bg-muted/70"
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs font-bold",
                              selected
                                ? "border-emerald-600 bg-emerald-600 text-white"
                                : "border-border bg-card"
                            )}
                          >
                            {selected ? "✓" : ""}
                          </span>
                          <FuriganaText text={opt.text} />
                        </button>
                      );
                    })}
                  </div>
                )}

              {/* 3. True / False */}
              {activeItem.type === "true_false" && (
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { value: true, label: "Đúng (○)" },
                    { value: false, label: "Sai (×)" },
                  ].map((item) => (
                    <button
                      key={String(item.value)}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => setAnswer(item.value)}
                      className={cn(
                        "min-h-12 rounded-xl border font-semibold",
                        answer === item.value
                          ? item.value
                            ? "border-emerald-600 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                            : "border-rose-500 bg-rose-500/10 text-rose-800 dark:text-rose-300"
                          : "border-border bg-card hover:bg-muted/70"
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}

              {/* 4. Fill Blank */}
              {activeItem.type === "fill_blank" && (
                <Input
                  value={typeof answer === "string" ? answer : ""}
                  disabled={Boolean(feedback)}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Nhập câu trả lời của bạn..."
                  className="min-h-12 text-base"
                />
              )}

              {/* 5. Ordering */}
              {activeItem.type === "ordering" &&
                (() => {
                  const opts =
                    activeItem.options_json &&
                    !Array.isArray(activeItem.options_json)
                      ? (activeItem.options_json as {
                          items?: Array<{ id: string; text: string }>;
                          star_position_index?: number;
                        })
                      : {};
                  const items = opts.items ?? [];
                  const selectedIds = Array.isArray(answer) ? answer : [];
                  const itemMap = new Map(items.map((i) => [i.id, i.text]));

                  return (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {items.map((_, slotIdx) => {
                          const pickedId = selectedIds[slotIdx];
                          const isStar = opts.star_position_index === slotIdx;
                          return (
                            <button
                              key={slotIdx}
                              type="button"
                              disabled={Boolean(feedback)}
                              onClick={() => {
                                if (!pickedId) return;
                                setAnswer(
                                  selectedIds.filter((id) => id !== pickedId)
                                );
                              }}
                              className={cn(
                                "min-h-12 rounded-xl border-2 border-dashed px-3 py-2 text-sm flex flex-col items-center justify-center leading-[2.2]",
                                pickedId
                                  ? "border-solid border-emerald-500 bg-emerald-500/10 text-emerald-950"
                                  : isStar
                                    ? "border-amber-400 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                    : "border-border bg-muted/50 text-muted-foreground/80"
                              )}
                            >
                              {isStar && !pickedId && (
                                <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-400" />
                              )}
                              {pickedId ? (
                                <FuriganaText
                                  text={itemMap.get(pickedId) ?? pickedId}
                                />
                              ) : (
                                <span className="text-xs">Ô {slotIdx + 1}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {items.map((item) => {
                          const used = selectedIds.includes(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              disabled={used || Boolean(feedback)}
                              onClick={() =>
                                setAnswer([...selectedIds, item.id])
                              }
                              className={cn(
                                "min-h-11 rounded-lg border px-3.5 py-2 text-sm font-medium leading-[2.2]",
                                used
                                  ? "border-border/70 bg-muted text-slate-300"
                                  : "border-border bg-card text-foreground hover:border-emerald-400"
                              )}
                            >
                              <FuriganaText text={item.text} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

              {/* 6. Matching (Multi-color 1-to-1) */}
              {activeItem.type === "matching" &&
                (() => {
                  const opts =
                    activeItem.options_json &&
                    !Array.isArray(activeItem.options_json)
                      ? (activeItem.options_json as {
                          left_items?: Array<{ id: string; text: string }>;
                          right_items?: Array<{ id: string; text: string }>;
                        })
                      : {};
                  const leftItems = opts.left_items ?? [];
                  const rightItems = opts.right_items ?? [];
                  const pairs =
                    answer &&
                    typeof answer === "object" &&
                    !Array.isArray(answer)
                      ? (answer as Record<string, string>)
                      : {};

                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-2">
                        {leftItems.map((l, idx) => {
                          const isActive =
                            activeMatch?.side === "left" &&
                            activeMatch.id === l.id;
                          const pairedRight = pairs[l.id];
                          const style = pairedRight
                            ? MATCH_PAIR_PALETTE[idx % MATCH_PAIR_PALETTE.length]
                            : null;
                          return (
                            <div key={l.id} className="flex items-stretch gap-1.5">
                              <button
                                type="button"
                                disabled={Boolean(feedback)}
                                onClick={() => {
                                  if (activeMatch?.side === "right") {
                                    setAnswer(
                                      assignMatchPair(pairs, l.id, activeMatch.id)
                                    );
                                    setActiveMatch(null);
                                  } else {
                                    setActiveMatch(
                                      isActive ? null : { side: "left", id: l.id }
                                    );
                                  }
                                }}
                                className={cn(
                                  "flex-1 min-h-12 rounded-xl border-2 px-3 py-2 text-left text-sm flex items-center justify-between gap-2 leading-[2.2]",
                                  isActive
                                    ? "border-slate-900 bg-muted/50 ring-2 ring-slate-400"
                                    : style
                                      ? style.cardClass
                                      : "border-border bg-card hover:bg-muted/70"
                                )}
                              >
                                <span>
                                  <span className="font-bold mr-1.5 opacity-70">
                                    {idx + 1}.
                                  </span>
                                  <FuriganaText text={l.text} />
                                </span>
                                {style && (
                                  <span
                                    className={cn(
                                      "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[11px] font-bold",
                                      style.badgeClass
                                    )}
                                  >
                                    #{idx + 1}
                                  </span>
                                )}
                              </button>
                              {pairedRight && !feedback && (
                                <button
                                  type="button"
                                  aria-label={`Gỡ cặp ${idx + 1}`}
                                  onClick={() => {
                                    setAnswer(unpairMatch(pairs, l.id));
                                    setActiveMatch(null);
                                  }}
                                  className="inline-flex w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground/80 hover:bg-rose-500/15 hover:text-rose-600"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      <div className="space-y-2">
                        {rightItems.map((r) => {
                          const isActive =
                            activeMatch?.side === "right" &&
                            activeMatch.id === r.id;
                          const matchedLeftId = Object.keys(pairs).find(
                            (k) => pairs[k] === r.id
                          );
                          const matchedIdx = matchedLeftId
                            ? leftItems.findIndex((i) => i.id === matchedLeftId)
                            : -1;
                          const style =
                            matchedIdx >= 0
                              ? MATCH_PAIR_PALETTE[
                                  matchedIdx % MATCH_PAIR_PALETTE.length
                                ]
                              : null;
                          return (
                            <div key={r.id} className="flex items-stretch gap-1.5">
                              <button
                                type="button"
                                disabled={Boolean(feedback)}
                                onClick={() => {
                                  if (activeMatch?.side === "left") {
                                    setAnswer(
                                      assignMatchPair(pairs, activeMatch.id, r.id)
                                    );
                                    setActiveMatch(null);
                                  } else {
                                    setActiveMatch(
                                      isActive ? null : { side: "right", id: r.id }
                                    );
                                  }
                                }}
                                className={cn(
                                  "flex-1 min-h-12 rounded-xl border-2 px-3 py-2 text-left text-sm flex items-center justify-between gap-2 leading-[2.2]",
                                  isActive
                                    ? "border-slate-900 bg-muted/50 ring-2 ring-slate-400"
                                    : style
                                      ? style.cardClass
                                      : "border-border bg-card hover:bg-muted/70"
                                )}
                              >
                                <FuriganaText text={r.text} />
                                {style && (
                                  <span
                                    className={cn(
                                      "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[11px] font-bold",
                                      style.badgeClass
                                    )}
                                  >
                                    #{matchedIdx + 1}
                                  </span>
                                )}
                              </button>
                              {matchedLeftId && !feedback && (
                                <button
                                  type="button"
                                  aria-label="Gỡ cặp nối"
                                  onClick={() => {
                                    setAnswer(unpairMatchByRight(pairs, r.id));
                                    setActiveMatch(null);
                                  }}
                                  className="inline-flex w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground/80 hover:bg-rose-500/15 hover:text-rose-600"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

              {/* Feedback */}
              {feedback ? (
                <div className="space-y-3 pt-2 border-t border-border/70">
                  <div
                    className={cn(
                      "rounded-xl border p-4 text-sm space-y-2",
                      feedback.isCorrect
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-300"
                        : "border-rose-500/30 bg-rose-500/10 text-rose-900 dark:text-rose-300"
                    )}
                  >
                    <p className="font-semibold flex items-center gap-1.5">
                      {feedback.isCorrect ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          Chính xác! (Chuỗi đúng: {feedback.consecutiveCorrect}/2)
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4 text-rose-600" />
                          Chưa đúng — chuỗi đúng đặt lại 0/2
                        </>
                      )}
                    </p>
                    {feedback.cooldownSkipped && (
                      <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-md px-2.5 py-1.5">
                        Bạn vừa ôn câu này trong vòng 30 phút nên chưa cộng thêm
                        lượt thứ 2/2. Hãy quay lại sau nhé!
                      </p>
                    )}
                    {readableCorrect && readableCorrect.kind !== "empty" && (
                      <div className="rounded-lg border border-emerald-500/30 bg-card px-3 py-2 text-foreground">
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          Đáp án đúng:{" "}
                        </span>
                        {readableCorrect.kind === "text" && (
                          <span className="font-semibold">
                            <FuriganaText text={readableCorrect.text} />
                          </span>
                        )}
                        {readableCorrect.kind === "list" && (
                          <span className="font-semibold">
                            {readableCorrect.items.map((item, i) => (
                              <span key={i}>
                                <FuriganaText text={item} />
                                {i < readableCorrect.items.length - 1
                                  ? readableCorrect.separator
                                  : ""}
                              </span>
                            ))}
                          </span>
                        )}
                        {readableCorrect.kind === "pairs" && (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {readableCorrect.pairs.map((p) => (
                              <Badge
                                key={p.leftId}
                                className="bg-emerald-500/10 text-emerald-900 dark:text-emerald-300 border border-emerald-500/30"
                              >
                                <FuriganaText text={p.leftText} /> →{" "}
                                <FuriganaText text={p.rightText} />
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {feedback.explanation && (
                      <p className="text-foreground/90 leading-[2.2]">
                        <span className="font-semibold">Giải thích: </span>
                        <FuriganaText text={feedback.explanation} />
                      </p>
                    )}
                  </div>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      onClick={handleNext}
                      className="min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      {sessionIdx + 1 >= sessionQueue.length
                        ? "Hoàn thành phiên ôn"
                        : "Câu tiếp theo →"}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-end pt-2">
                  <Button
                    type="button"
                    disabled={isChecking}
                    onClick={() => void handleCheck()}
                    className="min-h-11 px-6 bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    {isChecking && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Kiểm tra đáp án
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Summary KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Card className="bg-card border-rose-500/30">
                <CardContent className="p-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Câu sai chưa khắc phục
                    </p>
                    <p className="text-3xl font-bold text-rose-600 mt-1">
                      {filteredMistakes.length}
                    </p>
                    {cooldownCount > 0 && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5 flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {cooldownCount} đang chờ cooldown 30p
                      </p>
                    )}
                  </div>
                  <AlertCircle className="h-8 w-8 text-rose-500" />
                </CardContent>
              </Card>
              <Card className="bg-card border-emerald-500/30">
                <CardContent className="p-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Câu đã làm chủ (Mastered)
                    </p>
                    <p className="text-3xl font-bold text-emerald-600 mt-1">
                      {displayMasteredCount}
                    </p>
                  </div>
                  <Trophy className="h-8 w-8 text-emerald-500" />
                </CardContent>
              </Card>
              <Card className="bg-card border-amber-500/30">
                <CardContent className="p-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Chuỗi ngày học (Streak)
                    </p>
                    <p className="text-3xl font-bold text-amber-600 mt-1">
                      {currentStreak} ngày
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Kỷ lục: {longestStreak} ngày
                    </p>
                  </div>
                  <Flame className="h-8 w-8 text-amber-500" />
                </CardContent>
              </Card>
            </div>

            {filteredMistakes.length === 0 ? (
              <Card className="border-dashed border-border bg-card">
                <CardContent className="py-14 text-center space-y-2">
                  <CheckCircle2 className="h-10 w-10 mx-auto text-emerald-500" />
                  <p className="font-semibold text-foreground">
                    Không có câu lỗi sai nào cần ôn!
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Khi bạn làm sai câu nào trong bài Quiz (đã mở đáp án), câu đó
                    sẽ tự động được gom vào đây.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    onClick={() => {
                      const readyList = filteredMistakes.filter(
                        (m) => getCooldownMinutesLeft(m, nowMs) === 0
                      );
                      startSession(
                        readyList.length > 0 ? readyList : filteredMistakes,
                        "Luyện 10 câu hay sai nhất"
                      );
                    }}
                    className="min-h-12 px-6 bg-emerald-600 text-white hover:bg-emerald-700 font-semibold"
                  >
                    <Play className="mr-2 h-4 w-4" />
                    Luyện ngay{" "}
                    {Math.min(
                      10,
                      readyCount > 0 ? readyCount : filteredMistakes.length
                    )}{" "}
                    câu sẵn sàng
                  </Button>
                  {cooldownCount > 0 && (
                    <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 px-3 py-1.5 text-xs">
                      <Clock className="mr-1.5 h-3.5 w-3.5" />
                      {cooldownCount} câu đang chờ cooldown để tính điểm 2/2
                    </Badge>
                  )}
                </div>

                {/* Weak Topics Map */}
                <Card className="bg-card border-border">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">
                      Bản đồ Điểm yếu theo Chủ đề
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {weakTopics.map((topic) => {
                      const topicItems = filteredMistakes.filter((m) =>
                        topic.tag === "Chưa gắn nhãn"
                          ? m.knowledge_tags.length === 0
                          : m.knowledge_tags.includes(topic.tag)
                      );
                      const minCooldown = topicItems.reduce((min, item) => {
                        const left = getCooldownMinutesLeft(item, nowMs);
                        return left > 0 && (min === 0 || left < min)
                          ? left
                          : min;
                      }, 0);
                      const topicReady = topicItems.filter(
                        (m) => getCooldownMinutesLeft(m, nowMs) === 0
                      ).length;

                      return (
                        <div
                          key={topic.tag}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-border bg-muted/60 px-4 py-3"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-sm text-foreground">
                                {topic.tag}
                              </p>
                              {topicReady === 0 && minCooldown > 0 && (
                                <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[11px]">
                                  <Clock className="mr-1 h-3 w-3" />
                                  Chờ ôn lại sau {minCooldown} phút
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {topic.activeMistakeCount} câu cần ôn ({topicReady}{" "}
                              sẵn sàng) • Tổng {topic.totalWrongCount} lần sai
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              startSession(topicItems, `Ôn chủ đề: ${topic.tag}`)
                            }
                            className="min-h-10 bg-card border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
                          >
                            Ôn chủ đề này →
                          </Button>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              </>
            )}
          </>
        )}
      </div>
    </FuriganaProvider>
  );
}
