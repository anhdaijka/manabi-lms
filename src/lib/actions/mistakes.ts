"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { StudentAnswerValue } from "@/lib/schemas/contracts";
import type { ActionResult } from "@/lib/actions/workspaces";
import type { Json } from "@/types/database";

function asNonNullJson(value: unknown): NonNullable<Json> {
  return JSON.parse(JSON.stringify(value)) as NonNullable<Json>;
}

export async function reviewMistakeAnswerAction({
  mistakeId,
  studentAnswer,
}: {
  mistakeId: string;
  studentAnswer: StudentAnswerValue;
}): Promise<
  ActionResult<{
    isCorrect: boolean;
    consecutiveCorrect: number;
    isMastered: boolean;
    cooldownSkipped: boolean;
    correctAnswer: Record<string, unknown>;
    explanation: string | null;
  }>
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data, error } = await supabase.rpc("review_mistake_question", {
    p_mistake_id: mistakeId,
    p_student_answer: asNonNullJson(studentAnswer),
  });

  if (error || !data || data.length === 0) {
    return {
      ok: false,
      error: error?.message || "Không thể chấm câu ôn tập.",
    };
  }

  const row = data[0];
  revalidatePath("/learn/mistakes");
  return {
    ok: true,
    data: {
      isCorrect: row.is_correct,
      consecutiveCorrect: row.consecutive_correct,
      isMastered: row.is_mastered,
      cooldownSkipped: row.cooldown_skipped,
      correctAnswer:
        row.correct_answer_json &&
        typeof row.correct_answer_json === "object" &&
        !Array.isArray(row.correct_answer_json)
          ? (row.correct_answer_json as Record<string, unknown>)
          : {},
      explanation: row.explanation,
    },
  };
}
