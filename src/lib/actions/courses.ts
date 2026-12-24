"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  CourseSettingsSchema,
  SubjectTypeSchema,
} from "@/lib/schemas/contracts";
import type { ActionResult } from "@/lib/actions/workspaces";
import type { Json } from "@/types/database";

const CourseInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Tên khóa học phải có ít nhất 2 ký tự.")
    .max(200, "Tên khóa học tối đa 200 ký tự."),
  description: z.string().trim().max(2000).optional(),
  subject_type: SubjectTypeSchema,
  level_tag: z.string().trim().max(40).optional(),
  settings: CourseSettingsSchema,
});

const CreateCourseSchema = CourseInputSchema.extend({
  workspace_id: z.string().uuid(),
});

const UpdateCourseSchema = CourseInputSchema.extend({
  course_id: z.string().uuid(),
});

const CloneCourseSchema = z.object({
  source_course_id: z.string().uuid(),
  new_title: z
    .string()
    .trim()
    .min(2, "Tên khóa học mới phải có ít nhất 2 ký tự.")
    .max(200, "Tên khóa học mới tối đa 200 ký tự."),
});

function buildSettingsJson(
  settings: z.infer<typeof CourseSettingsSchema>
): NonNullable<Json> {
  const result: Record<string, Json> = {
    enable_furigana: settings.enable_furigana,
    enable_tts: settings.enable_tts,
    tts_lang: settings.tts_lang,
  };
  if (settings.skill_tags && settings.skill_tags.length > 0) {
    result.skill_tags = settings.skill_tags;
  }
  return result;
}

export async function createCourseAction(
  rawInput: z.input<typeof CreateCourseSchema>
): Promise<ActionResult<{ courseId: string }>> {
  const parsed = CreateCourseSchema.safeParse(rawInput);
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

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", parsed.data.workspace_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "owner") {
    return {
      ok: false,
      error: "Bạn không có quyền tạo khóa học trong Workspace này.",
    };
  }

  const { data, error } = await supabase
    .from("courses")
    .insert({
      workspace_id: parsed.data.workspace_id,
      title: parsed.data.title,
      description: parsed.data.description || null,
      subject_type: parsed.data.subject_type,
      level_tag: parsed.data.level_tag || null,
      settings_json: buildSettingsJson(parsed.data.settings),
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: "Không thể tạo khóa học. Vui lòng thử lại." };
  }

  revalidatePath("/studio");
  revalidatePath("/studio/courses");
  return { ok: true, data: { courseId: data.id } };
}

export async function updateCourseAction(
  rawInput: z.input<typeof UpdateCourseSchema>
): Promise<ActionResult> {
  const parsed = UpdateCourseSchema.safeParse(rawInput);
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

  const { data: course } = await supabase
    .from("courses")
    .select("workspace_id")
    .eq("id", parsed.data.course_id)
    .maybeSingle();

  if (!course) {
    return { ok: false, error: "Không tìm thấy khóa học." };
  }

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", course.workspace_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "owner") {
    return { ok: false, error: "Bạn không có quyền chỉnh sửa khóa học này." };
  }

  const { error } = await supabase
    .from("courses")
    .update({
      title: parsed.data.title,
      description: parsed.data.description || null,
      subject_type: parsed.data.subject_type,
      level_tag: parsed.data.level_tag || null,
      settings_json: buildSettingsJson(parsed.data.settings),
    })
    .eq("id", parsed.data.course_id);

  if (error) {
    return { ok: false, error: "Không thể cập nhật khóa học." };
  }

  revalidatePath("/studio/courses");
  revalidatePath(`/studio/courses/${parsed.data.course_id}`);
  return { ok: true, data: undefined };
}

export async function toggleArchiveCourseAction(
  courseId: string,
  isArchived: boolean
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("courses")
    .update({ is_archived: isArchived })
    .eq("id", courseId);

  if (error) {
    return { ok: false, error: "Không thể cập nhật trạng thái lưu trữ." };
  }

  revalidatePath("/studio");
  revalidatePath("/studio/courses");
  return { ok: true, data: undefined };
}

export async function cloneCourseAction(
  rawInput: z.input<typeof CloneCourseSchema>
): Promise<ActionResult<{ courseId: string }>> {
  const parsed = CloneCourseSchema.safeParse(rawInput);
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

  const { data, error } = await supabase.rpc("clone_course", {
    p_source_course_id: parsed.data.source_course_id,
    p_new_title: parsed.data.new_title,
  });

  if (error || !data) {
    return {
      ok: false,
      error: error?.message || "Không thể nhân bản khóa học.",
    };
  }

  revalidatePath("/studio");
  revalidatePath("/studio/courses");
  return { ok: true, data: { courseId: data } };
}
