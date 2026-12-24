"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Flag,
  Grid,
  LayoutList,
  Loader2,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Star,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  checkPracticeQuestionAction,
  resetQuizDraftAction,
  saveQuizDraftAction,
  submitQuizAction,
} from "@/lib/actions/quiz-player";
import {
  assignMatchPair,
  getQuestionCompletionState,
  MATCH_PAIR_PALETTE,
  unpairMatch,
  unpairMatchByRight,
} from "@/lib/utils/quiz-helpers";
import type { StudentAnswerValue } from "@/lib/schemas/contracts";
import {
  FuriganaProvider,
  FuriganaToggle,
  useFurigana,
} from "@/components/shared/furigana-provider";
import { FuriganaText } from "@/components/shared/furigana-text";
import { RichFuriganaMarkdown } from "@/components/shared/rich-furigana-markdown";
import { AudioPlayer } from "@/components/shared/audio-player";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export interface StudentQuizGroup {
  id: string;
  title: string | null;
  passage_text: string | null;
  audio_url: string | null;
  resolved_audio_url?: string | null;
  image_url: string | null;
  resolved_image_url?: string | null;
  sort_order: number;
}

export interface StudentQuizQuestion {
  id: string;
  group_id: string | null;
  type:
    | "single_choice"
    | "multi_choice"
    | "true_false"
    | "fill_blank"
    | "ordering"
    | "matching";
  prompt: string;
  options_json: unknown;
  points: number;
  knowledge_tags: string[];
  sort_order: number;
  resolved_image_url?: string | null;
  resolved_audio_url?: string | null;
}

interface QuizPlayerProps {
  classroomId: string;
  lessonId: string;
  studentId: string;
  enableFurigana: boolean;
  backHref: string;
  assignment: {
    id: string;
    title: string;
    instructions: string | null;
    quiz_mode: "practice" | "homework" | "exam";
    time_limit_minutes: number;
    max_attempts: number;
    max_practice_checks?: number;
    max_score: number;
  };
  groups: StudentQuizGroup[];
  questions: StudentQuizQuestion[];
  initialDraftAnswers?: Record<string, StudentAnswerValue>;
  draftStartedAt?: string | null;
  /** Khi luyện lại riêng các câu sai: chỉ hiển thị các câu này, nhưng vẫn giữ đáp án đúng cũ để nộp trọn bài */
  retryOnlyQuestionIds?: string[];
  skipLocalDraftRestore?: boolean;
  onSubmitted?: () => void;
}

function formatCountdown(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function QuizPlayer(props: QuizPlayerProps) {
  return (
    <FuriganaProvider enabled={props.enableFurigana}>
      <QuizPlayerInner {...props} />
    </FuriganaProvider>
  );
}

function QuizPlayerInner({
  classroomId,
  lessonId,
  studentId,
  backHref,
  assignment,
  groups,
  questions,
  initialDraftAnswers = {},
  draftStartedAt = null,
  retryOnlyQuestionIds,
  skipLocalDraftRestore = false,
  onSubmitted,
}: QuizPlayerProps) {
  const router = useRouter();
  const { toggleFurigana } = useFurigana();

  const isWrongOnlyMode = Boolean(
    retryOnlyQuestionIds && retryOnlyQuestionIds.length > 0
  );
  const visibleQuestions = useMemo(() => {
    if (!retryOnlyQuestionIds || retryOnlyQuestionIds.length === 0) {
      return questions;
    }
    const idSet = new Set(retryOnlyQuestionIds);
    return questions.filter((q) => idSet.has(q.id));
  }, [questions, retryOnlyQuestionIds]);

  const draftKey = `manabi_draft_${classroomId}_${assignment.id}_${studentId}`;
  const checksKey = `${draftKey}_checks`;
  const startedKey = `${draftKey}_started`;

  const maxChecks =
    assignment.quiz_mode === "practice"
      ? (assignment.max_practice_checks ?? 3)
      : 0;

  const [answers, setAnswers] =
    useState<Record<string, StudentAnswerValue>>(initialDraftAnswers);
  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);
  const [gridOpen, setGridOpen] = useState(false);
  const [gridFilter, setGridFilter] = useState<
    "all" | "empty" | "partial" | "flagged"
  >("all");
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [drawerOpenByGroup, setDrawerOpenByGroup] = useState<
    Record<string, boolean>
  >({});

  // View Mode: list vs single-question/group focus mode
  const [viewMode, setViewMode] = useState<"list" | "focus">("list");
  const [focusSectionIdx, setFocusSectionIdx] = useState(0);

  // Practice mode instant check + anti-abuse budget
  const [practiceResults, setPracticeResults] = useState<
    Record<string, { isCorrect: boolean; hint: string | null } | undefined>
  >({});
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [checksUsed, setChecksUsed] = useState(0);
  const checksRemaining = Math.max(0, maxChecks - checksUsed);

  // Matching active selection (supports both left→right and right→left)
  const [activeMatch, setActiveMatch] = useState<
    Record<string, { side: "left" | "right"; id: string } | null>
  >({});

  // Guard so persistence effects NEVER wipe saved draft/checks before hydration completes
  const draftHydratedRef = useRef(false);
  const totalLimitSec = assignment.time_limit_minutes * 60;
  const [remainingSec, setRemainingSec] = useState<number | null>(
    totalLimitSec > 0 ? totalLimitSec : null
  );

  // Load LocalStorage draft + checks budget + started_at on mount (deferred to avoid synchronous setState in effect)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        if (!skipLocalDraftRestore && !isWrongOnlyMode) {
          const stored = window.localStorage.getItem(draftKey);
          if (stored) {
            const parsed = JSON.parse(stored) as Record<
              string,
              StudentAnswerValue
            >;
            if (parsed && typeof parsed === "object" && Object.keys(parsed).length > 0) {
              setAnswers((prev) => ({ ...prev, ...parsed }));
            }
          }
          const storedChecks = window.localStorage.getItem(checksKey);
          if (storedChecks) {
            const num = Number.parseInt(storedChecks, 10);
            if (Number.isFinite(num) && num >= 0) setChecksUsed(num);
          }
        }

        if (totalLimitSec > 0) {
          let startMs = draftStartedAt ? new Date(draftStartedAt).getTime() : NaN;
          if (!Number.isFinite(startMs) && !skipLocalDraftRestore) {
            const savedStart = window.localStorage.getItem(startedKey);
            if (savedStart) startMs = Number.parseInt(savedStart, 10);
          }
          if (!Number.isFinite(startMs)) {
            startMs = Date.now();
            try {
              window.localStorage.setItem(startedKey, String(startMs));
            } catch {
              // ignore
            }
          }
          const elapsedSec = Math.floor((Date.now() - startMs) / 1000);
          setRemainingSec(Math.max(0, totalLimitSec - elapsedSec));
        }
      } catch {
        // ignore corrupted draft
      } finally {
        draftHydratedRef.current = true;
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [draftKey, checksKey, startedKey, skipLocalDraftRestore, isWrongOnlyMode, totalLimitSec, draftStartedAt]);

  // Auto-save draft to LocalStorage + debounce 10s sync to DB
  useEffect(() => {
    if (!draftHydratedRef.current || isWrongOnlyMode) return;
    try {
      window.localStorage.setItem(draftKey, JSON.stringify(answers));
    } catch {
      // ignore quota error
    }

    const timer = window.setTimeout(() => {
      if (Object.keys(answers).length === 0) return;
      void saveQuizDraftAction({
        classroomId,
        assignmentId: assignment.id,
        answersJson: answers,
      });
    }, 10000);

    return () => window.clearTimeout(timer);
  }, [answers, draftKey, classroomId, assignment.id, isWrongOnlyMode]);

  // Persist checks used
  useEffect(() => {
    if (!draftHydratedRef.current || isWrongOnlyMode || maxChecks <= 0) return;
    try {
      window.localStorage.setItem(checksKey, String(checksUsed));
    } catch {
      // ignore
    }
  }, [checksUsed, checksKey, isWrongOnlyMode, maxChecks]);

  // Submit quiz handler (uses answersRef so countdown interval never restarts on keystrokes)
  const answersRef = useRef(answers);
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const submittedRef = useRef(false);
  const handleFinalSubmit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setIsSubmitting(true);
    setConfirmSubmitOpen(false);
    try {
      const res = await submitQuizAction({
        classroomId,
        lessonId,
        assignmentId: assignment.id,
        answersJson: answersRef.current,
      });
      if (!res.ok) {
        submittedRef.current = false;
        toast.error(res.error);
        return;
      }
      try {
        window.localStorage.removeItem(draftKey);
        window.localStorage.removeItem(checksKey);
        window.localStorage.removeItem(startedKey);
      } catch {
        // ignore
      }
      toast.success(
        `Đã nộp bài! Điểm của bạn: ${res.data.score}/${res.data.maxScore}`
      );
      // Reset retakeMode in QuizAttemptShell BEFORE router.refresh() so QuizReview renders immediately
      onSubmitted?.();
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }, [classroomId, lessonId, assignment.id, draftKey, checksKey, startedKey, onSubmitted, router]);

  const handleFinalSubmitRef = useRef(handleFinalSubmit);
  useEffect(() => {
    handleFinalSubmitRef.current = handleFinalSubmit;
  }, [handleFinalSubmit]);

  // Stable countdown timer (never resets/freezes while typing)
  const timerActive = remainingSec !== null && totalLimitSec > 0;
  const warned5Ref = useRef(false);
  const warned1Ref = useRef(false);

  useEffect(() => {
    if (!timerActive) return;
    const timer = window.setInterval(() => {
      setRemainingSec((s) => {
        if (s === null) return null;
        const next = Math.max(0, s - 1);
        if (next === 300 && !warned5Ref.current) {
          warned5Ref.current = true;
          toast.warning("Còn 5 phút cuối!");
        }
        if (next === 60 && !warned1Ref.current) {
          warned1Ref.current = true;
          toast.warning("Còn 1 phút cuối! Hãy kiểm tra lại đáp án.");
        }
        if (next === 0) {
          toast.warning("Đã hết thời gian làm bài! Hệ thống tự động nộp bài.");
          void handleFinalSubmitRef.current();
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timerActive]);

  // Build ordered render sections (grouped vs standalone) from visibleQuestions
  const sections = useMemo(() => {
    const groupMap = new Map(groups.map((g) => [g.id, g]));
    const groupedBuckets = new Map<string, StudentQuizQuestion[]>();
    const result: Array<
      | {
          kind: "group";
          group: StudentQuizGroup;
          questions: StudentQuizQuestion[];
        }
      | { kind: "single"; question: StudentQuizQuestion }
    > = [];
    const seenGroups = new Set<string>();

    for (const q of visibleQuestions) {
      if (q.group_id && groupMap.has(q.group_id)) {
        const list = groupedBuckets.get(q.group_id) ?? [];
        list.push(q);
        groupedBuckets.set(q.group_id, list);
      }
    }

    for (const q of visibleQuestions) {
      if (q.group_id && groupMap.has(q.group_id)) {
        if (!seenGroups.has(q.group_id)) {
          seenGroups.add(q.group_id);
          result.push({
            kind: "group",
            group: groupMap.get(q.group_id)!,
            questions: groupedBuckets.get(q.group_id) ?? [],
          });
        }
      } else {
        result.push({ kind: "single", question: q });
      }
    }
    return result;
  }, [groups, visibleQuestions]);

  // Map question id -> section index for jumping in Focus Mode
  const questionSectionIdxMap = useMemo(() => {
    const map = new Map<string, number>();
    sections.forEach((sec, idx) => {
      if (sec.kind === "single") {
        map.set(sec.question.id, idx);
      } else {
        for (const q of sec.questions) {
          map.set(q.id, idx);
        }
      }
    });
    return map;
  }, [sections]);

  const safeFocusIdx = Math.min(
    Math.max(0, focusSectionIdx),
    Math.max(0, sections.length - 1)
  );
  const renderedSections =
    viewMode === "focus" && sections[safeFocusIdx]
      ? [sections[safeFocusIdx]]
      : sections;

  const questionStateMap = useMemo(() => {
    const map = new Map<string, "empty" | "partial" | "complete">();
    for (const q of visibleQuestions) {
      map.set(q.id, getQuestionCompletionState(q, answers[q.id]));
    }
    return map;
  }, [visibleQuestions, answers]);

  const completeCount = useMemo(() => {
    let count = 0;
    for (const q of visibleQuestions) {
      if (questionStateMap.get(q.id) === "complete") count += 1;
    }
    return count;
  }, [visibleQuestions, questionStateMap]);

  const partialCount = useMemo(() => {
    let count = 0;
    for (const q of visibleQuestions) {
      if (questionStateMap.get(q.id) === "partial") count += 1;
    }
    return count;
  }, [visibleQuestions, questionStateMap]);

  const unfinishedCount = visibleQuestions.length - completeCount;
  const progressPercent =
    visibleQuestions.length > 0
      ? Math.round((completeCount / visibleQuestions.length) * 100)
      : 0;

  const questionIndexMap = useMemo(
    () => new Map(questions.map((q, idx) => [q.id, idx + 1])),
    [questions]
  );

  const setAnswer = useCallback(
    (questionId: string, val: StudentAnswerValue) => {
      setAnswers((prev) => ({ ...prev, [questionId]: val }));
      // Xóa ngay kết quả kiểm tra cũ để tránh hiển thị banner sai lệch khi học sinh sửa đáp án
      setPracticeResults((prev) => {
        if (!prev[questionId]) return prev;
        const next = { ...prev };
        delete next[questionId];
        return next;
      });
    },
    []
  );

  const resetQuestion = useCallback((questionId: string) => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
    setPracticeResults((prev) => {
      if (!prev[questionId]) return prev;
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
    setActiveMatch((prev) => ({ ...prev, [questionId]: null }));
    toast.success("Đã đặt lại câu hỏi này.");
  }, []);

  const toggleFlag = useCallback((questionId: string) => {
    setFlaggedIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId]
    );
  }, []);

  async function handleResetAllQuiz() {
    setIsResetting(true);
    try {
      const resetAnswers: Record<string, StudentAnswerValue> = isWrongOnlyMode
        ? { ...initialDraftAnswers }
        : {};
      setAnswers(resetAnswers);
      setFlaggedIds([]);
      setPracticeResults({});
      setActiveMatch({});
      setChecksUsed(0);
      setFocusSectionIdx(0);

      if (!isWrongOnlyMode) {
        try {
          window.localStorage.removeItem(draftKey);
          window.localStorage.removeItem(checksKey);
        } catch {
          // ignore
        }
        await resetQuizDraftAction({
          classroomId,
          assignmentId: assignment.id,
        });
      }

      setConfirmResetOpen(false);
      toast.success("Đã đặt lại toàn bộ bài làm.");
    } finally {
      setIsResetting(false);
    }
  }

  // Keyboard shortcuts on PC (1-4, Arrows, F, Alt+F)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (gridOpen || confirmSubmitOpen || confirmResetOpen) return;

      if (e.altKey && (e.key === "f" || e.key === "F")) {
        e.preventDefault();
        toggleFurigana();
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (viewMode !== "focus") return;
      const activeSec = sections[safeFocusIdx];
      if (!activeSec) return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusSectionIdx((i) => Math.max(0, i - 1));
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setFocusSectionIdx((i) => Math.min(sections.length - 1, i + 1));
        return;
      }

      if (activeSec.kind === "single") {
        const q = activeSec.question;
        if (!e.altKey && !e.ctrlKey && !e.metaKey && (e.key === "f" || e.key === "F")) {
          e.preventDefault();
          toggleFlag(q.id);
          return;
        }
        if (["1", "2", "3", "4"].includes(e.key)) {
          const idx = Number.parseInt(e.key, 10) - 1;
          if (q.type === "single_choice" && Array.isArray(q.options_json)) {
            const opt = (q.options_json as Array<{ id: string }>)[idx];
            if (opt) setAnswer(q.id, opt.id);
          } else if (q.type === "true_false") {
            if (idx === 0) setAnswer(q.id, true);
            if (idx === 1) setAnswer(q.id, false);
          }
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    gridOpen,
    confirmSubmitOpen,
    confirmResetOpen,
    toggleFurigana,
    viewMode,
    sections,
    safeFocusIdx,
    toggleFlag,
    setAnswer,
  ]);

  async function handleCheckPractice(q: StudentQuizQuestion) {
    if (checksRemaining <= 0) {
      toast.warning("Bạn đã dùng hết lượt kiểm tra cho bài này.");
      return;
    }
    const state = questionStateMap.get(q.id) ?? "empty";
    if (state === "empty") {
      toast.error("Hãy chọn hoặc nhập câu trả lời trước.");
      return;
    }
    if (state === "partial") {
      toast.info("Hãy hoàn thành đầy đủ các cặp / vị trí trước khi kiểm tra.");
      return;
    }
    setCheckingId(q.id);
    try {
      const res = await checkPracticeQuestionAction({
        classroomId,
        assignmentId: assignment.id,
        questionId: q.id,
        studentAnswer: answers[q.id],
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setChecksUsed((prev) => prev + 1);
      setPracticeResults((prev) => ({
        ...prev,
        [q.id]: {
          isCorrect: res.data.isCorrect,
          hint: res.data.hint,
        },
      }));
    } finally {
      setCheckingId(null);
    }
  }

  function renderQuestionCard(q: StudentQuizQuestion) {
    const number = questionIndexMap.get(q.id) ?? 0;
    const val = answers[q.id];
    const completion = questionStateMap.get(q.id) ?? "empty";
    const flagged = flaggedIds.includes(q.id);
    const practice = practiceResults[q.id];

    return (
      <div
        key={q.id}
        id={`question-${q.id}`}
        className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4 shadow-xs scroll-mt-32"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-7 px-2.5 items-center justify-center rounded-md bg-emerald-500/10 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              Câu {number}/{questions.length}
            </span>
            <span className="text-xs text-muted-foreground/80">{q.points} điểm</span>
            {completion === "partial" && (
              <Badge className="bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-500/30 text-[11px]">
                Đang làm dở
              </Badge>
            )}
            {q.type === "multi_choice" && (
              <Badge variant="outline" className="text-[11px]">
                Chọn nhiều đáp án
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {completion !== "empty" && (
              <button
                type="button"
                onClick={() => resetQuestion(q.id)}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground hover:border-rose-300 hover:bg-rose-500/15 hover:text-rose-700 min-h-9 transition-colors"
                title="Đặt lại câu này"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Làm lại
              </button>
            )}
            <button
              type="button"
              onClick={() => toggleFlag(q.id)}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium min-h-9 transition-colors",
                flagged
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                  : "border-border bg-card text-muted-foreground hover:bg-muted/70"
              )}
            >
              <Flag className="h-3.5 w-3.5" />
              {flagged ? "Đã gắn cờ" : "Phân vân"}
            </button>
          </div>
        </div>

        {/* Prompt */}
        <div className="text-base text-foreground leading-[2.45]">
          <FuriganaText text={q.prompt} />
        </div>

        {/* Per-question optional audio / image */}
        {q.resolved_audio_url && <AudioPlayer src={q.resolved_audio_url} />}
        {q.resolved_image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={q.resolved_image_url}
            alt={`Minh họa câu ${number}`}
            className="w-full max-h-72 rounded-lg border border-border bg-muted/50 object-contain"
          />
        )}

        {/* Single Choice */}
        {q.type === "single_choice" && Array.isArray(q.options_json) && (
          <div className="grid grid-cols-1 gap-2.5">
            {(q.options_json as Array<{ id: string; text: string }>).map(
              (opt, idx) => {
                const selected = val === opt.id;
                const letter = String.fromCharCode(65 + idx);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setAnswer(q.id, opt.id)}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-2xl border-2 p-3.5 text-left transition-all min-h-12 cursor-pointer",
                      selected
                        ? "clay-selected font-semibold text-foreground"
                        : "border-border bg-card text-foreground hover:border-primary/45 hover:bg-muted/60"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold uppercase transition-colors",
                          selected
                            ? "bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                            : "bg-muted text-muted-foreground"
                        )}
                      >
                        {letter}
                      </span>
                      <span className="leading-[2.3]">
                        <FuriganaText text={opt.text} />
                      </span>
                    </div>
                    {selected && (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              }
            )}
          </div>
        )}

        {/* Multi Choice */}
        {q.type === "multi_choice" && Array.isArray(q.options_json) && (
          <div className="grid grid-cols-1 gap-2.5">
            {(q.options_json as Array<{ id: string; text: string }>).map(
              (opt) => {
                const selectedArr = Array.isArray(val) ? val : [];
                const selected = selectedArr.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setAnswer(
                        q.id,
                        selected
                          ? selectedArr.filter((id) => id !== opt.id)
                          : [...selectedArr, opt.id]
                      )
                    }
                    className={cn(
                      "flex items-center gap-3 rounded-2xl border-2 p-3.5 text-left transition-all min-h-12 cursor-pointer",
                      selected
                        ? "clay-selected font-semibold text-foreground"
                        : "border-border bg-card text-foreground hover:border-primary/45 hover:bg-muted/60"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 text-xs font-bold transition-colors",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card"
                      )}
                    >
                      {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>
                    <span className="leading-[2.3]">
                      <FuriganaText text={opt.text} />
                    </span>
                  </button>
                );
              }
            )}
          </div>
        )}

        {/* True / False */}
        {q.type === "true_false" && (
          <div className="grid grid-cols-2 gap-3">
            {[
              { value: true, label: "Đúng (○)" },
              { value: false, label: "Sai (×)" },
            ].map((item) => {
              const selected = val === item.value;
              return (
                <button
                  key={String(item.value)}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setAnswer(q.id, item.value)}
                  className={cn(
                    "min-h-12 inline-flex items-center justify-center gap-2 rounded-2xl border-2 font-bold text-sm sm:text-base transition-all cursor-pointer",
                    selected
                      ? item.value
                        ? "border-emerald-500 bg-emerald-600 text-white ring-4 ring-emerald-500/30 shadow-md"
                        : "border-rose-500 bg-rose-600 text-white ring-4 ring-rose-500/30 shadow-md"
                      : "border-border bg-card text-foreground hover:border-primary/45 hover:bg-muted/70"
                  )}
                >
                  {selected && <Check className="h-4 w-4 stroke-[3]" />}
                  {item.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Fill Blank */}
        {q.type === "fill_blank" && (
          <Input
            value={typeof val === "string" ? val : ""}
            onChange={(e) => setAnswer(q.id, e.target.value)}
            placeholder="Nhập câu trả lời của bạn..."
            className="min-h-12 text-base"
          />
        )}

        {/* Ordering */}
        {q.type === "ordering" &&
          (() => {
            const opts =
              q.options_json && !Array.isArray(q.options_json)
                ? (q.options_json as {
                    items?: Array<{ id: string; text: string }>;
                    star_position_index?: number;
                  })
                : {};
            const items = opts.items ?? [];
            const selectedIds = Array.isArray(val) ? val : [];
            const itemMap = new Map(items.map((i) => [i.id, i.text]));

            return (
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  Bấm các mảnh bên dưới để xếp vào ô. Bấm vào ô đã xếp để gỡ ra.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {items.map((_, slotIdx) => {
                    const pickedId = selectedIds[slotIdx];
                    const isStar = opts.star_position_index === slotIdx;
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        onClick={() => {
                          if (!pickedId) return;
                          setAnswer(
                            q.id,
                            selectedIds.filter((id) => id !== pickedId)
                          );
                        }}
                        className={cn(
                          "min-h-13 rounded-2xl border-2 border-dashed px-3 py-2 text-sm flex flex-col items-center justify-center gap-0.5 transition-all leading-[2.2]",
                          pickedId
                            ? "border-solid border-primary bg-primary text-primary-foreground font-bold shadow-(--clay-shadow-primary) cursor-pointer"
                            : isStar
                              ? "border-amber-400 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                              : "border-border bg-muted/50 text-muted-foreground/80"
                        )}
                      >
                        {isStar && !pickedId && (
                          <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-400" />
                        )}
                        {pickedId ? (
                          <FuriganaText text={itemMap.get(pickedId) ?? pickedId} />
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
                        disabled={used}
                        onClick={() =>
                          setAnswer(q.id, [...selectedIds, item.id])
                        }
                        className={cn(
                          "min-h-11 rounded-xl border-2 px-3.5 py-2 text-sm font-semibold transition-all leading-[2.2]",
                          used
                            ? "border-dashed border-border/70 bg-muted/40 text-muted-foreground/40 line-through cursor-not-allowed"
                            : "border-border bg-card text-foreground hover:border-primary hover:bg-primary/10 cursor-pointer"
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

        {/* Matching (Strict 1-to-1, 6 Distinct Pair Colors, Both-Direction Select, Unpair × Button) */}
        {q.type === "matching" &&
          (() => {
            const opts =
              q.options_json && !Array.isArray(q.options_json)
                ? (q.options_json as {
                    left_items?: Array<{ id: string; text: string }>;
                    right_items?: Array<{ id: string; text: string }>;
                  })
                : {};
            const leftItems = opts.left_items ?? [];
            const rightItems = opts.right_items ?? [];
            const pairs =
              val && typeof val === "object" && !Array.isArray(val)
                ? (val as Record<string, string>)
                : {};
            const currentPick = activeMatch[q.id] ?? null;

            return (
              <div className="space-y-2.5">
                <p className="text-xs text-muted-foreground">
                  Chọn 1 mục ở cột trái rồi chọn nghĩa tương ứng bên phải (hoặc ngược lại). Mỗi cặp có 1 màu riêng — bấm{" "}
                  <span className="font-semibold text-foreground/90">×</span> để gỡ nối.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Left Column */}
                  <div className="space-y-2">
                    {leftItems.map((l, idx) => {
                      const isActive =
                        currentPick?.side === "left" && currentPick.id === l.id;
                      const pairedRight = pairs[l.id];
                      const style = pairedRight
                        ? MATCH_PAIR_PALETTE[idx % MATCH_PAIR_PALETTE.length]
                        : null;

                      return (
                        <div key={l.id} className="flex items-stretch gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (currentPick?.side === "right") {
                                const next = assignMatchPair(
                                  pairs,
                                  l.id,
                                  currentPick.id
                                );
                                setAnswer(q.id, next);
                                setActiveMatch((prev) => ({
                                  ...prev,
                                  [q.id]: null,
                                }));
                              } else {
                                setActiveMatch((prev) => ({
                                  ...prev,
                                  [q.id]: isActive
                                    ? null
                                    : { side: "left", id: l.id },
                                }));
                              }
                            }}
                            className={cn(
                              "flex-1 min-h-12 rounded-2xl border-2 px-3 py-2 text-left text-sm flex items-center justify-between gap-2 transition-all leading-[2.2] cursor-pointer",
                              isActive
                                ? "border-primary bg-primary text-primary-foreground ring-4 ring-primary/35 shadow-(--clay-shadow-primary) font-bold"
                                : style
                                  ? style.cardClass
                                  : "border-border bg-card text-foreground hover:border-primary/45 hover:bg-muted/70"
                            )}
                          >
                            <span className="min-w-0 break-words">
                              <span className="font-bold mr-1.5 opacity-70">
                                {idx + 1}.
                              </span>
                              <FuriganaText text={l.text} />
                            </span>
                            {style && (
                              <span
                                className={cn(
                                  "inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold",
                                  style.badgeClass
                                )}
                              >
                                #{idx + 1}
                              </span>
                            )}
                          </button>

                          {pairedRight && (
                            <button
                              type="button"
                              aria-label={`Gỡ cặp ${idx + 1}`}
                              onClick={() => {
                                setAnswer(q.id, unpairMatch(pairs, l.id));
                                setActiveMatch((prev) => ({
                                  ...prev,
                                  [q.id]: null,
                                }));
                              }}
                              className="inline-flex w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground/80 hover:border-rose-300 hover:bg-rose-500/15 hover:text-rose-600 transition-colors"
                              title="Gỡ cặp nối này"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Right Column */}
                  <div className="space-y-2">
                    {rightItems.map((r) => {
                      const isActive =
                        currentPick?.side === "right" && currentPick.id === r.id;
                      const matchedLeftId = Object.keys(pairs).find(
                        (k) => pairs[k] === r.id
                      );
                      const matchedLeftIdx = matchedLeftId
                        ? leftItems.findIndex((i) => i.id === matchedLeftId)
                        : -1;
                      const style =
                        matchedLeftIdx >= 0
                          ? MATCH_PAIR_PALETTE[
                              matchedLeftIdx % MATCH_PAIR_PALETTE.length
                            ]
                          : null;

                      return (
                        <div key={r.id} className="flex items-stretch gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (currentPick?.side === "left") {
                                const next = assignMatchPair(
                                  pairs,
                                  currentPick.id,
                                  r.id
                                );
                                setAnswer(q.id, next);
                                setActiveMatch((prev) => ({
                                  ...prev,
                                  [q.id]: null,
                                }));
                              } else {
                                setActiveMatch((prev) => ({
                                  ...prev,
                                  [q.id]: isActive
                                    ? null
                                    : { side: "right", id: r.id },
                                }));
                              }
                            }}
                            className={cn(
                              "flex-1 min-h-12 rounded-2xl border-2 px-3 py-2 text-left text-sm flex items-center justify-between gap-2 transition-all leading-[2.2] cursor-pointer",
                              isActive
                                ? "border-primary bg-primary text-primary-foreground ring-4 ring-primary/35 shadow-(--clay-shadow-primary) font-bold"
                                : style
                                  ? style.cardClass
                                  : "border-border bg-card text-foreground hover:border-primary/45 hover:bg-muted/70"
                            )}
                          >
                            <span className="min-w-0 break-words">
                              <FuriganaText text={r.text} />
                            </span>
                            {style && (
                              <span
                                className={cn(
                                  "inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold",
                                  style.badgeClass
                                )}
                              >
                                #{matchedLeftIdx + 1}
                              </span>
                            )}
                          </button>

                          {matchedLeftId && (
                            <button
                              type="button"
                              aria-label="Gỡ cặp nối"
                              onClick={() => {
                                setAnswer(q.id, unpairMatchByRight(pairs, r.id));
                                setActiveMatch((prev) => ({
                                  ...prev,
                                  [q.id]: null,
                                }));
                              }}
                              className="inline-flex w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground/80 hover:border-rose-300 hover:bg-rose-500/15 hover:text-rose-600 transition-colors"
                              title="Gỡ cặp nối này"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

        {/* Practice Mode limited instant check (Anti-Abuse, No Answer Leak) */}
        {assignment.quiz_mode === "practice" && maxChecks > 0 && (
          <div className="space-y-2 pt-2 border-t border-border/70">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={checkingId === q.id || checksRemaining <= 0}
                onClick={() => void handleCheckPractice(q)}
                className="min-h-10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 disabled:opacity-60"
              >
                {checkingId === q.id ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                )}
                {checksRemaining <= 0
                  ? "Đã hết lượt kiểm tra"
                  : `Kiểm tra câu này (còn ${checksRemaining}/${maxChecks})`}
              </Button>
            </div>

            {practice && (
              <div
                className={cn(
                  "rounded-lg border p-3 text-sm space-y-1",
                  practice.isCorrect
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-300"
                    : "border-rose-500/30 bg-rose-500/10 text-rose-900 dark:text-rose-300"
                )}
              >
                <p className="font-semibold inline-flex items-center gap-1.5">
                  {practice.isCorrect ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Chính xác!
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4 text-rose-600" />
                      Chưa đúng
                    </>
                  )}
                </p>
                {practice.hint && (
                  <p className="text-foreground/90 leading-relaxed">
                    {practice.hint}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  const filteredNavigatorQuestions = visibleQuestions.filter((q) => {
    const state = questionStateMap.get(q.id) ?? "empty";
    const flagged = flaggedIds.includes(q.id);
    if (gridFilter === "empty") return state === "empty";
    if (gridFilter === "partial") return state === "partial";
    if (gridFilter === "flagged") return flagged;
    return true;
  });

  return (
    <div className="space-y-5 pb-20">
      {/* Sticky Top Bar */}
      <div className="sticky top-16 z-20 -mx-2 rounded-xl border border-border bg-card/95 backdrop-blur shadow-xs overflow-hidden">
        <div className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href={backHref}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted/70"
              aria-label="Quay lại bài học"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-foreground">
                {assignment.title}
              </p>
              <p className="text-xs text-muted-foreground">
                Hoàn thành {completeCount}/{visibleQuestions.length} câu (
                {progressPercent}%)
                {partialCount > 0 && (
                  <span className="text-sky-600 font-medium">
                    {" "}
                    • {partialCount} làm dở
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {assignment.quiz_mode === "practice" && maxChecks > 0 && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold",
                  checksRemaining === 0
                    ? "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                    : "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                )}
                title="Số lượt kiểm tra tức thì còn lại"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Hỗ trợ: {checksRemaining}/{maxChecks}
              </span>
            )}

            {remainingSec !== null && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono text-xs sm:text-sm font-bold",
                  remainingSec < 300
                    ? "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 animate-pulse"
                    : "border-border bg-muted/50 text-foreground"
                )}
              >
                <Clock className="h-3.5 w-3.5" />
                {formatCountdown(remainingSec)}
              </span>
            )}

            <FuriganaToggle />

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setViewMode((m) => (m === "list" ? "focus" : "list"))
              }
              className="min-h-10 gap-1.5"
              title="Chuyển chế độ xem"
              aria-label={viewMode === "list" ? "Chuyển sang xem từng câu" : "Chuyển sang xem tất cả"}
            >
              {viewMode === "list" ? (
                <>
                  <Square className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Từng câu</span>
                </>
              ) : (
                <>
                  <LayoutList className="h-4 w-4" />
                  <span className="hidden md:inline">Tất cả</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmResetOpen(true)}
              className="min-h-10 gap-1.5 text-muted-foreground hover:border-rose-300 hover:bg-rose-500/15 hover:text-rose-700"
              title="Làm lại toàn bài"
              aria-label="Làm lại toàn bài"
            >
              <RotateCcw className="h-4 w-4" />
              <span className="hidden sm:inline">Làm lại</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setGridOpen(true)}
              className="min-h-10 gap-1.5"
              aria-label="Mở danh sách câu hỏi"
              title="Danh sách câu hỏi"
            >
              <Grid className="h-4 w-4" />
              <span className="hidden sm:inline">Danh sách</span>
            </Button>
          </div>
        </div>

        {/* Smooth Progress Bar */}
        <div className="h-1.5 w-full bg-muted">
          <div
            className="h-full bg-emerald-600 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {isWrongOnlyMode && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Chế độ khắc phục lỗi sai:</strong> Đang tập trung làm lại{" "}
            <strong>{visibleQuestions.length} câu chưa đúng</strong> (các câu
            bạn đã làm đúng vẫn được giữ nguyên khi nộp bài).
          </span>
        </div>
      )}

      {assignment.instructions && (
        <div className="rounded-xl border border-border bg-card p-4">
          <RichFuriganaMarkdown markdown={assignment.instructions} />
        </div>
      )}

      {viewMode === "focus" && (
        <p className="hidden lg:block text-xs text-muted-foreground/80 text-right">
          Phím tắt PC: <kbd className="rounded border px-1.5 py-0.5">1–4</kbd>{" "}
          chọn đáp án • <kbd className="rounded border px-1.5 py-0.5">←/→</kbd>{" "}
          chuyển câu • <kbd className="rounded border px-1.5 py-0.5">F</kbd> gắn
          cờ • <kbd className="rounded border px-1.5 py-0.5">Alt+F</kbd> bật/tắt
          Furigana
        </p>
      )}

      {/* Sections */}
      <div className="space-y-6">
        {renderedSections.map((sec) => {
          if (sec.kind === "single") {
            return renderQuestionCard(sec.question);
          }

          const g = sec.group;
          // Collapsed by default on mobile 375px so passage does not hide questions; desktop always visible via lg:block
          const mobileExpanded = drawerOpenByGroup[g.id] ?? false;

          return (
            <div
              key={g.id}
              className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start"
            >
              {/* Left / Sticky Passage & Audio */}
              <div className="sticky top-[138px] lg:top-[142px] z-10 rounded-xl border border-emerald-500/30 bg-emerald-500/10 overflow-hidden shadow-xs lg:max-h-[calc(100vh-164px)] lg:overflow-y-auto">
                <button
                  type="button"
                  onClick={() =>
                    setDrawerOpenByGroup((prev) => ({
                      ...prev,
                      [g.id]: !mobileExpanded,
                    }))
                  }
                  className="w-full flex items-center justify-between px-4 py-3 bg-emerald-500/10 border-b border-emerald-500/30 text-left lg:cursor-default"
                >
                  <span className="font-semibold text-sm text-emerald-950">
                    {g.title || "Đoạn văn / Audio chung"}
                  </span>
                  <span className="lg:hidden inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                    {mobileExpanded ? (
                      <>
                        Thu gọn <ChevronUp className="h-4 w-4" />
                      </>
                    ) : (
                      <>
                        Mở rộng <ChevronDown className="h-4 w-4" />
                      </>
                    )}
                  </span>
                </button>

                <div
                  className={cn(
                    "p-4 space-y-4",
                    !mobileExpanded && "hidden lg:block"
                  )}
                >
                  {g.resolved_audio_url && (
                    <AudioPlayer src={g.resolved_audio_url} />
                  )}
                  {g.resolved_image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={g.resolved_image_url}
                      alt={g.title || "Hình minh họa"}
                      className="w-full rounded-lg border border-border object-contain max-h-72 bg-card"
                    />
                  )}
                  {g.passage_text && (
                    <div className="rounded-lg bg-card border border-border p-4 max-h-60 lg:max-h-none overflow-y-auto leading-[2.45]">
                      <RichFuriganaMarkdown markdown={g.passage_text} />
                    </div>
                  )}
                </div>
              </div>

              {/* Right / Child Questions */}
              <div className="space-y-4">
                {sec.questions.map((q) => renderQuestionCard(q))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty Quiz Guard */}
      {visibleQuestions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card py-14 px-4 text-center space-y-2">
          <p className="font-semibold text-foreground">
            Bài kiểm tra này chưa có câu hỏi nào
          </p>
          <p className="text-sm text-muted-foreground">
            Vui lòng quay lại bài học và liên hệ giáo viên bổ sung câu hỏi.
          </p>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-border">
          {viewMode === "focus" ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={safeFocusIdx <= 0}
                onClick={() => setFocusSectionIdx((i) => Math.max(0, i - 1))}
                className="min-h-11"
              >
                <ChevronLeft className="mr-1 h-4 w-4" />
                Trước
              </Button>
              <span className="text-xs font-medium text-muted-foreground px-2">
                Phần {safeFocusIdx + 1}/{sections.length}
              </span>
              <Button
                type="button"
                variant="outline"
                disabled={safeFocusIdx >= sections.length - 1}
                onClick={() =>
                  setFocusSectionIdx((i) => Math.min(sections.length - 1, i + 1))
                }
                className="min-h-11"
              >
                Tiếp
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div />
          )}

          <Button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              if (unfinishedCount > 0) {
                setConfirmSubmitOpen(true);
              } else {
                void handleFinalSubmit();
              }
            }}
            className="min-h-12 px-8 bg-emerald-600 text-white hover:bg-emerald-700 text-base font-semibold"
          >
            {isSubmitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Send className="mr-2 h-4 w-4" />
            )}
            Nộp bài ({completeCount}/{visibleQuestions.length})
          </Button>
        </div>
      )}

      {/* Enhanced Question Navigator Grid Dialog */}
      <Dialog open={gridOpen} onOpenChange={setGridOpen}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle>Điều hướng câu hỏi</DialogTitle>
            <DialogDescription>
              Xanh lá: Hoàn thành • Xanh dương: Làm dở • Vàng: Phân vân • Xám:
              Chưa làm.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "all", label: `Tất cả (${visibleQuestions.length})` },
                {
                  key: "empty",
                  label: `Chưa làm (${visibleQuestions.filter((q) => (questionStateMap.get(q.id) ?? "empty") === "empty").length})`,
                },
                { key: "partial", label: `Làm dở (${partialCount})` },
                { key: "flagged", label: `Phân vân (${flaggedIds.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setGridFilter(tab.key)}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-xs font-medium min-h-9 transition-colors",
                  gridFilter === tab.key
                    ? "bg-slate-900 text-white"
                    : "border border-border bg-card text-muted-foreground hover:bg-muted/70"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-5 gap-2 py-2">
            {filteredNavigatorQuestions.map((q) => {
              const displayIdx = questionIndexMap.get(q.id) ?? 0;
              const state = questionStateMap.get(q.id) ?? "empty";
              const flagged = flaggedIds.includes(q.id);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setGridOpen(false);
                    if (viewMode === "focus") {
                      const sIdx = questionSectionIdxMap.get(q.id);
                      if (typeof sIdx === "number") setFocusSectionIdx(sIdx);
                    } else {
                      document
                        .getElementById(`question-${q.id}`)
                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }
                  }}
                  className={cn(
                    "relative min-h-11 rounded-lg border font-semibold text-sm transition-colors",
                    flagged
                      ? "border-amber-400 bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-1 ring-amber-300"
                      : state === "complete"
                        ? "border-emerald-500 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                        : state === "partial"
                          ? "border-sky-400 bg-sky-500/10 text-sky-800 dark:text-sky-300"
                          : "border-border bg-muted/50 text-muted-foreground hover:bg-muted"
                  )}
                >
                  {displayIdx}
                  {flagged && (
                    <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-500" />
                  )}
                </button>
              );
            })}
          </div>
          {filteredNavigatorQuestions.length === 0 && (
            <p className="text-center text-sm text-muted-foreground py-4">
              Không có câu hỏi nào trong bộ lọc này.
            </p>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirm Full-Quiz Reset Alert Dialog */}
      <Dialog open={confirmResetOpen} onOpenChange={setConfirmResetOpen}>
        <DialogContent className="sm:max-w-sm bg-card">
          <DialogHeader>
            <DialogTitle>Xác nhận làm lại toàn bài</DialogTitle>
            <DialogDescription>
              Bạn có chắc chắn muốn xóa toàn bộ{" "}
              <strong>{completeCount + partialCount} câu đã thao tác</strong> và
              bắt đầu lại từ đầu không? Lượt kiểm tra hỗ trợ cũng sẽ được đặt
              lại.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmResetOpen(false)}
              className="min-h-11"
            >
              Hủy
            </Button>
            <Button
              type="button"
              disabled={isResetting}
              onClick={() => void handleResetAllQuiz()}
              className="min-h-11 bg-rose-600 text-white hover:bg-rose-700"
            >
              {isResetting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Xác nhận reset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Unanswered Submit Dialog */}
      <Dialog open={confirmSubmitOpen} onOpenChange={setConfirmSubmitOpen}>
        <DialogContent className="sm:max-w-sm bg-card">
          <DialogHeader>
            <DialogTitle>Xác nhận nộp bài</DialogTitle>
            <DialogDescription>
              Bạn còn <strong>{unfinishedCount} câu chưa hoàn thành</strong>
              {partialCount > 0 ? ` (trong đó ${partialCount} câu làm dở)` : ""}
              . Bạn có chắc chắn muốn nộp bài ngay bây giờ không?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmSubmitOpen(false)}
              className="min-h-11"
            >
              Làm tiếp
            </Button>
            <Button
              type="button"
              disabled={isSubmitting}
              onClick={() => void handleFinalSubmit()}
              className="min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
            >
              Vẫn nộp bài
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
