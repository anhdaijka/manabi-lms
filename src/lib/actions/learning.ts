"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/workspaces";

const SaveNoteSchema = z.object({
  classroom_id: z.string().uuid(),
  lesson_id: z.string().uuid(),
  content: z.string().max(20000),
});

const ToggleCompleteSchema = z.object({
  classroom_id: z.string().uuid(),
  lesson_id: z.string().uuid(),
  is_completed: z.boolean(),
});

export async function saveLessonNoteAction(
  rawInput: z.input<typeof SaveNoteSchema>
): Promise<ActionResult> {
  const parsed = SaveNoteSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: "Nội dung ghi chú không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase.from("lesson_notes").upsert(
    {
      classroom_id: parsed.data.classroom_id,
      lesson_id: parsed.data.lesson_id,
      student_id: user.id,
      content: parsed.data.content,
    },
    { onConflict: "classroom_id,lesson_id,student_id" }
  );

  if (error) {
    return { ok: false, error: "Không thể lưu ghi chú." };
  }

  return { ok: true, data: undefined };
}

export async function toggleLessonCompleteAction(
  rawInput: z.input<typeof ToggleCompleteSchema>
): Promise<ActionResult> {
  const parsed = ToggleCompleteSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: "Dữ liệu không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const now = new Date().toISOString();
  const { error } = await supabase.from("lesson_progress").upsert(
    {
      classroom_id: parsed.data.classroom_id,
      lesson_id: parsed.data.lesson_id,
      student_id: user.id,
      is_completed: parsed.data.is_completed,
      completed_at: parsed.data.is_completed ? now : null,
      last_accessed_at: now,
    },
    { onConflict: "classroom_id,lesson_id,student_id" }
  );

  if (error) {
    return { ok: false, error: "Không thể cập nhật tiến độ bài học." };
  }

  revalidatePath(`/learn/classrooms/${parsed.data.classroom_id}`);
  revalidatePath(
    `/learn/classrooms/${parsed.data.classroom_id}/lessons/${parsed.data.lesson_id}`
  );
  return { ok: true, data: undefined };
}
