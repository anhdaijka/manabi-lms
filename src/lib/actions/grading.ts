"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/workspaces";

const GradeInputSchema = z.object({
  submission_id: z.string().uuid(),
  score: z.number().min(0, "Điểm không được âm.").nullable(),
  status: z.enum(["graded", "redo_requested"]),
  teacher_feedback_text: z.string().max(3000).optional().default(""),
  teacher_feedback_audio_path: z.string().optional().nullable(),
});

export async function gradeSubmissionAction(rawInput: {
  submission_id: string;
  score: number | null;
  status: "graded" | "redo_requested";
  teacher_feedback_text?: string;
  teacher_feedback_audio_path?: string | null;
}): Promise<ActionResult> {
  const parsed = GradeInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu chấm bài không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data: subRow } = await supabase
    .from("submissions")
    .select(
      "id, classroom_id, assignment_id, assignments ( max_score, lesson_id )"
    )
    .eq("id", parsed.data.submission_id)
    .maybeSingle();

  if (!subRow) {
    return { ok: false, error: "Không tìm thấy bài nộp." };
  }

  const asg =
    subRow.assignments && !Array.isArray(subRow.assignments)
      ? subRow.assignments
      : null;
  const maxScore = Number(asg?.max_score ?? 10);

  if (parsed.data.status === "graded") {
    if (
      parsed.data.score === null ||
      parsed.data.score < 0 ||
      parsed.data.score > maxScore
    ) {
      return {
        ok: false,
        error: `Điểm chấm phải nằm trong khoảng 0 đến ${maxScore}.`,
      };
    }
  } else if (
    parsed.data.score !== null &&
    (parsed.data.score < 0 || parsed.data.score > maxScore)
  ) {
    return {
      ok: false,
      error: `Điểm phải nằm trong khoảng 0 đến ${maxScore}.`,
    };
  }

  const { data: updated, error } = await supabase
    .from("submissions")
    .update({
      score: parsed.data.status === "redo_requested" ? parsed.data.score : parsed.data.score,
      max_score: maxScore,
      status: parsed.data.status,
      graded_by: user.id,
      graded_at: new Date().toISOString(),
      teacher_feedback_text: parsed.data.teacher_feedback_text?.trim() || null,
      teacher_feedback_audio_url:
        parsed.data.teacher_feedback_audio_path || null,
    })
    .eq("id", parsed.data.submission_id)
    .select("id")
    .maybeSingle();

  if (error || !updated) {
    return {
      ok: false,
      error: "Không thể lưu kết quả chấm bài (không có quyền hoặc lỗi kết nối).",
    };
  }

  revalidatePath("/studio");
  revalidatePath("/studio/grading");
  revalidatePath(`/studio/classrooms/${subRow.classroom_id}`);
  revalidatePath(`/learn/classrooms/${subRow.classroom_id}`);
  revalidatePath("/learn");
  if (asg?.lesson_id) {
    revalidatePath(
      `/learn/classrooms/${subRow.classroom_id}/lessons/${asg.lesson_id}/assignments/${subRow.assignment_id}`
    );
  }
  return { ok: true, data: undefined };
}
