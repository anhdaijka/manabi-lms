"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { StudentAnswerValue } from "@/lib/schemas/contracts";
import type { ActionResult } from "@/lib/actions/workspaces";
import type { Json } from "@/types/database";

function asNonNullJson(value: unknown): NonNullable<Json> {
  return JSON.parse(JSON.stringify(value)) as NonNullable<Json>;
}

export async function saveQuizDraftAction({
  classroomId,
  assignmentId,
  answersJson,
}: {
  classroomId: string;
  assignmentId: string;
  answersJson: Record<string, StudentAnswerValue>;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data: existingDraft } = await supabase
    .from("submissions")
    .select("id")
    .eq("classroom_id", classroomId)
    .eq("assignment_id", assignmentId)
    .eq("student_id", user.id)
    .eq("status", "in_progress")
    .order("attempt_number", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingDraft) {
    const { error } = await supabase
      .from("submissions")
      .update({ answers_json: asNonNullJson(answersJson) })
      .eq("id", existingDraft.id);
    if (error) return { ok: false, error: "Không thể lưu nháp." };
    return { ok: true, data: undefined };
  }

  const { data: latest } = await supabase
    .from("submissions")
    .select("attempt_number")
    .eq("classroom_id", classroomId)
    .eq("assignment_id", assignmentId)
    .eq("student_id", user.id)
    .order("attempt_number", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextAttempt = (latest?.attempt_number ?? 0) + 1;
  const { error } = await supabase.from("submissions").insert({
    classroom_id: classroomId,
    assignment_id: assignmentId,
    student_id: user.id,
    attempt_number: nextAttempt,
    status: "in_progress",
    answers_json: asNonNullJson(answersJson),
  });

  if (error) return { ok: false, error: "Không thể lưu nháp." };
  return { ok: true, data: undefined };
}

export async function resetQuizDraftAction({
  classroomId,
  assignmentId,
}: {
  classroomId: string;
  assignmentId: string;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("submissions")
    .update({ answers_json: asNonNullJson({}) })
    .eq("classroom_id", classroomId)
    .eq("assignment_id", assignmentId)
    .eq("student_id", user.id)
    .eq("status", "in_progress");

  if (error) return { ok: false, error: "Không thể đặt lại bản nháp." };
  return { ok: true, data: undefined };
}

export async function checkPracticeQuestionAction({
  classroomId,
  assignmentId,
  questionId,
  studentAnswer,
}: {
  classroomId: string;
  assignmentId: string;
  questionId: string;
  studentAnswer: StudentAnswerValue;
}): Promise<
  ActionResult<{
    isCorrect: boolean;
    hint: string | null;
  }>
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data, error } = await supabase.rpc("check_practice_question", {
    p_classroom_id: classroomId,
    p_assignment_id: assignmentId,
    p_question_id: questionId,
    p_student_answer: asNonNullJson(studentAnswer),
  });

  if (error || !data || data.length === 0) {
    return {
      ok: false,
      error: error?.message || "Không thể kiểm tra câu hỏi này.",
    };
  }

  const row = data[0];
  return {
    ok: true,
    data: {
      isCorrect: row.is_correct,
      hint: row.explanation,
    },
  };
}

export async function submitQuizAction({
  classroomId,
  lessonId,
  assignmentId,
  answersJson,
}: {
  classroomId: string;
  lessonId: string;
  assignmentId: string;
  answersJson: Record<string, StudentAnswerValue>;
}): Promise<
  ActionResult<{
    submissionId: string;
    score: number;
    maxScore: number;
  }>
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data, error } = await supabase.rpc("grade_and_submit_quiz", {
    p_classroom_id: classroomId,
    p_assignment_id: assignmentId,
    p_answers_json: asNonNullJson(answersJson),
  });

  if (error || !data || data.length === 0) {
    return {
      ok: false,
      error: error?.message || "Không thể nộp bài. Vui lòng thử lại.",
    };
  }

  const row = data[0];
  revalidatePath(
    `/learn/classrooms/${classroomId}/lessons/${lessonId}/assignments/${assignmentId}`
  );
  revalidatePath(`/learn/classrooms/${classroomId}/lessons/${lessonId}`);
  revalidatePath(`/learn/classrooms/${classroomId}`);
  revalidatePath("/learn");
  revalidatePath("/learn/mistakes");

  return {
    ok: true,
    data: {
      submissionId: row.submission_id,
      score: Number(row.score),
      maxScore: Number(row.max_score),
    },
  };
}

const BookmarkSchema = z.object({
  classroomId: z.string().uuid(),
  questionId: z.string().uuid(),
  noteForTeacher: z.string().trim().max(1000),
});

export async function saveQuestionBookmarkAction(
  rawInput: z.input<typeof BookmarkSchema>
): Promise<ActionResult> {
  const parsed = BookmarkSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: "Ghi chú không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase.from("student_bookmarks").upsert(
    {
      classroom_id: parsed.data.classroomId,
      student_id: user.id,
      question_id: parsed.data.questionId,
      note_for_teacher: parsed.data.noteForTeacher || null,
      is_resolved: false,
    },
    { onConflict: "classroom_id,student_id,question_id" }
  );

  if (error) {
    return { ok: false, error: "Không thể gửi câu hỏi cho Sensei." };
  }

  return { ok: true, data: undefined };
}
