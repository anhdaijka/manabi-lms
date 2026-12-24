"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  HelpCircle,
  Layers,
  RotateCw,
  Shuffle,
  Volume2,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { saveFlashcardProgressAction } from "@/lib/actions/flashcards";
import {
  buildFlashcardQuizQuestions,
  type FlashcardQuizQuestion,
} from "@/lib/utils/flashcard-quiz";
import type { SubjectType, TtsLang } from "@/lib/schemas/contracts";
import {
  FuriganaProvider,
  FuriganaToggle,
} from "@/components/shared/furigana-provider";
import { FuriganaText } from "@/components/shared/furigana-text";
import { PixelFlag } from "@/components/shared/pixel-flag";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface StudentFlashcardItem {
  id: string;
  front_text: string;
  reading_text: string | null;
  han_viet: string | null;
  back_meaning: string;
  example_sentence: string | null;
  example_translation: string | null;
  audio_url: string | null;
  status: "learning" | "known";
}

interface FlashcardViewerProps {
  backHref: string;
  lessonTitle: string;
  subjectType?: SubjectType;
  enableFurigana: boolean;
  ttsLang: TtsLang;
  enableToneColors?: boolean;
  initialCards: StudentFlashcardItem[];
}

export function FlashcardViewer({
  backHref,
  lessonTitle,
  subjectType = "japanese",
  enableFurigana,
  ttsLang,
  enableToneColors = true,
  initialCards,
}: FlashcardViewerProps) {
  const [cards, setCards] = useState<StudentFlashcardItem[]>(initialCards);
  const [studyMode, setStudyMode] = useState<"flip" | "quiz">("flip");
  const [direction, setDirection] = useState<"front_to_back" | "back_to_front">(
    "front_to_back"
  );
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [filterMode, setFilterMode] = useState<"all" | "learning">("all");
  const [orderIds, setOrderIds] = useState<string[]>(
    initialCards.map((c) => c.id)
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [finished, setFinished] = useState(false);

  // Active Recall mini-quiz state
  const [quizQuestions, setQuizQuestions] = useState<FlashcardQuizQuestion[]>(
    []
  );
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPickedId, setQuizPickedId] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizWrongCardIds, setQuizWrongCardIds] = useState<string[]>([]);
  const [quizDone, setQuizDone] = useState(false);

  const deckCards = useMemo(() => {
    const byId = new Map(cards.map((c) => [c.id, c]));
    const ordered = orderIds
      .map((id) => byId.get(id))
      .filter((c): c is StudentFlashcardItem => Boolean(c));
    return filterMode === "learning"
      ? ordered.filter((c) => c.status === "learning")
      : ordered;
  }, [cards, orderIds, filterMode]);

  const currentCard = deckCards[currentIdx] ?? null;
  const knownCount = cards.filter((c) => c.status === "known").length;
  const learningCount = cards.length - knownCount;

  const speakCard = useCallback(
    (card: {
      front_text: string;
      reading_text: string | null;
      audio_url?: string | null;
    }) => {
      if (card.audio_url) {
        const audio = new Audio(card.audio_url);
        void audio.play();
        return;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(
          card.reading_text || card.front_text
        );
        utter.lang = ttsLang;
        utter.rate = 0.9;
        window.speechSynthesis.speak(utter);
      }
    },
    [ttsLang]
  );

  // Auto-speak when card changes (if enabled & front-to-back)
  useEffect(() => {
    if (!autoSpeak || studyMode !== "flip" || finished || !currentCard) return;
    if (direction === "front_to_back") {
      speakCard(currentCard);
    }
  }, [autoSpeak, studyMode, finished, currentCard, direction, speakCard]);

  const handleMark = useCallback(
    async (status: "learning" | "known") => {
      if (!currentCard) return;
      const cardId = currentCard.id;
      const willShrink =
        filterMode === "learning" && status === "known";

      setCards((prev) =>
        prev.map((c) => (c.id === cardId ? { ...c, status } : c))
      );

      const res = await saveFlashcardProgressAction(cardId, status);
      if (!res.ok) {
        toast.error(res.error);
      }

      setFlipped(false);
      // Fix skip/blank bug: when filtered to "learning" and marking "known",
      // deckCards shrinks by 1 so the next card naturally shifts into currentIdx.
      if (willShrink) {
        const nextLen = deckCards.length - 1;
        if (nextLen <= 0) {
          setFinished(true);
          setCurrentIdx(0);
        } else if (currentIdx >= nextLen) {
          setCurrentIdx(0);
        }
      } else if (currentIdx + 1 >= deckCards.length) {
        setFinished(true);
      } else {
        setCurrentIdx((i) => i + 1);
      }
    },
    [currentCard, currentIdx, deckCards.length, filterMode]
  );

  const handleQuizAnswer = useCallback(
    (optionId: string) => {
      const q = quizQuestions[quizIdx];
      if (!q || quizPickedId !== null) return;
      setQuizPickedId(optionId);
      const isCorrect = optionId === q.correctOptionId;
      if (isCorrect) {
        setQuizScore((s) => s + 1);
      } else {
        setQuizWrongCardIds((prev) => [...prev, q.cardId]);
      }
      const nextStatus = isCorrect ? "known" : "learning";
      setCards((prev) =>
        prev.map((c) => (c.id === q.cardId ? { ...c, status: nextStatus } : c))
      );
      void saveFlashcardProgressAction(q.cardId, nextStatus);
    },
    [quizQuestions, quizIdx, quizPickedId]
  );

  const handleQuizNext = useCallback(() => {
    if (quizIdx + 1 >= quizQuestions.length) {
      setQuizDone(true);
    } else {
      setQuizIdx((i) => i + 1);
      setQuizPickedId(null);
    }
  }, [quizIdx, quizQuestions.length]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (studyMode === "flip") {
        if (finished || !currentCard) return;
        if (e.code === "Space") {
          e.preventDefault();
          setFlipped((v) => !v);
        } else if (e.key === "1") {
          void handleMark("learning");
        } else if (e.key === "2") {
          void handleMark("known");
        }
        return;
      }

      if (studyMode === "quiz" && !quizDone) {
        const activeQ = quizQuestions[quizIdx];
        if (!activeQ) return;
        if (quizPickedId !== null && e.key === "Enter") {
          e.preventDefault();
          handleQuizNext();
        } else if (
          quizPickedId === null &&
          ["1", "2", "3", "4"].includes(e.key)
        ) {
          const opt = activeQ.options[Number.parseInt(e.key, 10) - 1];
          if (opt) handleQuizAnswer(opt.id);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    studyMode,
    finished,
    currentCard,
    handleMark,
    quizDone,
    quizQuestions,
    quizIdx,
    quizPickedId,
    handleQuizAnswer,
    handleQuizNext,
  ]);

  function handleShuffle() {
    const next = [...orderIds];
    for (let i = next.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    setOrderIds(next);
    setCurrentIdx(0);
    setFlipped(false);
    setFinished(false);
    toast.success("Đã xáo trộn thứ tự thẻ!");
  }

  function switchFilter(next: "all" | "learning") {
    setFilterMode(next);
    setCurrentIdx(0);
    setFlipped(false);
    setFinished(false);
  }

  function startQuizMode(subsetIds?: string[]) {
    if (cards.length < 2) {
      toast.info("Cần tối thiểu 2 thẻ Flashcard để tạo trắc nghiệm nhanh.");
      return;
    }
    const allGenerated = buildFlashcardQuizQuestions(cards);
    const list =
      subsetIds && subsetIds.length > 0
        ? allGenerated.filter((q) => subsetIds.includes(q.cardId))
        : allGenerated;
    setQuizQuestions(list);
    setQuizIdx(0);
    setQuizPickedId(null);
    setQuizScore(0);
    setQuizWrongCardIds([]);
    setQuizDone(false);
    setStudyMode("quiz");
  }

  const activeQuizQ = quizQuestions[quizIdx] ?? null;

  return (
    <FuriganaProvider
      enabled={enableFurigana}
      subjectType={subjectType}
      enableTts
      ttsLang={ttsLang}
      initialToneColors={enableToneColors}
    >
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href={backHref}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted"
              aria-label="Quay lại bài học"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <PixelFlag subject={subjectType} size="sm" />
                <span>Flashcard &amp; Active Recall</span>
              </p>
              <h1 className="truncate font-bold text-foreground">
                {lessonTitle}
              </h1>
            </div>
          </div>
          <FuriganaToggle />
        </div>

        {/* Mode Switcher */}
        {cards.length >= 2 && (
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-card p-1.5">
            <button
              type="button"
              onClick={() => setStudyMode("flip")}
              className={cn(
                "min-h-10 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors",
                studyMode === "flip"
                  ? "bg-emerald-600 text-white"
                  : "text-muted-foreground hover:bg-muted/70"
              )}
            >
              <Layers className="h-4 w-4" />
              Lật thẻ 3D
            </button>
            <button
              type="button"
              onClick={() => startQuizMode()}
              className={cn(
                "min-h-10 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors",
                studyMode === "quiz"
                  ? "bg-indigo-600 text-white"
                  : "text-muted-foreground hover:bg-muted/70"
              )}
            >
              <HelpCircle className="h-4 w-4" />
              Trắc nghiệm nhanh
            </button>
          </div>
        )}

        {/* Active Recall Mini-Quiz Mode */}
        {studyMode === "quiz" ? (
          quizDone ? (
            <Card className="bg-card border-indigo-500/30">
              <CardContent className="py-12 text-center space-y-4">
                <p className="text-2xl font-bold text-foreground">
                  Kết quả: {quizScore}/{quizQuestions.length} câu đúng 🎉
                </p>
                <p className="text-sm text-muted-foreground">
                  Các từ trả lời đúng đã tự động đánh dấu{" "}
                  <strong className="text-emerald-700 dark:text-emerald-300">Đã thuộc</strong>; các từ
                  sai được đưa về{" "}
                  <strong className="text-amber-700 dark:text-amber-300">Đang học</strong>.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {quizWrongCardIds.length > 0 && (
                    <Button
                      type="button"
                      onClick={() => startQuizMode(quizWrongCardIds)}
                      className="min-h-11 bg-amber-500 text-white hover:bg-amber-600"
                    >
                      Luyện lại {quizWrongCardIds.length} từ sai
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => startQuizMode()}
                    className="min-h-11"
                  >
                    Làm lại bộ thẻ
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStudyMode("flip")}
                    className="min-h-11"
                  >
                    Quay lại lật thẻ
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            activeQuizQ && (
              <Card className="bg-card border-indigo-500/30 shadow-sm">
                <CardContent className="p-5 sm:p-6 space-y-5">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      Câu {quizIdx + 1} / {quizQuestions.length}
                      <span className="hidden sm:inline text-muted-foreground/80">
                        {" "}
                        • Phím 1–4 chọn, Enter tiếp
                      </span>
                    </span>
                    <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                      Đúng: {quizScore}
                    </span>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 transition-all"
                      style={{
                        width: `${Math.round(((quizIdx + (quizPickedId ? 1 : 0)) / quizQuestions.length) * 100)}%`,
                      }}
                    />
                  </div>

                  <div className="rounded-xl bg-muted/50 border border-border p-6 text-center space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Chọn nghĩa tiếng Việt đúng cho từ sau:
                    </p>
                    <p className="text-3xl sm:text-4xl font-bold text-foreground">
                      {activeQuizQ.frontText}
                    </p>
                    {activeQuizQ.readingText && (
                      <p className="text-sm text-indigo-600 font-medium">
                        {activeQuizQ.readingText}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        speakCard({
                          front_text: activeQuizQ.frontText,
                          reading_text: activeQuizQ.readingText,
                          audio_url: activeQuizQ.audioUrl,
                        })
                      }
                      className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-card px-3.5 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/15 min-h-9"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Nghe phát âm
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeQuizQ.options.map((opt, idx) => {
                      const picked = quizPickedId === opt.id;
                      const isCorrect = opt.id === activeQuizQ.correctOptionId;
                      const revealed = quizPickedId !== null;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={revealed}
                          onClick={() => handleQuizAnswer(opt.id)}
                          className={cn(
                            "min-h-12 rounded-xl border-2 p-3.5 text-left text-sm font-medium flex items-center justify-between gap-2 transition-colors",
                            revealed && isCorrect
                              ? "border-emerald-500 bg-emerald-500/10 text-emerald-900 dark:text-emerald-300"
                              : revealed && picked && !isCorrect
                                ? "border-rose-500 bg-rose-500/10 text-rose-900 dark:text-rose-300"
                                : "border-border bg-card text-foreground hover:border-indigo-400 hover:bg-indigo-500/15/40"
                          )}
                        >
                          <span>
                            <span className="text-xs font-bold text-muted-foreground/80 mr-1.5">
                              {idx + 1}.
                            </span>
                            {opt.text}
                          </span>
                          {revealed && isCorrect && (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                          )}
                          {revealed && picked && !isCorrect && (
                            <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {quizPickedId !== null && (
                    <div className="flex justify-end pt-2 border-t border-border/70">
                      <Button
                        type="button"
                        onClick={handleQuizNext}
                        className="min-h-11 bg-indigo-600 text-white hover:bg-indigo-700"
                      >
                        {quizIdx + 1 >= quizQuestions.length
                          ? "Xem kết quả"
                          : "Câu tiếp theo →"}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          )
        ) : (
          <>
            {/* Filter, Direction, Auto-Speak & Shuffle */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => switchFilter("all")}
                  className={cn(
                    "rounded-lg px-3 py-2 text-xs sm:text-sm font-medium min-h-10",
                    filterMode === "all"
                      ? "bg-emerald-600 text-white"
                      : "bg-card border border-border text-muted-foreground hover:bg-muted/70"
                  )}
                >
                  Tất cả ({cards.length})
                </button>
                <button
                  type="button"
                  onClick={() => switchFilter("learning")}
                  className={cn(
                    "rounded-lg px-3 py-2 text-xs sm:text-sm font-medium min-h-10",
                    filterMode === "learning"
                      ? "bg-amber-500 text-white"
                      : "bg-card border border-border text-muted-foreground hover:bg-muted/70"
                  )}
                >
                  Chưa thuộc ({learningCount})
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setDirection((d) =>
                      d === "front_to_back" ? "back_to_front" : "front_to_back"
                    );
                    setFlipped(false);
                  }}
                  className="min-h-10 bg-card text-xs"
                  title="Đảo chiều học"
                >
                  <ArrowLeftRight className="mr-1.5 h-3.5 w-3.5" />
                  {direction === "front_to_back"
                    ? "Từ → Nghĩa"
                    : "Nghĩa → Từ"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAutoSpeak((v) => !v)}
                  className={cn(
                    "min-h-10 text-xs",
                    autoSpeak
                      ? "border-emerald-400 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "bg-card text-muted-foreground"
                  )}
                  title="Tự động phát âm khi chuyển thẻ"
                >
                  <Volume2 className="mr-1.5 h-3.5 w-3.5" />
                  {autoSpeak ? "Tự đọc: BẬT" : "Tự đọc"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleShuffle}
                  className="min-h-10 bg-card text-xs"
                >
                  <Shuffle className="mr-1.5 h-3.5 w-3.5" />
                  Xáo trộn
                </Button>
              </div>
            </div>

            {/* Deck body */}
            {cards.length === 0 ? (
              <Card className="bg-card border-dashed border-border">
                <CardContent className="py-12 text-center text-sm text-muted-foreground">
                  Bài học này chưa có thẻ Flashcard nào.
                </CardContent>
              </Card>
            ) : deckCards.length === 0 ? (
              <Card className="bg-card border-emerald-500/30">
                <CardContent className="py-12 text-center space-y-3">
                  <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">
                    Tuyệt vời! Bạn đã thuộc tất cả {cards.length} thẻ 🎉
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => switchFilter("all")}
                    className="min-h-11"
                  >
                    Ôn lại toàn bộ bộ thẻ
                  </Button>
                </CardContent>
              </Card>
            ) : finished ? (
              <Card className="bg-card border-emerald-500/30">
                <CardContent className="py-12 text-center space-y-4">
                  <p className="text-xl font-bold text-foreground">
                    Hoàn thành lượt ôn tập! 🎉
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Đã thuộc:{" "}
                    <strong className="text-emerald-700 dark:text-emerald-300">{knownCount}</strong> •
                    Chưa thuộc:{" "}
                    <strong className="text-amber-600">{learningCount}</strong>
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {learningCount > 0 && (
                      <Button
                        type="button"
                        onClick={() => switchFilter("learning")}
                        className="min-h-11 bg-amber-500 text-white hover:bg-amber-600"
                      >
                        Ôn lại {learningCount} thẻ chưa thuộc
                      </Button>
                    )}
                    {cards.length >= 2 && (
                      <Button
                        type="button"
                        onClick={() => startQuizMode()}
                        className="min-h-11 bg-indigo-600 text-white hover:bg-indigo-700"
                      >
                        Thử trắc nghiệm nhanh
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => switchFilter("all")}
                      className="min-h-11"
                    >
                      Học lại từ đầu
                    </Button>
                    <Link
                      href={backHref}
                      className={cn(
                        buttonVariants({ variant: "outline" }),
                        "min-h-11"
                      )}
                    >
                      Quay lại bài học
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ) : (
              currentCard && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      Thẻ {currentIdx + 1} / {deckCards.length}
                    </span>
                    <span className="hidden sm:inline">
                      Phím tắt: Space lật • 1 Chưa thuộc • 2 Đã thuộc
                    </span>
                  </div>

                  {/* 3D Flip Card (with overflow-y-auto so mobile 375px never clips long text) */}
                  <div
                    onClick={() => setFlipped((v) => !v)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") setFlipped((v) => !v);
                    }}
                    className="relative cursor-pointer select-none min-h-[310px] sm:min-h-[340px] [perspective:1000px]"
                  >
                    <div
                      className={cn(
                        "relative w-full min-h-[310px] sm:min-h-[340px] clay-card transition-transform duration-500 [transform-style:preserve-3d]",
                        flipped && "[transform:rotateY(180deg)]"
                      )}
                    >
                      {/* Front */}
                      <div className="absolute inset-0 overflow-y-auto flex flex-col items-center justify-center p-6 text-center [backface-visibility:hidden]">
                        <Badge
                          variant="outline"
                          className={cn(
                            "mb-4",
                            currentCard.status === "known"
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                          )}
                        >
                          {currentCard.status === "known"
                            ? "Đã thuộc"
                            : "Đang học"}
                        </Badge>
                        {direction === "front_to_back" ? (
                          <>
                            <p className="text-4xl sm:text-5xl font-bold tracking-wide text-foreground">
                              {currentCard.front_text}
                            </p>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                speakCard(currentCard);
                              }}
                              className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 min-h-11"
                            >
                              <Volume2 className="h-4 w-4" />
                              Nghe phát âm
                            </button>
                          </>
                        ) : (
                          <>
                            <p className="text-2xl sm:text-3xl font-bold text-foreground">
                              {currentCard.back_meaning}
                            </p>
                            {currentCard.han_viet && (
                              <p className="mt-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                                {currentCard.han_viet}
                              </p>
                            )}
                          </>
                        )}
                        <p className="mt-5 inline-flex items-center gap-1 text-xs text-muted-foreground/80">
                          <RotateCw className="h-3.5 w-3.5" />
                          Chạm để lật xem đáp án
                        </p>
                      </div>

                      {/* Back */}
                      <div className="absolute inset-0 overflow-y-auto flex flex-col items-center justify-center p-6 text-center rounded-2xl bg-emerald-500/10 [backface-visibility:hidden] [transform:rotateY(180deg)] space-y-2.5">
                        {direction === "back_to_front" && (
                          <p className="text-3xl sm:text-4xl font-bold text-foreground">
                            {currentCard.front_text}
                          </p>
                        )}
                        {currentCard.reading_text && (
                          <p className="text-xl font-medium text-emerald-700 dark:text-emerald-300">
                            {currentCard.reading_text}
                          </p>
                        )}
                        {currentCard.han_viet && (
                          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                            {currentCard.han_viet}
                          </p>
                        )}
                        {direction === "front_to_back" && (
                          <p className="text-2xl sm:text-3xl font-bold text-foreground pt-1">
                            {currentCard.back_meaning}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            speakCard(currentCard);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-card px-3.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 min-h-9"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          Nghe phát âm
                        </button>
                        {currentCard.example_sentence && (
                          <div className="mt-2 w-full max-w-md rounded-xl border border-emerald-500/30/70 bg-card p-3.5 text-sm space-y-1">
                            <p className="text-foreground leading-[2.45]">
                              <FuriganaText text={currentCard.example_sentence} />
                            </p>
                            {currentCard.example_translation && (
                              <p className="text-xs text-muted-foreground">
                                {currentCard.example_translation}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Rate buttons */}
                  <div className="grid grid-cols-2 gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void handleMark("learning")}
                      className="min-h-12 border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 text-sm sm:text-base font-semibold"
                    >
                      <X className="mr-2 h-4 w-4" />
                      Chưa thuộc (1)
                    </Button>
                    <Button
                      type="button"
                      onClick={() => void handleMark("known")}
                      className="min-h-12 bg-emerald-600 text-white hover:bg-emerald-700 text-sm sm:text-base font-semibold"
                    >
                      <Check className="mr-2 h-4 w-4" />
                      Đã thuộc (2)
                    </Button>
                  </div>
                </div>
              )
            )}
          </>
        )}
      </div>
    </FuriganaProvider>
  );
}
