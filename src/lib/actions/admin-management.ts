"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/workspaces";
import {
  SubjectTypeSchema,
  SystemRoleSchema,
  WorkspaceRoleSchema,
} from "@/lib/schemas/contracts";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const SetUserRoleSchema = z.object({
  targetUserId: z.string().uuid("ID người dùng không hợp lệ."),
  isAdmin: z.boolean(),
});

const SetUserSuspendedSchema = z.object({
  targetUserId: z.string().uuid("ID người dùng không hợp lệ."),
  isSuspended: z.boolean(),
  reason: z.string().trim().max(300, "Lý do tối đa 300 ký tự.").optional(),
});

const SetClassroomActiveSchema = z.object({
  classroomId: z.string().uuid("ID lớp học không hợp lệ."),
  isActive: z.boolean(),
});

const UpdateUserProfileSchema = z.object({
  targetUserId: z.string().uuid("ID người dùng không hợp lệ."),
  fullName: z.string().trim().min(1, "Họ tên không được để trống.").max(120),
  systemRole: SystemRoleSchema,
  xpTotal: z.coerce.number().int().min(0).max(1000000).optional(),
  selectedPetId: z.string().trim().max(40).optional(),
});

const CreateWorkspaceAdminSchema = z.object({
  ownerId: z.string().uuid("Chủ sở hữu không hợp lệ."),
  name: z.string().trim().min(2, "Tên Workspace tối thiểu 2 ký tự.").max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(60)
    .regex(SLUG_REGEX, "Slug chỉ gồm chữ thường không dấu, số và dấu (-)."),
  defaultSubject: SubjectTypeSchema.default("japanese"),
  bio: z.string().trim().max(500).optional().default(""),
});

const UpdateWorkspaceAdminSchema = CreateWorkspaceAdminSchema.extend({
  workspaceId: z.string().uuid("ID Workspace không hợp lệ."),
});

const UpsertWorkspaceMemberSchema = z.object({
  workspaceId: z.string().uuid("ID Workspace không hợp lệ."),
  userEmail: z.string().trim().email("Email thành viên không hợp lệ."),
  role: WorkspaceRoleSchema,
});

const RemoveWorkspaceMemberSchema = z.object({
  workspaceId: z.string().uuid(),
  userId: z.string().uuid(),
});

const CreateCourseAdminSchema = z.object({
  workspaceId: z.string().uuid("Vui lòng chọn Workspace."),
  title: z.string().trim().min(2, "Tên khóa học tối thiểu 2 ký tự.").max(160),
  subjectType: SubjectTypeSchema.default("japanese"),
  levelTag: z.string().trim().max(40).optional().default(""),
  description: z.string().trim().max(1000).optional().default(""),
});

const UpdateCourseAdminSchema = CreateCourseAdminSchema.extend({
  courseId: z.string().uuid("ID khóa học không hợp lệ."),
  isArchived: z.boolean().default(false),
});

const CreateClassroomAdminSchema = z.object({
  courseId: z.string().uuid("Vui lòng chọn khóa học."),
  name: z.string().trim().min(2, "Tên lớp tối thiểu 2 ký tự.").max(150),
  inviteCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(4, "Mã mời lớp tối thiểu 4 ký tự.")
    .max(24, "Mã mời lớp tối đa 24 ký tự.")
    .regex(/^[A-Z0-9-]+$/, "Mã mời chỉ gồm chữ in hoa, số và dấu (-)."),
  requireApproval: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

const UpdateClassroomAdminSchema = z.object({
  classroomId: z.string().uuid("ID lớp học không hợp lệ."),
  name: z.string().trim().min(2, "Tên lớp tối thiểu 2 ký tự.").max(150),
  inviteCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(4)
    .max(24)
    .regex(/^[A-Z0-9-]+$/, "Mã mời chỉ gồm chữ in hoa, số và dấu (-)."),
  requireApproval: z.boolean(),
  isActive: z.boolean(),
});

function isMissingMigrationRpc(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  return (
    error.code === "42883" ||
    error.code === "42P01" ||
    error.code === "42703" ||
    error.code === "PGRST202"
  );
}

async function requireAdminGuard() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false as const, error: "Bạn cần đăng nhập trước." };
  }

  const { data: isAdmin, error } = await supabase.rpc("is_platform_admin");
  if (error || isAdmin !== true) {
    return {
      ok: false as const,
      error: "Chỉ Quản trị viên hệ thống mới có quyền thực hiện thao tác này.",
    };
  }

  return { ok: true as const, supabase, user };
}

function revalidateAllAdmin() {
  revalidatePath("/admin");
  revalidatePath("/studio", "layout");
  revalidatePath("/learn");
}

// ---------------- USERS CRUD ----------------

export async function adminSetUserRoleAction(
  rawInput: z.input<typeof SetUserRoleSchema>
): Promise<ActionResult> {
  const parsed = SetUserRoleSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." };
  }

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  if (parsed.data.targetUserId === guard.user.id && !parsed.data.isAdmin) {
    return { ok: false, error: "Bạn không thể tự gỡ quyền Quản trị viên của chính mình." };
  }

  const { error } = await guard.supabase.rpc("admin_set_user_role", {
    p_target_user_id: parsed.data.targetUserId,
    p_is_admin: parsed.data.isAdmin,
  });

  if (error) {
    if (isMissingMigrationRpc(error)) {
      return { ok: false, error: "Vui lòng chạy SQL Migration 012 & 013 trên Supabase trước." };
    }
    if (error.message?.includes("CANNOT_DEMOTE_SELF")) {
      return { ok: false, error: "Không thể tự gỡ quyền Quản trị viên của chính mình." };
    }
    return { ok: false, error: "Không thể cập nhật quyền người dùng." };
  }

  revalidateAllAdmin();
  return { ok: true, data: undefined };
}

export async function adminUpdateUserProfileAction(
  rawInput: z.input<typeof UpdateUserProfileSchema>
): Promise<ActionResult> {
  const parsed = UpdateUserProfileSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." };
  }

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  if (parsed.data.targetUserId === guard.user.id && parsed.data.systemRole !== "admin") {
    return { ok: false, error: "Bạn không thể tự hạ quyền Quản trị viên của chính mình." };
  }

  const { error } = await guard.supabase.rpc("admin_update_user_profile", {
    p_target_user_id: parsed.data.targetUserId,
    p_full_name: parsed.data.fullName,
    p_system_role: parsed.data.systemRole,
    p_xp_total: parsed.data.xpTotal ?? null,
    p_selected_pet_id: parsed.data.selectedPetId ?? null,
  });

  if (error) {
    if (isMissingMigrationRpc(error)) {
      return { ok: false, error: "Vui lòng chạy SQL Migration 013 trên Supabase để sửa hồ sơ & vai trò." };
    }
    if (error.message?.includes("CANNOT_DEMOTE_SELF")) {
      return { ok: false, error: "Không thể tự hạ quyền Quản trị viên của chính mình." };
    }
    return { ok: false, error: "Không thể cập nhật thông tin người dùng." };
  }

  revalidateAllAdmin();
  return { ok: true, data: undefined };
}

export async function adminDeleteUserProfileAction(
  targetUserId: string
): Promise<ActionResult> {
  const parsedId = z.string().uuid("ID người dùng không hợp lệ.").safeParse(targetUserId);
  if (!parsedId.success) return { ok: false, error: parsedId.error.issues[0]?.message ?? "ID không hợp lệ." };

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  if (parsedId.data === guard.user.id) {
    return { ok: false, error: "Bạn không thể tự xóa tài khoản của chính mình." };
  }

  const { error } = await guard.supabase.rpc("admin_delete_user_profile", {
    p_target_user_id: parsedId.data,
  });

  if (error) {
    if (isMissingMigrationRpc(error)) {
      return { ok: false, error: "Vui lòng chạy SQL Migration 013 trên Supabase để bật chức năng xóa tài khoản." };
    }
    if (error.message?.includes("CANNOT_DELETE_SELF")) {
      return { ok: false, error: "Không thể tự xóa tài khoản của chính mình." };
    }
    return { ok: false, error: "Không thể xóa hồ sơ người dùng. Có thể tài khoản vẫn đang là chủ sở hữu Workspace." };
  }

  revalidateAllAdmin();
  return { ok: true, data: undefined };
}

export async function adminSetUserSuspendedAction(
  rawInput: z.input<typeof SetUserSuspendedSchema>
): Promise<ActionResult> {
  const parsed = SetUserSuspendedSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." };
  }

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  if (parsed.data.targetUserId === guard.user.id && parsed.data.isSuspended) {
    return { ok: false, error: "Bạn không thể tự khóa tài khoản của chính mình." };
  }

  const { error } = await guard.supabase.rpc("admin_set_user_suspended", {
    p_target_user_id: parsed.data.targetUserId,
    p_is_suspended: parsed.data.isSuspended,
    p_reason: parsed.data.reason ?? null,
  });

  if (error) {
    if (isMissingMigrationRpc(error)) {
      return { ok: false, error: "Vui lòng chạy SQL Migration 012 trên Supabase trước." };
    }
    if (error.message?.includes("CANNOT_SUSPEND_SELF")) {
      return { ok: false, error: "Không thể tự khóa tài khoản của chính mình." };
    }
    return { ok: false, error: "Không thể cập nhật trạng thái tài khoản." };
  }

  revalidateAllAdmin();
  return { ok: true, data: undefined };
}

// ---------------- WORKSPACES & MEMBERS CRUD ----------------

export async function adminCreateWorkspaceAction(
  rawInput: z.input<typeof CreateWorkspaceAdminSchema>
): Promise<ActionResult<{ workspaceId: string }>> {
  const parsed = CreateWorkspaceAdminSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu Workspace không hợp lệ." };
  }

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { data, error } = await guard.supabase.rpc("admin_create_workspace", {
    p_owner_id: parsed.data.ownerId,
    p_name: parsed.data.name,
    p_slug: parsed.data.slug,
    p_default_subject: parsed.data.defaultSubject,
    p_bio: parsed.data.bio || null,
  });

  if (error) {
    if (isMissingMigrationRpc(error)) {
      return { ok: false, error: "Vui lòng chạy SQL Migration 013 trên Supabase trước." };
    }
    if (error.code === "23505") {
      return { ok: false, error: "Đường dẫn (slug) này đã tồn tại." };
    }
    if (error.message?.includes("TEACHER_WORKSPACE_LIMIT_REACHED")) {
      return {
        ok: false,
        error: "Giáo viên được chọn đã sở hữu tối đa 1 Workspace. Hãy chọn chủ sở hữu là Admin hoặc giáo viên khác.",
      };
    }
    return { ok: false, error: "Không thể tạo Workspace." };
  }

  revalidateAllAdmin();
  return { ok: true, data: { workspaceId: data } };
}

export async function adminUpdateWorkspaceAction(
  rawInput: z.input<typeof UpdateWorkspaceAdminSchema>
): Promise<ActionResult> {
  const parsed = UpdateWorkspaceAdminSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." };
  }

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { error } = await guard.supabase.rpc("admin_update_workspace", {
    p_workspace_id: parsed.data.workspaceId,
    p_name: parsed.data.name,
    p_slug: parsed.data.slug,
    p_default_subject: parsed.data.defaultSubject,
    p_owner_id: parsed.data.ownerId,
    p_bio: parsed.data.bio || null,
  });

  if (error) {
    if (isMissingMigrationRpc(error)) {
      return { ok: false, error: "Vui lòng chạy SQL Migration 013 trên Supabase trước." };
    }
    if (error.code === "23505") {
      return { ok: false, error: "Slug này đã được Workspace khác sử dụng." };
    }
    if (error.message?.includes("TEACHER_WORKSPACE_LIMIT_REACHED")) {
      return { ok: false, error: "Giáo viên được chọn đã sở hữu 1 Workspace (đạt hạn mức tối đa)." };
    }
    return { ok: false, error: "Không thể cập nhật Workspace." };
  }

  revalidateAllAdmin();
  return { ok: true, data: undefined };
}

export async function adminDeleteWorkspaceAction(
  workspaceId: string
): Promise<ActionResult> {
  const parsedId = z.string().uuid().safeParse(workspaceId);
  if (!parsedId.success) return { ok: false, error: "ID Workspace không hợp lệ." };

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { error } = await guard.supabase.rpc("admin_delete_workspace", {
    p_workspace_id: parsedId.data,
  });

  if (error) {
    if (isMissingMigrationRpc(error)) {
      return { ok: false, error: "Vui lòng chạy SQL Migration 013 trên Supabase trước." };
    }
    return { ok: false, error: "Không thể xóa Workspace." };
  }

  revalidateAllAdmin();
  return { ok: true, data: undefined };
}

export async function adminUpsertWorkspaceMemberAction(
  rawInput: z.input<typeof UpsertWorkspaceMemberSchema>
): Promise<ActionResult> {
  const parsed = UpsertWorkspaceMemberSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu thành viên không hợp lệ." };
  }

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { error } = await guard.supabase.rpc("admin_upsert_workspace_member", {
    p_workspace_id: parsed.data.workspaceId,
    p_user_email: parsed.data.userEmail,
    p_role: parsed.data.role,
  });

  if (error) {
    if (isMissingMigrationRpc(error)) {
      return { ok: false, error: "Vui lòng chạy SQL Migration 013 trên Supabase trước." };
    }
    if (error.message?.includes("USER_NOT_FOUND")) {
      return { ok: false, error: "Không tìm thấy tài khoản nào khớp email này." };
    }
    return { ok: false, error: "Không thể thêm hoặc cập nhật thành viên Workspace." };
  }

  revalidateAllAdmin();
  return { ok: true, data: undefined };
}

export async function adminRemoveWorkspaceMemberAction(
  rawInput: z.input<typeof RemoveWorkspaceMemberSchema>
): Promise<ActionResult> {
  const parsed = RemoveWorkspaceMemberSchema.safeParse(rawInput);
  if (!parsed.success) return { ok: false, error: "Dữ liệu không hợp lệ." };

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { error } = await guard.supabase.rpc("admin_remove_workspace_member", {
    p_workspace_id: parsed.data.workspaceId,
    p_user_id: parsed.data.userId,
  });

  if (error) {
    if (error.message?.includes("CANNOT_REMOVE_WORKSPACE_OWNER")) {
      return { ok: false, error: "Không thể gỡ Chủ sở hữu hiện tại. Hãy chuyển quyền sở hữu Workspace trước." };
    }
    return { ok: false, error: "Không thể gỡ thành viên khỏi Workspace." };
  }

  revalidateAllAdmin();
  return { ok: true, data: undefined };
}

// ---------------- COURSES CRUD ----------------

export async function adminCreateCourseAction(
  rawInput: z.input<typeof CreateCourseAdminSchema>
): Promise<ActionResult<{ courseId: string }>> {
  const parsed = CreateCourseAdminSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu khóa học không hợp lệ." };
  }

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { data, error } = await guard.supabase.rpc("admin_create_course", {
    p_workspace_id: parsed.data.workspaceId,
    p_title: parsed.data.title,
    p_subject_type: parsed.data.subjectType,
    p_level_tag: parsed.data.levelTag || null,
    p_description: parsed.data.description || null,
  });

  if (error) {
    if (isMissingMigrationRpc(error)) {
      return { ok: false, error: "Vui lòng chạy SQL Migration 013 trên Supabase trước." };
    }
    return { ok: false, error: "Không thể tạo khóa học." };
  }

  revalidateAllAdmin();
  return { ok: true, data: { courseId: data } };
}

export async function adminUpdateCourseAction(
  rawInput: z.input<typeof UpdateCourseAdminSchema>
): Promise<ActionResult> {
  const parsed = UpdateCourseAdminSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." };
  }

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { error } = await guard.supabase.rpc("admin_update_course", {
    p_course_id: parsed.data.courseId,
    p_workspace_id: parsed.data.workspaceId,
    p_title: parsed.data.title,
    p_subject_type: parsed.data.subjectType,
    p_level_tag: parsed.data.levelTag || null,
    p_description: parsed.data.description || null,
    p_is_archived: parsed.data.isArchived,
  });

  if (error) {
    if (isMissingMigrationRpc(error)) {
      return { ok: false, error: "Vui lòng chạy SQL Migration 013 trên Supabase trước." };
    }
    return { ok: false, error: "Không thể cập nhật khóa học." };
  }

  revalidateAllAdmin();
  return { ok: true, data: undefined };
}

export async function adminDeleteCourseAction(
  courseId: string
): Promise<ActionResult> {
  const parsedId = z.string().uuid().safeParse(courseId);
  if (!parsedId.success) return { ok: false, error: "ID khóa học không hợp lệ." };

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { error } = await guard.supabase.rpc("admin_delete_course", {
    p_course_id: parsedId.data,
  });

  if (error) {
    if (isMissingMigrationRpc(error)) {
      return { ok: false, error: "Vui lòng chạy SQL Migration 013 trên Supabase trước." };
    }
    return { ok: false, error: "Không thể xóa khóa học." };
  }

  revalidateAllAdmin();
  return { ok: true, data: undefined };
}

// ---------------- CLASSROOMS CRUD ----------------

export async function adminSetClassroomActiveAction(
  rawInput: z.input<typeof SetClassroomActiveSchema>
): Promise<ActionResult> {
  const parsed = SetClassroomActiveSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." };
  }

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { error } = await guard.supabase.rpc("admin_set_classroom_active", {
    p_classroom_id: parsed.data.classroomId,
    p_is_active: parsed.data.isActive,
  });

  if (error) {
    if (isMissingMigrationRpc(error)) {
      return { ok: false, error: "Vui lòng chạy SQL Migration 012 trên Supabase trước." };
    }
    return { ok: false, error: "Không thể cập nhật trạng thái lớp học." };
  }

  revalidateAllAdmin();
  return { ok: true, data: undefined };
}

export async function adminCreateClassroomAction(
  rawInput: z.input<typeof CreateClassroomAdminSchema>
): Promise<ActionResult<{ classroomId: string }>> {
  const parsed = CreateClassroomAdminSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu lớp học không hợp lệ." };
  }

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { data, error } = await guard.supabase.rpc("admin_create_classroom", {
    p_course_id: parsed.data.courseId,
    p_name: parsed.data.name,
    p_invite_code: parsed.data.inviteCode,
    p_require_approval: parsed.data.requireApproval,
    p_is_active: parsed.data.isActive,
  });

  if (error) {
    if (isMissingMigrationRpc(error)) {
      return { ok: false, error: "Vui lòng chạy SQL Migration 013 trên Supabase trước." };
    }
    if (error.code === "23505") {
      return { ok: false, error: "Mã mời lớp này đã tồn tại. Vui lòng chọn mã khác." };
    }
    return { ok: false, error: "Không thể tạo lớp học." };
  }

  revalidateAllAdmin();
  return { ok: true, data: { classroomId: data } };
}

export async function adminUpdateClassroomAction(
  rawInput: z.input<typeof UpdateClassroomAdminSchema>
): Promise<ActionResult> {
  const parsed = UpdateClassroomAdminSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu lớp học không hợp lệ." };
  }

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { error } = await guard.supabase.rpc("admin_update_classroom", {
    p_classroom_id: parsed.data.classroomId,
    p_name: parsed.data.name,
    p_invite_code: parsed.data.inviteCode,
    p_require_approval: parsed.data.requireApproval,
    p_is_active: parsed.data.isActive,
  });

  if (error) {
    if (isMissingMigrationRpc(error)) {
      return { ok: false, error: "Vui lòng chạy SQL Migration 013 trên Supabase trước." };
    }
    if (error.code === "23505") {
      return { ok: false, error: "Mã mời lớp này đã tồn tại." };
    }
    return { ok: false, error: "Không thể cập nhật lớp học." };
  }

  revalidateAllAdmin();
  return { ok: true, data: undefined };
}

export async function adminDeleteClassroomAction(
  classroomId: string
): Promise<ActionResult> {
  const parsedId = z.string().uuid().safeParse(classroomId);
  if (!parsedId.success) return { ok: false, error: "ID lớp học không hợp lệ." };

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { error } = await guard.supabase.rpc("admin_delete_classroom", {
    p_classroom_id: parsedId.data,
  });

  if (error) {
    if (isMissingMigrationRpc(error)) {
      return { ok: false, error: "Vui lòng chạy SQL Migration 013 trên Supabase trước." };
    }
    return { ok: false, error: "Không thể xóa lớp học." };
  }

  revalidateAllAdmin();
  return { ok: true, data: undefined };
}
