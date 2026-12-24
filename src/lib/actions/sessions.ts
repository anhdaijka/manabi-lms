"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { AttendanceMapSchema } from "@/lib/schemas/contracts";
import type { ActionResult } from "@/lib/actions/workspaces";
import type { Json } from "@/types/database";

const SessionInputSchema = z.object({
  classroom_id: z.string().uuid(),
  session_number: z.coerce.number().int().positive().nullable().optional(),
  session_date: z.string().min(1, "Vui lòng chọn ngày học."),
  title: z.string().trim().min(1, "Vui lòng nhập tiêu đề buổi học.").max(200),
  summary: z.string().trim().max(3000).optional(),
  linked_lesson_ids: z.array(z.string().uuid()).default([]),
  linked_assignment_ids: z.array(z.string().uuid()).default([]),
  attendance: AttendanceMapSchema,
});

function asNonNullJson(value: unknown): NonNullable<Json> {
  return JSON.parse(JSON.stringify(value)) as NonNullable<Json>;
}

export async function createClassSessionAction(
  rawInput: z.input<typeof SessionInputSchema>
): Promise<ActionResult<{ id: string }>> {
  const parsed = SessionInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu buổi học không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data, error } = await supabase
    .from("class_sessions")
    .insert({
      classroom_id: parsed.data.classroom_id,
      session_number: parsed.data.session_number ?? null,
      session_date: parsed.data.session_date,
      title: parsed.data.title,
      summary: parsed.data.summary || null,
      linked_lesson_ids: parsed.data.linked_lesson_ids,
      linked_assignment_ids: parsed.data.linked_assignment_ids,
      attendance_json: asNonNullJson(parsed.data.attendance),
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: "Không thể lưu buổi học." };
  }

  revalidatePath(`/studio/classrooms/${parsed.data.classroom_id}/sessions`);
  revalidatePath(`/learn/classrooms/${parsed.data.classroom_id}/sessions`);
  return { ok: true, data: { id: data.id } };
}

export async function updateClassSessionAction(
  sessionId: string,
  rawInput: z.input<typeof SessionInputSchema>
): Promise<ActionResult> {
  const parsed = SessionInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu buổi học không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("class_sessions")
    .update({
      session_number: parsed.data.session_number ?? null,
      session_date: parsed.data.session_date,
      title: parsed.data.title,
      summary: parsed.data.summary || null,
      linked_lesson_ids: parsed.data.linked_lesson_ids,
      linked_assignment_ids: parsed.data.linked_assignment_ids,
      attendance_json: asNonNullJson(parsed.data.attendance),
    })
    .eq("id", sessionId)
    .eq("classroom_id", parsed.data.classroom_id);

  if (error) {
    return { ok: false, error: "Không thể cập nhật buổi học." };
  }

  revalidatePath(`/studio/classrooms/${parsed.data.classroom_id}/sessions`);
  revalidatePath(`/learn/classrooms/${parsed.data.classroom_id}/sessions`);
  return { ok: true, data: undefined };
}

export async function deleteClassSessionAction(
  classroomId: string,
  sessionId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("class_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("classroom_id", classroomId);

  if (error) {
    return { ok: false, error: "Không thể xóa buổi học." };
  }

  revalidatePath(`/studio/classrooms/${classroomId}/sessions`);
  revalidatePath(`/learn/classrooms/${classroomId}/sessions`);
  return { ok: true, data: undefined };
}
