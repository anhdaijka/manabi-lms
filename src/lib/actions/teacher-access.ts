"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { SubjectTypeSchema } from "@/lib/schemas/contracts";
import type { ActionResult } from "@/lib/actions/workspaces";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const INVITE_CODE_REGEX = /^[A-Z0-9][A-Z0-9-]{4,30}[A-Z0-9]$/;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateInviteCode(): string {
  const bytes = randomBytes(6);
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `GV-${suffix}`;
}

function isMissingMigrationError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "42883" ||
    error.code === "PGRST202" ||
    error.code === "PGRST205"
  );
}

const WorkspaceDetailsSchema = z.object({
  workspace_name: z
    .string()
    .trim()
    .min(2, "Tên không gian dạy học phải có ít nhất 2 ký tự.")
    .max(100, "Tên không gian dạy học tối đa 100 ký tự."),
  workspace_slug: z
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

const RedeemInviteSchema = WorkspaceDetailsSchema.extend({
  code: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase().replace(/\s+/g, ""))
    .pipe(
      z
        .string()
        .min(6, "Mã mời giáo viên phải có ít nhất 6 ký tự.")
        .max(32, "Mã mời giáo viên tối đa 32 ký tự.")
        .regex(
          INVITE_CODE_REGEX,
          "Mã mời chỉ gồm chữ in hoa, số và dấu gạch ngang (-)."
        )
    ),
});

const ReviewRequestSchema = z.object({
  requestId: z.string().uuid("Mã đơn đăng ký không hợp lệ."),
  adminNote: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự.").optional(),
});

const CreateInviteCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val ? val.toUpperCase().replace(/\s+/g, "") : "")),
  note: z.string().trim().max(200, "Ghi chú tối đa 200 ký tự.").optional(),
  max_uses: z.coerce
    .number()
    .int("Số lượt dùng phải là số nguyên.")
    .min(1, "Số lượt dùng tối thiểu là 1.")
    .max(100, "Số lượt dùng tối đa là 100.")
    .default(1),
  expires_at: z.string().trim().optional(),
});

const ToggleInviteCodeSchema = z.object({
  id: z.string().uuid("ID mã mời không hợp lệ."),
  isActive: z.boolean(),
});

async function requirePlatformAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false as const,
      error: "Bạn cần đăng nhập để thực hiện thao tác này.",
    };
  }

  const { data: isAdmin, error } = await supabase.rpc("is_platform_admin");
  if (error) {
    if (isMissingMigrationError(error)) {
      return {
        ok: false as const,
        error:
          "Hệ thống chưa chạy SQL Migration 010 trên Supabase. Vui lòng cập nhật cơ sở dữ liệu trước.",
      };
    }
    return {
      ok: false as const,
      error: "Không thể xác minh quyền quản trị viên.",
    };
  }

  if (isAdmin !== true) {
    return {
      ok: false as const,
      error: "Bạn không có quyền quản trị hệ thống.",
    };
  }

  return { ok: true as const, supabase, user };
}

export async function submitTeacherRequestAction(
  rawInput: z.input<typeof WorkspaceDetailsSchema>
): Promise<ActionResult<{ requestId: string }>> {
  const parsed = WorkspaceDetailsSchema.safeParse(rawInput);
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
    return { ok: false, error: "Bạn cần đăng nhập để gửi đơn đăng ký." };
  }

  const { count: workspaceCount } = await supabase
    .from("workspace_members")
    .select("workspace_id", { count: "exact", head: true })
    .eq("user_id", user.id);

  if ((workspaceCount ?? 0) > 0) {
    return {
      ok: false,
      error: "Tài khoản của bạn đã có Workspace Giáo viên.",
    };
  }

  const { data: created, error: insertError } = await supabase
    .from("teacher_requests")
    .insert({
      user_id: user.id,
      workspace_name: parsed.data.workspace_name,
      workspace_slug: parsed.data.workspace_slug,
      default_subject: parsed.data.default_subject,
      bio: parsed.data.bio && parsed.data.bio.length > 0 ? parsed.data.bio : null,
      status: "pending",
    })
    .select("id")
    .single();

  if (insertError) {
    if (isMissingMigrationError(insertError)) {
      return {
        ok: false,
        error:
          "Hệ thống chưa cập nhật Migration 010 trên Supabase. Vui lòng liên hệ quản trị viên.",
      };
    }
    if (insertError.code === "23505") {
      return {
        ok: false,
        error:
          "Bạn đang có một đơn đăng ký chờ duyệt. Vui lòng chờ quản trị viên xét duyệt.",
      };
    }
    if (insertError.code === "42501") {
      return {
        ok: false,
        error: "Không thể gửi đơn đăng ký lúc này. Vui lòng kiểm tra lại tài khoản.",
      };
    }
    return {
      ok: false,
      error: "Không thể gửi đơn đăng ký làm Giáo viên. Vui lòng thử lại sau.",
    };
  }

  revalidatePath("/learn", "layout");
  revalidatePath("/learn/become-teacher");
  revalidatePath("/admin");

  return { ok: true, data: { requestId: created.id } };
}

export async function redeemTeacherInviteCodeAction(
  rawInput: z.input<typeof RedeemInviteSchema>
): Promise<ActionResult<{ workspaceId: string }>> {
  const parsed = RedeemInviteSchema.safeParse(rawInput);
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
    return { ok: false, error: "Bạn cần đăng nhập để kích hoạt mã mời." };
  }

  const { data: rpcRows, error } = await supabase.rpc(
    "redeem_teacher_invite_code",
    {
      p_code: parsed.data.code,
      p_workspace_name: parsed.data.workspace_name,
      p_workspace_slug: parsed.data.workspace_slug,
      p_default_subject: parsed.data.default_subject,
      p_bio: parsed.data.bio && parsed.data.bio.length > 0 ? parsed.data.bio : undefined,
    }
  );

  if (error) {
    if (isMissingMigrationError(error)) {
      return {
        ok: false,
        error:
          "Hệ thống chưa cập nhật Migration 010 trên Supabase. Vui lòng liên hệ quản trị viên.",
      };
    }
    const msg = error.message || "";
    if (msg.includes("INVALID_INVITE_CODE")) {
      return {
        ok: false,
        error: "Mã mời không hợp lệ, đã hết lượt sử dụng hoặc đã hết hạn.",
      };
    }
    if (msg.includes("SLUG_ALREADY_TAKEN") || error.code === "23505") {
      return {
        ok: false,
        error: "Đường dẫn (slug) này đã được sử dụng. Vui lòng chọn slug khác.",
      };
    }
    if (msg.includes("ALREADY_HAS_WORKSPACE")) {
      return {
        ok: false,
        error: "Tài khoản của bạn đã có Workspace Giáo viên.",
      };
    }
    if (msg.includes("INVALID_WORKSPACE_NAME")) {
      return {
        ok: false,
        error: "Tên không gian dạy học phải từ 2 đến 100 ký tự.",
      };
    }
    if (msg.includes("INVALID_WORKSPACE_SLUG")) {
      return {
        ok: false,
        error: "Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang (-).",
      };
    }
    return {
      ok: false,
      error: "Không thể kích hoạt mã mời Giáo viên. Vui lòng thử lại.",
    };
  }

  const createdRow = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;
  if (!createdRow?.workspace_id) {
    return {
      ok: false,
      error: "Không thể xác nhận Workspace vừa tạo. Vui lòng thử tải lại trang.",
    };
  }

  revalidatePath("/learn", "layout");
  revalidatePath("/studio", "layout");
  revalidatePath("/admin");

  return { ok: true, data: { workspaceId: createdRow.workspace_id } };
}

export async function approveTeacherRequestAction(
  rawInput: z.input<typeof ReviewRequestSchema>
): Promise<ActionResult<{ workspaceId: string }>> {
  const parsed = ReviewRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    };
  }

  const guard = await requirePlatformAdmin();
  if (!guard.ok) {
    return { ok: false, error: guard.error };
  }

  const { data: rpcRows, error } = await guard.supabase.rpc(
    "approve_teacher_request",
    {
      p_request_id: parsed.data.requestId,
      p_admin_note:
        parsed.data.adminNote && parsed.data.adminNote.length > 0
          ? parsed.data.adminNote
          : undefined,
    }
  );

  if (error) {
    const msg = error.message || "";
    if (msg.includes("FORBIDDEN")) {
      return { ok: false, error: "Bạn không có quyền phê duyệt đơn này." };
    }
    if (msg.includes("REQUEST_NOT_FOUND")) {
      return { ok: false, error: "Không tìm thấy đơn đăng ký." };
    }
    if (msg.includes("REQUEST_NOT_PENDING")) {
      return { ok: false, error: "Đơn đăng ký này đã được xử lý trước đó." };
    }
    return {
      ok: false,
      error: "Không thể duyệt đơn đăng ký. Vui lòng thử lại.",
    };
  }

  const approvedRow = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;
  if (!approvedRow?.workspace_id) {
    return {
      ok: false,
      error: "Đã duyệt đơn nhưng không xác nhận được Workspace. Vui lòng tải lại.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/learn", "layout");
  revalidatePath("/studio", "layout");

  return { ok: true, data: { workspaceId: approvedRow.workspace_id } };
}

export async function rejectTeacherRequestAction(
  rawInput: z.input<typeof ReviewRequestSchema>
): Promise<ActionResult> {
  const parsed = ReviewRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    };
  }

  const guard = await requirePlatformAdmin();
  if (!guard.ok) {
    return { ok: false, error: guard.error };
  }

  const { error } = await guard.supabase.rpc("reject_teacher_request", {
    p_request_id: parsed.data.requestId,
    p_admin_note:
      parsed.data.adminNote && parsed.data.adminNote.length > 0
        ? parsed.data.adminNote
        : undefined,
  });

  if (error) {
    const msg = error.message || "";
    if (msg.includes("FORBIDDEN")) {
      return { ok: false, error: "Bạn không có quyền từ chối đơn này." };
    }
    if (msg.includes("REQUEST_NOT_FOUND")) {
      return { ok: false, error: "Không tìm thấy đơn đăng ký." };
    }
    if (msg.includes("REQUEST_NOT_PENDING")) {
      return { ok: false, error: "Đơn đăng ký này đã được xử lý trước đó." };
    }
    return {
      ok: false,
      error: "Không thể từ chối đơn đăng ký. Vui lòng thử lại.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/learn", "layout");

  return { ok: true, data: undefined };
}

export async function createTeacherInviteCodeAction(
  rawInput: z.input<typeof CreateInviteCodeSchema>
): Promise<ActionResult<{ id: string; code: string }>> {
  const parsed = CreateInviteCodeSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    };
  }

  const codeToCreate =
    parsed.data.code && parsed.data.code.length > 0
      ? parsed.data.code
      : generateInviteCode();

  if (!INVITE_CODE_REGEX.test(codeToCreate)) {
    return {
      ok: false,
      error:
        "Mã mời phải dài 6–32 ký tự, chỉ gồm chữ in hoa, số và dấu gạch ngang (-).",
    };
  }

  let expiresAtIso: string | null = null;
  if (parsed.data.expires_at && parsed.data.expires_at.length > 0) {
    const parsedDate = new Date(parsed.data.expires_at);
    if (Number.isNaN(parsedDate.getTime())) {
      return { ok: false, error: "Thời gian hết hạn không hợp lệ." };
    }
    if (parsedDate.getTime() <= Date.now()) {
      return {
        ok: false,
        error: "Thời gian hết hạn phải lớn hơn thời điểm hiện tại.",
      };
    }
    expiresAtIso = parsedDate.toISOString();
  }

  const guard = await requirePlatformAdmin();
  if (!guard.ok) {
    return { ok: false, error: guard.error };
  }

  const { data: created, error } = await guard.supabase
    .from("teacher_invite_codes")
    .insert({
      code: codeToCreate,
      note:
        parsed.data.note && parsed.data.note.length > 0
          ? parsed.data.note
          : null,
      max_uses: parsed.data.max_uses,
      expires_at: expiresAtIso,
      created_by: guard.user.id,
      is_active: true,
    })
    .select("id, code")
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: "Mã mời này đã tồn tại. Vui lòng chọn mã khác hoặc để trống để tự sinh.",
      };
    }
    return {
      ok: false,
      error: "Không thể tạo mã mời Giáo viên. Vui lòng thử lại.",
    };
  }

  revalidatePath("/admin");
  return { ok: true, data: { id: created.id, code: created.code } };
}

export async function toggleTeacherInviteCodeAction(
  rawInput: z.input<typeof ToggleInviteCodeSchema>
): Promise<ActionResult> {
  const parsed = ToggleInviteCodeSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    };
  }

  const guard = await requirePlatformAdmin();
  if (!guard.ok) {
    return { ok: false, error: guard.error };
  }

  const { error } = await guard.supabase
    .from("teacher_invite_codes")
    .update({ is_active: parsed.data.isActive })
    .eq("id", parsed.data.id);

  if (error) {
    return {
      ok: false,
      error: "Không thể cập nhật trạng thái mã mời.",
    };
  }

  revalidatePath("/admin");
  return { ok: true, data: undefined };
}

const UpdateInviteCodeSchema = z.object({
  id: z.string().uuid("ID mã mời không hợp lệ."),
  note: z.string().trim().max(200).optional(),
  max_uses: z.coerce.number().int().min(1).max(100),
  expires_at: z.string().trim().optional(),
  is_active: z.boolean(),
});

export async function updateTeacherInviteCodeAction(
  rawInput: z.input<typeof UpdateInviteCodeSchema>
): Promise<ActionResult> {
  const parsed = UpdateInviteCodeSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu mã mời không hợp lệ.",
    };
  }

  let expiresAtIso: string | null = null;
  if (parsed.data.expires_at && parsed.data.expires_at.length > 0) {
    const d = new Date(parsed.data.expires_at);
    if (Number.isNaN(d.getTime())) {
      return { ok: false, error: "Thời gian hết hạn không hợp lệ." };
    }
    expiresAtIso = d.toISOString();
  }

  const guard = await requirePlatformAdmin();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { error } = await guard.supabase
    .from("teacher_invite_codes")
    .update({
      note: parsed.data.note && parsed.data.note.length > 0 ? parsed.data.note : null,
      max_uses: parsed.data.max_uses,
      expires_at: expiresAtIso,
      is_active: parsed.data.is_active,
    })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, error: "Không thể cập nhật mã mời." };
  }

  revalidatePath("/admin");
  return { ok: true, data: undefined };
}

export async function deleteTeacherInviteCodeAction(
  id: string
): Promise<ActionResult> {
  const parsedId = z.string().uuid("ID mã mời không hợp lệ.").safeParse(id);
  if (!parsedId.success) return { ok: false, error: "ID mã mời không hợp lệ." };

  const guard = await requirePlatformAdmin();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { error } = await guard.supabase
    .from("teacher_invite_codes")
    .delete()
    .eq("id", parsedId.data);

  if (error) {
    return { ok: false, error: "Không thể xóa mã mời." };
  }

  revalidatePath("/admin");
  return { ok: true, data: undefined };
}

