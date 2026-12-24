"use client";

import { useState } from "react";
import {
  QuizPlayer,
  type StudentQuizGroup,
  type StudentQuizQuestion,
} from "@/components/learn/quiz-player";
import { QuizReview } from "@/components/learn/quiz-review";
import type { StudentAnswerValue } from "@/lib/schemas/contracts";

interface QuizAttemptShellProps {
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
  reviewGroups: Array<{
    id: string;
    title: string | null;
    audio_transcript: string | null;
  }>;
  questions: StudentQuizQuestion[];
  initialDraftAnswers: Record<string, StudentAnswerValue>;
  draftStartedAt?: string | null;
  latestGradedSubmission: {
    id: string;
    score: number;
    max_score: number;
    submitted_at: string | null;
    graded_details: Array<{
      question_id: string;
      is_correct: boolean;
      points_earned: number;
      max_points: number;
      student_answer: unknown;
    }>;
  } | null;
  gradedAttemptsCount: number;
  answersUnlocked: boolean;
  unlockAt: string | null;
  reviewAnswers: Array<{
    question_id: string;
    correct_answer_json: unknown;
    explanation: string | null;
  }>;
  bookmarkedNotes: Record<string, string>;
}

export function QuizAttemptShell(props: QuizAttemptShellProps) {
  const canRetake =
    props.assignment.max_attempts === 0 ||
    props.gradedAttemptsCount < props.assignment.max_attempts;

  const [retakeMode, setRetakeMode] = useState<"none" | "full" | "wrong_only">(
    "none"
  );
  const [wrongOnlyIds, setWrongOnlyIds] = useState<string[]>([]);

  if (props.latestGradedSubmission && retakeMode === "none") {
    return (
      <QuizReview
        classroomId={props.classroomId}
        enableFurigana={props.enableFurigana}
        backHref={props.backHref}
        assignmentTitle={props.assignment.title}
        score={props.latestGradedSubmission.score}
        maxScore={props.latestGradedSubmission.max_score}
        submittedAt={props.latestGradedSubmission.submitted_at}
        answersUnlocked={props.answersUnlocked}
        unlockAt={props.unlockAt}
        canRetake={canRetake}
        onRetake={() => {
          setWrongOnlyIds([]);
          setRetakeMode("full");
        }}
        onRetryWrongOnly={(ids) => {
          setWrongOnlyIds(ids);
          setRetakeMode("wrong_only");
        }}
        questions={props.questions}
        groups={props.reviewGroups}
        details={props.latestGradedSubmission.graded_details}
        reviewAnswers={props.reviewAnswers}
        bookmarkedNotes={props.bookmarkedNotes}
      />
    );
  }

  // Khi làm lại chỉ các câu sai: giữ nguyên các câu đã trả lời đúng trước đó
  let seededAnswers: Record<string, StudentAnswerValue> =
    retakeMode === "full" ? {} : props.initialDraftAnswers;

  if (retakeMode === "wrong_only" && props.latestGradedSubmission) {
    const kept: Record<string, StudentAnswerValue> = {};
    for (const detail of props.latestGradedSubmission.graded_details) {
      if (
        detail.is_correct &&
        detail.student_answer !== null &&
        detail.student_answer !== undefined
      ) {
        kept[detail.question_id] = detail.student_answer as StudentAnswerValue;
      }
    }
    seededAnswers = kept;
  }

  return (
    <QuizPlayer
      classroomId={props.classroomId}
      lessonId={props.lessonId}
      studentId={props.studentId}
      enableFurigana={props.enableFurigana}
      backHref={props.backHref}
      assignment={props.assignment}
      groups={props.groups}
      questions={props.questions}
      initialDraftAnswers={seededAnswers}
      draftStartedAt={retakeMode === "none" ? props.draftStartedAt : null}
      retryOnlyQuestionIds={
        retakeMode === "wrong_only" ? wrongOnlyIds : undefined
      }
      skipLocalDraftRestore={retakeMode !== "none"}
      onSubmitted={() => {
        setRetakeMode("none");
        setWrongOnlyIds([]);
      }}
    />
  );
}
