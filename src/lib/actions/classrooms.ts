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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập để tham gia lớp." };

  const { data: lookup, error: lookupErr } = await supabase.rpc(
    "lookup_classroom_by_invite_code",
    { p_invite_code: inviteCode }
  );

  if (lookupErr || !lookup || lookup.length === 0) {
    return {
      ok: false,
      error: "Không tìm thấy lớp học với mã mời này hoặc lớp đã đóng.",
    };
  }

  const cls = lookup[0];

  const { data: existing } = await supabase
    .from("enrollments")
    .select("id, status")
    .eq("classroom_id", cls.classroom_id)
    .eq("student_id", user.id)
    .maybeSingle();

  const targetStatus: "pending" | "active" = cls.require_approval
    ? "pending"
    : "active";

  if (existing) {
    if (existing.status === "archived") {
      // Allow archived students to genuinely re-apply instead of returning a fake pending state
      const { error: rejoinErr } = await supabase
        .from("enrollments")
        .update({
          status: targetStatus,
          approved_at: targetStatus === "active" ? new Date().toISOString() : null,
        })
        .eq("id", existing.id);
      if (rejoinErr) {
        return { ok: false, error: "Không thể gửi lại yêu cầu tham gia lớp." };
      }
      revalidatePath("/learn");
      revalidatePath(`/join/${inviteCode}`);
      revalidatePath(`/studio/classrooms/${cls.classroom_id}/students`);
      return {
        ok: true,
        data: { classroomId: cls.classroom_id, status: targetStatus },
      };
    }

    return {
      ok: true,
      data: {
        classroomId: cls.classroom_id,
        status: existing.status === "active" ? "active" : "pending",
      },
    };
  }

  const { error } = await supabase.from("enrollments").insert({
    classroom_id: cls.classroom_id,
    student_id: user.id,
    status: targetStatus,
    approved_at: targetStatus === "active" ? new Date().toISOString() : null,
  });

  if (error) {
    return { ok: false, error: "Không thể gửi yêu cầu tham gia lớp." };
  }

  revalidatePath("/learn");
  revalidatePath(`/join/${inviteCode}`);
  revalidatePath(`/studio/classrooms/${cls.classroom_id}/students`);
  return {
    ok: true,
    data: { classroomId: cls.classroom_id, status: targetStatus },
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
  requireApproval: boolean;
  isActive: boolean;
}): Promise<ActionResult> {
  const cleanName = input.name.trim();
  if (cleanName.length < 2) {
    return { ok: false, error: "Tên lớp học phải có ít nhất 2 ký tự." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data: updated, error } = await supabase
    .from("classrooms")
    .update({
      name: cleanName,
      description: input.description?.trim() || null,
      require_approval: input.requireApproval,
      is_active: input.isActive,
    })
    .eq("id", input.classroomId)
    .select("id")
    .maybeSingle();

  if (error || !updated) {
    return { ok: false, error: "Không thể cập nhật thông tin lớp học." };
  }

  revalidatePath("/studio");
  revalidatePath("/studio/classrooms");
  revalidatePath(`/studio/classrooms/${input.classroomId}`);
  return { ok: true, data: undefined };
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
