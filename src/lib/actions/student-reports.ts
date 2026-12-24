"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/workspaces";
import {
  ReportSkillRatingSchema,
  StudentProgressReportSchema,
} from "@/lib/schemas/contracts";

const SaveReportInputSchema = StudentProgressReportSchema.omit({
  classroom_id: true,
  student_id: true,
  enrollment_id: true,
  id: true,
}).extend({
  reportId: z.string().uuid().optional(),
  classroomId: z.string().uuid("ID lớp học không hợp lệ."),
  enrollmentId: z.string().uuid().optional().nullable(),
  studentId: z.string().uuid("ID học viên không hợp lệ."),
  skill_ratings: z.array(ReportSkillRatingSchema).max(16).default([]),
});

export async function saveStudentProgressReportAction(
  rawInput: z.input<typeof SaveReportInputSchema>
): Promise<ActionResult<{ reportId: string }>> {
  const parsed = SaveReportInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Dữ liệu phiếu nhận xét không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập trước." };

  const payload = {
    classroom_id: parsed.data.classroomId,
    enrollment_id: parsed.data.enrollmentId ?? null,
    student_id: parsed.data.studentId,
    author_id: user.id,
    period_label: parsed.data.period_label,
    report_date:
      parsed.data.report_date || new Date().toISOString().slice(0, 10),
    overall_rating: parsed.data.overall_rating,
    attendance_summary: parsed.data.attendance_summary || null,
    skill_ratings_json: parsed.data.skill_ratings,
    strengths: parsed.data.strengths || null,
    improvements: parsed.data.improvements || null,
    parent_message: parsed.data.parent_message || null,
    status: parsed.data.status,
    updated_at: new Date().toISOString(),
  };

  if (parsed.data.reportId) {
    const { data, error } = await supabase
      .from("student_progress_reports")
      .update(payload)
      .eq("id", parsed.data.reportId)
      .eq("classroom_id", parsed.data.classroomId)
      .select("id")
      .maybeSingle();

    if (error) {
      if (
        error.code === "42P01" ||
        error.message?.includes("student_progress_reports")
      ) {
        return {
          ok: false,
          error:
            "Vui lòng chạy SQL Migration 013 trên Supabase để lưu Phiếu nhận xét.",
        };
      }
      return { ok: false, error: "Không thể cập nhật phiếu nhận xét." };
    }
    if (!data) {
      return { ok: false, error: "Không tìm thấy phiếu nhận xét cần cập nhật." };
    }

    revalidatePath(`/studio/classrooms/${parsed.data.classroomId}/reports`);
    revalidatePath(`/studio/classrooms/${parsed.data.classroomId}/students`);
    return { ok: true, data: { reportId: data.id } };
  }

  const { data, error } = await supabase
    .from("student_progress_reports")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    if (
      error.code === "42P01" ||
      error.message?.includes("student_progress_reports")
    ) {
      return {
        ok: false,
        error:
          "Vui lòng chạy SQL Migration 013 trên Supabase để lưu Phiếu nhận xét.",
      };
    }
    return { ok: false, error: "Không thể tạo phiếu nhận xét mới." };
  }

  revalidatePath(`/studio/classrooms/${parsed.data.classroomId}/reports`);
  revalidatePath(`/studio/classrooms/${parsed.data.classroomId}/students`);
  return { ok: true, data: { reportId: data.id } };
}

const MarkSentSchema = z.object({
  reportId: z.string().uuid(),
  classroomId: z.string().uuid(),
  sentVia: z.enum(["zalo", "print"]).default("zalo"),
});

export async function markStudentReportSentAction(
  rawInput: z.input<typeof MarkSentSchema>
): Promise<ActionResult> {
  const parsed = MarkSentSchema.safeParse(rawInput);
  if (!parsed.success) return { ok: false, error: "Dữ liệu không hợp lệ." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("student_progress_reports")
    .update({
      status: "sent",
      sent_via: parsed.data.sentVia,
      sent_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.reportId)
    .eq("classroom_id", parsed.data.classroomId);

  if (error) {
    return { ok: false, error: "Không thể đánh dấu trạng thái đã gửi." };
  }

  revalidatePath(`/studio/classrooms/${parsed.data.classroomId}/reports`);
  return { ok: true, data: undefined };
}

export async function deleteStudentProgressReportAction(
  reportId: string,
  classroomId: string
): Promise<ActionResult> {
  const idCheck = z.string().uuid().safeParse(reportId);
  const clsCheck = z.string().uuid().safeParse(classroomId);
  if (!idCheck.success || !clsCheck.success) {
    return { ok: false, error: "Mã phiếu không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("student_progress_reports")
    .delete()
    .eq("id", idCheck.data)
    .eq("classroom_id", clsCheck.data);

  if (error) {
    return { ok: false, error: "Không thể xóa phiếu nhận xét." };
  }

  revalidatePath(`/studio/classrooms/${clsCheck.data}/reports`);
  revalidatePath(`/studio/classrooms/${clsCheck.data}/students`);
  return { ok: true, data: undefined };
}
