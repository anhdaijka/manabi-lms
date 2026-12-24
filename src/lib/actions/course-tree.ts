"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/workspaces";

const CreateModuleSchema = z.object({
  course_id: z.string().uuid(),
  title: z.string().trim().min(1, "Vui lòng nhập tên Module.").max(200),
  description: z.string().trim().max(1000).optional(),
  sort_order: z.number().int().min(0).default(0),
});

const UpdateModuleSchema = z.object({
  module_id: z.string().uuid(),
  course_id: z.string().uuid(),
  title: z.string().trim().min(1, "Vui lòng nhập tên Module.").max(200),
  description: z.string().trim().max(1000).optional(),
});

const CreateLessonSchema = z.object({
  course_id: z.string().uuid(),
  module_id: z.string().uuid(),
  title: z.string().trim().min(1, "Vui lòng nhập tên bài học.").max(200),
  skill_tag: z.string().trim().max(40).optional(),
  estimated_minutes: z.coerce.number().int().min(0).max(600).default(15),
  sort_order: z.number().int().min(0).default(0),
});

const UpdateLessonSchema = z.object({
  lesson_id: z.string().uuid(),
  course_id: z.string().uuid(),
  title: z.string().trim().min(1, "Vui lòng nhập tên bài học.").max(200),
  skill_tag: z.string().trim().max(40).optional(),
  summary: z.string().trim().max(2000).optional(),
  estimated_minutes: z.coerce.number().int().min(0).max(600).default(15),
});

export async function createModuleAction(
  rawInput: z.input<typeof CreateModuleSchema>
): Promise<ActionResult<{ id: string }>> {
  const parsed = CreateModuleSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data, error } = await supabase
    .from("modules")
    .insert({
      course_id: parsed.data.course_id,
      title: parsed.data.title,
      description: parsed.data.description || null,
      sort_order: parsed.data.sort_order,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: "Không thể tạo Module mới." };
  }

  revalidatePath(`/studio/courses/${parsed.data.course_id}`);
  return { ok: true, data: { id: data.id } };
}

export async function updateModuleAction(
  rawInput: z.input<typeof UpdateModuleSchema>
): Promise<ActionResult> {
  const parsed = UpdateModuleSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("modules")
    .update({
      title: parsed.data.title,
      description: parsed.data.description || null,
    })
    .eq("id", parsed.data.module_id);

  if (error) {
    return { ok: false, error: "Không thể cập nhật Module." };
  }

  revalidatePath(`/studio/courses/${parsed.data.course_id}`);
  return { ok: true, data: undefined };
}

export async function deleteModuleAction(
  courseId: string,
  moduleId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase.from("modules").delete().eq("id", moduleId);
  if (error) {
    return { ok: false, error: "Không thể xóa Module." };
  }

  revalidatePath(`/studio/courses/${courseId}`);
  return { ok: true, data: undefined };
}

export async function reorderModulesAction(
  courseId: string,
  orderedModuleIds: string[]
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const results = await Promise.all(
    orderedModuleIds.map((id, index) =>
      supabase
        .from("modules")
        .update({ sort_order: index })
        .eq("id", id)
        .eq("course_id", courseId)
    )
  );

  if (results.some((r) => r.error)) {
    return { ok: false, error: "Không thể cập nhật thứ tự Module." };
  }

  revalidatePath(`/studio/courses/${courseId}`);
  return { ok: true, data: undefined };
}

export async function createLessonAction(
  rawInput: z.input<typeof CreateLessonSchema>
): Promise<ActionResult<{ id: string }>> {
  const parsed = CreateLessonSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data, error } = await supabase
    .from("lessons")
    .insert({
      module_id: parsed.data.module_id,
      title: parsed.data.title,
      skill_tag: parsed.data.skill_tag || null,
      estimated_minutes: parsed.data.estimated_minutes,
      sort_order: parsed.data.sort_order,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: "Không thể tạo bài học mới." };
  }

  revalidatePath(`/studio/courses/${parsed.data.course_id}`);
  return { ok: true, data: { id: data.id } };
}

export async function updateLessonAction(
  rawInput: z.input<typeof UpdateLessonSchema>
): Promise<ActionResult> {
  const parsed = UpdateLessonSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("lessons")
    .update({
      title: parsed.data.title,
      skill_tag: parsed.data.skill_tag || null,
      summary: parsed.data.summary || null,
      estimated_minutes: parsed.data.estimated_minutes,
    })
    .eq("id", parsed.data.lesson_id);

  if (error) {
    return { ok: false, error: "Không thể cập nhật bài học." };
  }

  revalidatePath(`/studio/courses/${parsed.data.course_id}`);
  revalidatePath(
    `/studio/courses/${parsed.data.course_id}/lessons/${parsed.data.lesson_id}`
  );
  return { ok: true, data: undefined };
}

export async function deleteLessonAction(
  courseId: string,
  lessonId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase.from("lessons").delete().eq("id", lessonId);
  if (error) {
    return { ok: false, error: "Không thể xóa bài học." };
  }

  revalidatePath(`/studio/courses/${courseId}`);
  return { ok: true, data: undefined };
}

export async function reorderLessonsAction(
  courseId: string,
  moduleId: string,
  orderedLessonIds: string[]
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const results = await Promise.all(
    orderedLessonIds.map((id, index) =>
      supabase
        .from("lessons")
        .update({ sort_order: index })
        .eq("id", id)
        .eq("module_id", moduleId)
    )
  );

  if (results.some((r) => r.error)) {
    return { ok: false, error: "Không thể cập nhật thứ tự bài học." };
  }

  revalidatePath(`/studio/courses/${courseId}`);
  return { ok: true, data: undefined };
}
