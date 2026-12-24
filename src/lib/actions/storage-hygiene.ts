"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { extractExpiredMediaFromSubmission } from "@/lib/storage/hygiene";
import type { ActionResult } from "@/lib/actions/workspaces";
import type { Json } from "@/types/database";

function asNonNullJson(value: unknown): NonNullable<Json> {
  return JSON.parse(JSON.stringify(value)) as NonNullable<Json>;
}

export interface StorageCleanupResult {
  cleanedSubmissions: number;
  deletedSubmissionFiles: number;
  deletedFeedbackFiles: number;
}

export async function cleanupExpiredSubmissionMediaAction(
  workspaceId: string
): Promise<ActionResult<StorageCleanupResult>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "owner") {
    return {
      ok: false,
      error: "Chỉ chủ Workspace mới có quyền dọn dẹp media hết hạn.",
    };
  }

  const { data: classrooms } = await supabase
    .from("classrooms")
    .select("id")
    .eq("workspace_id", workspaceId);

  const classroomIds = (classrooms ?? []).map((c) => c.id);
  if (classroomIds.length === 0) {
    return {
      ok: true,
      data: {
        cleanedSubmissions: 0,
        deletedSubmissionFiles: 0,
        deletedFeedbackFiles: 0,
      },
    };
  }

  const nowIso = new Date().toISOString();
  const { data: expiredRows, error: fetchError } = await supabase
    .from("submissions")
    .select("id, manual_payload_json, teacher_feedback_audio_url")
    .in("classroom_id", classroomIds)
    .not("media_expires_at", "is", null)
    .lte("media_expires_at", nowIso);

  if (fetchError) {
    return { ok: false, error: "Không thể truy vấn danh sách media hết hạn." };
  }

  const rows = expiredRows ?? [];
  if (rows.length === 0) {
    return {
      ok: true,
      data: {
        cleanedSubmissions: 0,
        deletedSubmissionFiles: 0,
        deletedFeedbackFiles: 0,
      },
    };
  }

  const subPaths: string[] = [];
  const fbPaths: string[] = [];
  const updates: Array<{
    id: string;
    cleanedPayload: Record<string, unknown>;
    clearFeedbackAudio: boolean;
  }> = [];

  for (const row of rows) {
    const extracted = extractExpiredMediaFromSubmission(row);
    subPaths.push(...extracted.submissionMediaPaths);
    if (extracted.feedbackAudioPath) fbPaths.push(extracted.feedbackAudioPath);
    updates.push({
      id: row.id,
      cleanedPayload: extracted.cleanedManualPayload,
      clearFeedbackAudio: extracted.feedbackAudioPath !== null,
    });
  }

  if (subPaths.length > 0) {
    const { error: subRmErr } = await supabase.storage
      .from("submission-media")
      .remove(subPaths);
    if (subRmErr) {
      return {
        ok: false,
        error: `Không thể xóa file trong submission-media: ${subRmErr.message}`,
      };
    }
  }
  if (fbPaths.length > 0) {
    const { error: fbRmErr } = await supabase.storage
      .from("teacher-feedback-audio")
      .remove(fbPaths);
    if (fbRmErr) {
      return {
        ok: false,
        error: `Không thể xóa file trong teacher-feedback-audio: ${fbRmErr.message}`,
      };
    }
  }

  let cleanedSubmissions = 0;
  for (const upd of updates) {
    const updatePayload = upd.clearFeedbackAudio
      ? {
          manual_payload_json: asNonNullJson(upd.cleanedPayload),
          teacher_feedback_audio_url: null,
          media_expires_at: null,
        }
      : {
          manual_payload_json: asNonNullJson(upd.cleanedPayload),
          media_expires_at: null,
        };
    const { error: updErr } = await supabase
      .from("submissions")
      .update(updatePayload)
      .eq("id", upd.id);
    if (!updErr) cleanedSubmissions += 1;
  }

  revalidatePath("/studio/settings");
  return {
    ok: true,
    data: {
      cleanedSubmissions,
      deletedSubmissionFiles: subPaths.length,
      deletedFeedbackFiles: fbPaths.length,
    },
  };
}
