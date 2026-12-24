"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_WORKSPACE_COOKIE } from "@/lib/auth/active-workspace";
import { resolveUserAccess } from "@/lib/auth/rbac";
import {
  SubjectTypeSchema,
  WorkspaceBrandingConfigSchema,
} from "@/lib/schemas/contracts";
import { SUBJECT_PRESETS } from "@/lib/constants/subjects";
import type { Json } from "@/types/database";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const CreateWorkspaceInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Tên không gian làm việc phải có ít nhất 2 ký tự.")
    .max(100, "Tên không gian làm việc tối đa 100 ký tự."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Đường dẫn (slug) phải có ít nhất 2 ký tự.")
    .max(60, "Đường dẫn (slug) tối đa 60 ký tự.")
    .regex(
      SLUG_REGEX,
      "Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang (-)."
    ),
  default_subject: SubjectTypeSchema.default("japanese"),
  bio: z.string().trim().max(500, "Giới thiệu tối đa 500 ký tự.").optional(),
});

const UpdateWorkspaceSettingsInputSchema = z.object({
  workspace_id: z.string().uuid("Workspace ID không hợp lệ."),
  name: z
    .string()
    .trim()
    .min(2, "Tên không gian làm việc phải có ít nhất 2 ký tự.")
    .max(100, "Tên không gian làm việc tối đa 100 ký tự."),
  bio: z.string().trim().max(500, "Giới thiệu tối đa 500 ký tự.").optional(),
  default_subject: SubjectTypeSchema,
  skill_tags: z
    .array(z.string().trim().min(1).max(40))
    .min(1, "Cần ít nhất 1 nhãn kỹ năng.")
    .max(20, "Tối đa 20 nhãn kỹ năng."),
});

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export async function switchActiveWorkspaceAction(
  workspaceId: string
): Promise<ActionResult<{ workspaceId: string }>> {
  const parsedId = z.string().uuid().safeParse(workspaceId);
  if (!parsedId.success) {
    return { ok: false, error: "Workspace không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Bạn cần đăng nhập." };
  }

  const access = await resolveUserAccess(supabase, user.id);
  if (access.systemRole === "student") {
    return { ok: false, error: "Bạn không có quyền truy cập Teacher Studio." };
  }

  if (!access.isPlatformAdmin) {
    const { data: membership } = await supabase
      .from("workspace_members")
      .select("workspace_id")
      .eq("workspace_id", parsedId.data)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!membership) {
      return { ok: false, error: "Bạn không thuộc Workspace này." };
    }
  } else {
    const { data: ws } = await supabase
      .from("workspaces")
      .select("id")
      .eq("id", parsedId.data)
      .maybeSingle();
    if (!ws) {
      return { ok: false, error: "Workspace không tồn tại." };
    }
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_WORKSPACE_COOKIE, parsedId.data, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  revalidatePath("/studio", "layout");
  revalidatePath("/studio");
  revalidatePath("/studio/courses");
  revalidatePath("/studio/classrooms");
  revalidatePath("/studio/grading");
  revalidatePath("/studio/settings");
  return { ok: true, data: { workspaceId: parsedId.data } };
}

export async function createWorkspaceAction(
  rawInput: z.input<typeof CreateWorkspaceInputSchema>
): Promise<ActionResult<{ workspaceId: string }>> {
  const parsed = CreateWorkspaceInputSchema.safeParse(rawInput);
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

  if (!user) {
    return { ok: false, error: "Bạn cần đăng nhập để tạo Workspace." };
  }

  const access = await resolveUserAccess(supabase, user.id);
  if (!access.isPlatformAdmin) {
    return {
      ok: false,
      error:
        "Chỉ Quản trị viên mới được tạo thêm Workspace không giới hạn. Tài khoản Giáo viên có hạn mức tối đa 1 Workspace.",
    };
  }

  const preset = SUBJECT_PRESETS[parsed.data.default_subject];
  const brandingConfig: Json = {
    skill_tags: preset.skillTags,
  };

  const { data: workspace, error: insertError } = await supabase
    .from("workspaces")
    .insert({
      owner_id: user.id,
      name: parsed.data.name,
      slug: parsed.data.slug,
      default_subject: parsed.data.default_subject,
      bio: parsed.data.bio && parsed.data.bio.length > 0 ? parsed.data.bio : null,
      branding_config_json: brandingConfig,
    })
    .select("id")
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      return {
        ok: false,
        error: "Đường dẫn (slug) này đã được sử dụng. Vui lòng chọn slug khác.",
      };
    }
    if (insertError.message.includes("TEACHER_WORKSPACE_LIMIT_REACHED")) {
      return {
        ok: false,
        error: "Tài khoản Giáo viên chỉ được sở hữu tối đa 1 Workspace.",
      };
    }
    if (insertError.code === "42501") {
      return {
        ok: false,
        error:
          "Không đủ quyền tạo Workspace trực tiếp. Vui lòng kiểm tra cấu hình quyền Admin.",
      };
    }
    return {
      ok: false,
      error: "Không thể tạo Workspace. Vui lòng thử lại sau.",
    };
  }

  // Bảo đảm Admin có bản ghi owner trong workspace_members và chuyển ngay sang Workspace mới
  await supabase
    .from("workspace_members")
    .upsert(
      { workspace_id: workspace.id, user_id: user.id, role: "owner" },
      { onConflict: "workspace_id,user_id" }
    );

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_WORKSPACE_COOKIE, workspace.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  revalidatePath("/studio", "layout");
  revalidatePath("/admin");
  return { ok: true, data: { workspaceId: workspace.id } };
}

export async function updateWorkspaceSettingsAction(
  rawInput: z.input<typeof UpdateWorkspaceSettingsInputSchema>
): Promise<ActionResult> {
  const parsed = UpdateWorkspaceSettingsInputSchema.safeParse(rawInput);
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

  if (!user) {
    return { ok: false, error: "Bạn cần đăng nhập để cập nhật cài đặt." };
  }

  const access = await resolveUserAccess(supabase, user.id);

  if (!access.isPlatformAdmin) {
    const { data: membership } = await supabase
      .from("workspace_members")
      .select("role")
      .eq("workspace_id", parsed.data.workspace_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!membership || membership.role !== "owner") {
      return {
        ok: false,
        error: "Chỉ chủ sở hữu Workspace hoặc Admin mới có quyền thay đổi cài đặt này.",
      };
    }
  }

  const { data: current } = await supabase
    .from("workspaces")
    .select("branding_config_json")
    .eq("id", parsed.data.workspace_id)
    .single();

  const existingParsed = WorkspaceBrandingConfigSchema.safeParse(
    current?.branding_config_json ?? {}
  );

  // Loại bỏ tag trùng lặp (không phân biệt hoa/thường) nhưng giữ nguyên thứ tự đầu tiên
  const seen = new Set<string>();
  const uniqueTags: string[] = [];
  for (const tag of parsed.data.skill_tags) {
    const key = tag.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      uniqueTags.push(tag);
    }
  }

  const nextBranding: Json = {
    skill_tags: uniqueTags,
    ...(existingParsed.success && existingParsed.data.logo_url
      ? { logo_url: existingParsed.data.logo_url }
      : {}),
    ...(existingParsed.success && existingParsed.data.primary_color
      ? { primary_color: existingParsed.data.primary_color }
      : {}),
  };

  const { error: updateError } = await supabase
    .from("workspaces")
    .update({
      name: parsed.data.name,
      bio:
        parsed.data.bio && parsed.data.bio.length > 0 ? parsed.data.bio : null,
      default_subject: parsed.data.default_subject,
      branding_config_json: nextBranding,
    })
    .eq("id", parsed.data.workspace_id);

  if (updateError) {
    return {
      ok: false,
      error: "Không thể lưu cài đặt Workspace. Vui lòng thử lại.",
    };
  }

  revalidatePath("/studio", "layout");
  revalidatePath("/studio/settings");
  return { ok: true, data: undefined };
}
