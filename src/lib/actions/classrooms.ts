"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/workspaces";

function generateInviteCode(prefix = "MNB"): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 5; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${suffix}`;
}

const CreateClassroomSchema = z.object({
  workspaceId: z.string().uuid(),
  courseId: z.string().uuid("Vui lòng chọn khóa học gốc."),
  name: z
    .string()
    .trim()
    .min(2, "Tên lớp học phải có ít nhất 2 ký tự.")
    .max(150),
  description: z.string().trim().max(1000).optional(),
  inviteCode: z.string().trim().toUpperCase().max(24).optional(),
  requireApproval: z.boolean().default(true),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export async function createClassroomAction(
  rawInput: z.input<typeof CreateClassroomSchema>
): Promise<ActionResult<{ classroomId: string; inviteCode: string }>> {
  const parsed = CreateClassroomSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu lớp học không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const code =
    parsed.data.inviteCode && parsed.data.inviteCode.length >= 4
      ? parsed.data.inviteCode.replace(/[^A-Z0-9-]/g, "")
      : generateInviteCode();

  if (code.length < 4 || code.length > 24) {
    return {
      ok: false,
      error: "Mã mời phải từ 4–24 ký tự (chữ in hoa, số, dấu gạch ngang).",
    };
  }

  const { data, error } = await supabase
    .from("classrooms")
    .insert({
      workspace_id: parsed.data.workspaceId,
      course_id: parsed.data.courseId,
      name: parsed.data.name,
      description: parsed.data.description || null,
      invite_code: code,
      require_approval: parsed.data.requireApproval,
      start_date: parsed.data.startDate || null,
      end_date: parsed.data.endDate || null,
    })
    .select("id, invite_code")
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: `Mã mời "${code}" đã được sử dụng. Vui lòng chọn mã khác.`,
      };
    }
    return { ok: false, error: "Không thể tạo lớp học." };
  }

  revalidatePath("/studio");
  revalidatePath("/studio/classrooms");
  return {
    ok: true,
    data: { classroomId: data.id, inviteCode: data.invite_code },
  };
}

export async function updateClassroomApprovalModeAction(
  classroomId: string,
  requireApproval: boolean
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("classrooms")
    .update({ require_approval: requireApproval })
    .eq("id", classroomId);

  if (error) return { ok: false, error: "Không thể cập nhật cài đặt duyệt tay." };

  revalidatePath(`/studio/classrooms/${classroomId}/students`);
  return { ok: true, data: undefined };
}

export async function requestJoinClassroomAction(
  inviteCode: string
): Promise<
  ActionResult<{ classroomId: string; status: "pending" | "active" }>
> {
  const normalizedCode = inviteCode.trim().toUpperCase();
  if (normalizedCode.length < 4 || normalizedCode.length > 24) {
    return {
      ok: false,
      error: "Mã mời không hợp lệ (cần từ 4–24 ký tự).",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập để tham gia lớp." };

  const { data: rows, error } = await supabase.rpc(
    "join_classroom_by_invite_code",
    { p_invite_code: normalizedCode }
  );

  if (error) {
    console.error("[requestJoinClassroomAction] RPC join_classroom_by_invite_code failed:", {
      code: error.code,
      message: error.message,
      details: error.details,
    });

    if (
      error.code === "P0002" ||
      error.message.includes("CLASSROOM_NOT_FOUND")
    ) {
      return {
        ok: false,
        error: "Không tìm thấy lớp học với mã mời này hoặc lớp đã đóng.",
      };
    }

    if (error.message.includes("AUTHENTICATION_REQUIRED")) {
      return { ok: false, error: "Bạn cần đăng nhập để tham gia lớp." };
    }

    return { ok: false, error: "Không thể gửi yêu cầu tham gia lớp." };
  }

  const joined = rows?.[0];
  if (!joined) {
    return { ok: false, error: "Không thể gửi yêu cầu tham gia lớp." };
  }

  const resolvedStatus: "pending" | "active" =
    joined.status === "active" ? "active" : "pending";

  revalidatePath("/learn");
  revalidatePath(`/join/${encodeURIComponent(normalizedCode)}`);
  revalidatePath("/studio");
  revalidatePath(`/studio/classrooms/${joined.classroom_id}/students`);

  return {
    ok: true,
    data: { classroomId: joined.classroom_id, status: resolvedStatus },
  };
}

export async function updateEnrollmentAction({
  classroomId,
  enrollmentId,
  status,
  teacherNote,
}: {
  classroomId: string;
  enrollmentId: string;
  status?: "pending" | "active" | "archived";
  teacherNote?: string;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const patch: {
    status?: "pending" | "active" | "archived";
    approved_at?: string;
    teacher_note?: string | null;
  } = {};
  if (status) {
    patch.status = status;
    if (status === "active") patch.approved_at = new Date().toISOString();
  }
  if (teacherNote !== undefined) {
    patch.teacher_note = teacherNote.trim() || null;
  }

  const { data: updated, error } = await supabase
    .from("enrollments")
    .update(patch)
    .eq("id", enrollmentId)
    .eq("classroom_id", classroomId)
    .select("id")
    .maybeSingle();

  if (error || !updated) return { ok: false, error: "Không thể cập nhật học sinh." };

  revalidatePath("/studio");
  revalidatePath(`/studio/classrooms/${classroomId}`);
  revalidatePath(`/studio/classrooms/${classroomId}/students`);
  return { ok: true, data: undefined };
}

export async function updateClassroomAction(input: {
  classroomId: string;
  name: string;
  description?: string;
  inviteCode?: string;
  startDate?: string;
  endDate?: string;
  requireApproval: boolean;
  isActive: boolean;
}): Promise<ActionResult> {
  const cleanName = input.name.trim();
  if (cleanName.length < 2) {
    return { ok: false, error: "Tên lớp học phải có ít nhất 2 ký tự." };
  }

  let cleanCode: string | undefined;
  if (input.inviteCode !== undefined) {
    cleanCode = input.inviteCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
    if (cleanCode.length < 4 || cleanCode.length > 24) {
      return {
        ok: false,
        error: "Mã mời lớp phải từ 4–24 ký tự (chữ in hoa, số, dấu -).",
      };
    }
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const patch: {
    name: string;
    description: string | null;
    require_approval: boolean;
    is_active: boolean;
    invite_code?: string;
    start_date?: string | null;
    end_date?: string | null;
  } = {
    name: cleanName,
    description: input.description?.trim() || null,
    require_approval: input.requireApproval,
    is_active: input.isActive,
  };

  if (cleanCode) patch.invite_code = cleanCode;
  if (input.startDate !== undefined) patch.start_date = input.startDate || null;
  if (input.endDate !== undefined) patch.end_date = input.endDate || null;

  const { data: updated, error } = await supabase
    .from("classrooms")
    .update(patch)
    .eq("id", input.classroomId)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "Mã mời lớp này đã được lớp khác sử dụng." };
    }
    return { ok: false, error: "Không thể cập nhật thông tin lớp học." };
  }
  if (!updated) {
    return { ok: false, error: "Không tìm thấy lớp học hoặc bạn không có quyền sửa." };
  }

  revalidatePath("/studio");
  revalidatePath("/studio/classrooms");
  revalidatePath(`/studio/classrooms/${input.classroomId}`, "layout");
  return { ok: true, data: undefined };
}

export async function deleteClassroomAction(
  classroomId: string
): Promise<ActionResult> {
  const parsedId = z.string().uuid("ID lớp học không hợp lệ.").safeParse(classroomId);
  if (!parsedId.success) return { ok: false, error: "ID lớp học không hợp lệ." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data: cls } = await supabase
    .from("classrooms")
    .select("id, workspace_id")
    .eq("id", parsedId.data)
    .maybeSingle();

  if (!cls) return { ok: false, error: "Không tìm thấy lớp học." };

  const [memberRes, adminRes] = await Promise.all([
    supabase
      .from("workspace_members")
      .select("role")
      .eq("workspace_id", cls.workspace_id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.rpc("is_platform_admin"),
  ]);

  const isAdmin = !adminRes.error && adminRes.data === true;
  if (!isAdmin && memberRes.data?.role !== "owner") {
    return {
      ok: false,
      error: "Chỉ Chủ sở hữu Workspace hoặc Quản trị viên mới có quyền xóa lớp học.",
    };
  }

  const { error } = await supabase
    .from("classrooms")
    .delete()
    .eq("id", parsedId.data);

  if (error) {
    return { ok: false, error: "Không thể xóa lớp học. Vui lòng thử lại." };
  }

  revalidatePath("/studio");
  revalidatePath("/studio/classrooms");
  revalidatePath("/admin");
  return { ok: true, data: undefined };
}

const UpsertStudentCrmSchema = z.object({
  enrollmentId: z.string().uuid(),
  classroomId: z.string().uuid(),
  studentId: z.string().uuid(),
  studentAlias: z.string().trim().max(120).optional().default(""),
  parentName: z.string().trim().max(120).optional().default(""),
  parentPhone: z.string().trim().max(30).optional().default(""),
  privateNotes: z.string().trim().max(2000).optional().default(""),
  behaviorTags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
});

export async function upsertStudentCrmProfileAction(
  rawInput: z.input<typeof UpsertStudentCrmSchema>
): Promise<ActionResult> {
  const parsed = UpsertStudentCrmSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Thông tin hồ sơ không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase.from("classroom_student_profiles").upsert(
    {
      enrollment_id: parsed.data.enrollmentId,
      classroom_id: parsed.data.classroomId,
      student_id: parsed.data.studentId,
      student_alias: parsed.data.studentAlias || null,
      parent_name: parsed.data.parentName || null,
      parent_phone: parsed.data.parentPhone || null,
      private_notes: parsed.data.privateNotes || null,
      behavior_tags: parsed.data.behaviorTags,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "enrollment_id" }
  );

  if (error) {
    if (error.code === "42P01" || error.message?.includes("classroom_student_profiles")) {
      return {
        ok: false,
        error:
          "Vui lòng chạy SQL Migration 013 trên Supabase để kích hoạt Hồ sơ Học viên & Phụ huynh.",
      };
    }
    return { ok: false, error: "Không thể lưu hồ sơ học viên & phụ huynh." };
  }

  revalidatePath(`/studio/classrooms/${parsed.data.classroomId}/students`);
  revalidatePath(`/studio/classrooms/${parsed.data.classroomId}/reports`);
  return { ok: true, data: undefined };
}

const AddStudentByEmailSchema = z.object({
  classroomId: z.string().uuid(),
  email: z.string().trim().email("Email học viên không hợp lệ."),
  studentAlias: z.string().trim().max(120).optional().default(""),
  parentName: z.string().trim().max(120).optional().default(""),
  parentPhone: z.string().trim().max(30).optional().default(""),
});

export async function teacherAddStudentByEmailAction(
  rawInput: z.input<typeof AddStudentByEmailSchema>
): Promise<ActionResult<{ studentId: string }>> {
  const parsed = AddStudentByEmailSchema.safeParse(rawInput);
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

  const { data: rows, error } = await supabase.rpc(
    "teacher_add_student_by_email",
    {
      p_classroom_id: parsed.data.classroomId,
      p_email: parsed.data.email,
      p_student_alias: parsed.data.studentAlias || null,
      p_parent_name: parsed.data.parentName || null,
      p_parent_phone: parsed.data.parentPhone || null,
    }
  );

  if (error) {
    if (error.code === "42883" || error.code === "PGRST202") {
      return {
        ok: false,
        error:
          "Vui lòng chạy SQL Migration 013 trên Supabase để thêm học viên trực tiếp bằng email.",
      };
    }
    if (error.message?.includes("STUDENT_NOT_FOUND") || error.message?.includes("USER_NOT_FOUND")) {
      return {
        ok: false,
        error:
          "Không tìm thấy tài khoản nào khớp email này. Học viên cần đăng ký tài khoản ManabiLMS trước.",
      };
    }
    if (error.message?.includes("FORBIDDEN")) {
      return { ok: false, error: "Bạn không có quyền thêm học viên vào lớp này." };
    }
    return { ok: false, error: "Không thể thêm học viên vào lớp." };
  }

  const added = Array.isArray(rows) ? rows[0] : null;

  revalidatePath(`/studio/classrooms/${parsed.data.classroomId}`, "layout");
  revalidatePath(`/studio/classrooms/${parsed.data.classroomId}/students`);
  revalidatePath(`/studio/classrooms/${parsed.data.classroomId}/reports`);
  return { ok: true, data: { studentId: added?.student_id ?? "" } };
}

export async function deleteEnrollmentAction(
  classroomId: string,
  enrollmentId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("enrollments")
    .delete()
    .eq("id", enrollmentId)
    .eq("classroom_id", classroomId);

  if (error) return { ok: false, error: "Không thể xóa yêu cầu tham gia." };

  revalidatePath("/studio");
  revalidatePath(`/studio/classrooms/${classroomId}/students`);
  return { ok: true, data: undefined };
}

export async function upsertModuleRuleAction({
  classroomId,
  moduleId,
  isUnlocked,
  unlockAt,
}: {
  classroomId: string;
  moduleId: string;
  isUnlocked: boolean;
  unlockAt: string | null;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase.from("classroom_module_rules").upsert(
    {
      classroom_id: classroomId,
      module_id: moduleId,
      is_unlocked: isUnlocked,
      unlock_at: unlockAt || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "classroom_id,module_id" }
  );

  if (error) return { ok: false, error: "Không thể cập nhật quy tắc mở khóa." };

  revalidatePath(`/studio/classrooms/${classroomId}/schedule`);
  revalidatePath(`/learn/classrooms/${classroomId}`);
  return { ok: true, data: undefined };
}

export async function upsertAssignmentDeadlineAction({
  classroomId,
  assignmentId,
  dueAt,
  showAnswersAfterDue,
  isPublished = true,
}: {
  classroomId: string;
  assignmentId: string;
  dueAt: string | null;
  showAnswersAfterDue: boolean;
  isPublished?: boolean;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("classroom_assignment_deadlines")
    .upsert(
      {
        classroom_id: classroomId,
        assignment_id: assignmentId,
        due_at: dueAt || null,
        show_answers_after_due: showAnswersAfterDue,
        is_published: isPublished,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "classroom_id,assignment_id" }
    );

  if (error) return { ok: false, error: "Không thể cập nhật hạn nộp." };

  revalidatePath(`/studio/classrooms/${classroomId}/schedule`);
  revalidatePath(`/learn/classrooms/${classroomId}`);
  return { ok: true, data: undefined };
}
