"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/workspaces";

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

function isMissingMigration012(error: { code?: string; message?: string } | null): boolean {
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

export async function adminSetUserRoleAction(
  rawInput: z.input<typeof SetUserRoleSchema>
): Promise<ActionResult> {
  const parsed = SetUserRoleSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    };
  }

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  if (parsed.data.targetUserId === guard.user.id && !parsed.data.isAdmin) {
    return {
      ok: false,
      error: "Bạn không thể tự gỡ quyền Quản trị viên của chính mình.",
    };
  }

  const { error } = await guard.supabase.rpc("admin_set_user_role", {
    p_target_user_id: parsed.data.targetUserId,
    p_is_admin: parsed.data.isAdmin,
  });

  if (error) {
    if (isMissingMigration012(error)) {
      return {
        ok: false,
        error:
          "Vui lòng chạy SQL Migration 012 trên Supabase trước để bật tính năng phân quyền Admin.",
      };
    }
    if (error.message?.includes("CANNOT_DEMOTE_SELF")) {
      return {
        ok: false,
        error: "Không thể tự gỡ quyền Quản trị viên của chính mình.",
      };
    }
    return {
      ok: false,
      error: "Không thể cập nhật quyền người dùng. Vui lòng thử lại.",
    };
  }

  revalidatePath("/admin");
  return { ok: true, data: undefined };
}

export async function adminSetUserSuspendedAction(
  rawInput: z.input<typeof SetUserSuspendedSchema>
): Promise<ActionResult> {
  const parsed = SetUserSuspendedSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    };
  }

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  if (parsed.data.targetUserId === guard.user.id && parsed.data.isSuspended) {
    return {
      ok: false,
      error: "Bạn không thể tự khóa tài khoản của chính mình.",
    };
  }

  const { error } = await guard.supabase.rpc("admin_set_user_suspended", {
    p_target_user_id: parsed.data.targetUserId,
    p_is_suspended: parsed.data.isSuspended,
    p_reason: parsed.data.reason ?? null,
  });

  if (error) {
    if (isMissingMigration012(error)) {
      return {
        ok: false,
        error:
          "Vui lòng chạy SQL Migration 012 trên Supabase trước để bật tính năng khóa/mở tài khoản.",
      };
    }
    if (error.message?.includes("CANNOT_SUSPEND_SELF")) {
      return {
        ok: false,
        error: "Không thể tự khóa tài khoản của chính mình.",
      };
    }
    return {
      ok: false,
      error: "Không thể cập nhật trạng thái tài khoản. Vui lòng thử lại.",
    };
  }

  revalidatePath("/admin");
  return { ok: true, data: undefined };
}

export async function adminSetClassroomActiveAction(
  rawInput: z.input<typeof SetClassroomActiveSchema>
): Promise<ActionResult> {
  const parsed = SetClassroomActiveSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    };
  }

  const guard = await requireAdminGuard();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { error } = await guard.supabase.rpc("admin_set_classroom_active", {
    p_classroom_id: parsed.data.classroomId,
    p_is_active: parsed.data.isActive,
  });

  if (error) {
    if (isMissingMigration012(error)) {
      return {
        ok: false,
        error:
          "Vui lòng chạy SQL Migration 012 trên Supabase trước để điều khiển trạng thái lớp học.",
      };
    }
    return {
      ok: false,
      error: "Không thể cập nhật trạng thái lớp học. Vui lòng thử lại.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/learn");
  revalidatePath("/studio");
  return { ok: true, data: undefined };
}
