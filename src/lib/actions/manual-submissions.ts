"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ManualSubmissionPayloadSchema } from "@/lib/schemas/contracts";
import { parseEmbedUrl } from "@/lib/parsers/embed-url";
import type { ActionResult } from "@/lib/actions/workspaces";
import type { Json } from "@/types/database";

function asNonNullJson(value: unknown): NonNullable<Json> {
  return JSON.parse(JSON.stringify(value)) as NonNullable<Json>;
}

export async function submitManualTaskAction({
  classroomId,
  lessonId,
  assignmentId,
  rawPayload,
}: {
  classroomId: string;
  lessonId: string;
  assignmentId: string;
  rawPayload: {
    text?: string;
    video_url?: string;
    audio_path?: string;
    audio_duration_sec?: number;
    image_paths?: string[];
  };
}): Promise<ActionResult<{ submissionId: string }>> {
  let videoEmbedUrl: string | undefined;
  let cleanVideoUrl: string | undefined;

  if (rawPayload.video_url && rawPayload.video_url.trim().length > 0) {
    const parsedUrl = parseEmbedUrl(rawPayload.video_url, "video");
    if (!parsedUrl.ok) {
      return { ok: false, error: parsedUrl.error };
    }
    cleanVideoUrl = parsedUrl.rawUrl;
    videoEmbedUrl = parsedUrl.embedUrl;
  }

  const parsed = ManualSubmissionPayloadSchema.safeParse({
    text: rawPayload.text?.trim() || undefined,
    video_url: cleanVideoUrl,
    video_embed_url: videoEmbedUrl,
    audio_path: rawPayload.audio_path || undefined,
    audio_duration_sec: rawPayload.audio_duration_sec || undefined,
    image_paths:
      rawPayload.image_paths && rawPayload.image_paths.length > 0
        ? rawPayload.image_paths
        : undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Bài nộp chưa hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data: latest } = await supabase
    .from("submissions")
    .select("id, attempt_number, status")
    .eq("classroom_id", classroomId)
    .eq("assignment_id", assignmentId)
    .eq("student_id", user.id)
    .order("attempt_number", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (latest && (latest.status === "submitted" || latest.status === "graded")) {
    return {
      ok: false,
      error:
        latest.status === "graded"
          ? "Bài tập này đã được chấm điểm."
          : "Bạn đã nộp bài này rồi, vui lòng chờ giáo viên chấm điểm.",
    };
  }

  const mediaExpiresAt = new Date(
    Date.now() + 90 * 24 * 60 * 60 * 1000
  ).toISOString();
  const now = new Date().toISOString();

  if (latest && latest.status === "in_progress") {
    const { error } = await supabase
      .from("submissions")
      .update({
        status: "submitted",
        manual_payload_json: asNonNullJson(parsed.data),
        submitted_at: now,
        media_expires_at: mediaExpiresAt,
      })
      .eq("id", latest.id);

    if (error) return { ok: false, error: "Không thể nộp bài." };
    revalidatePath(
      `/learn/classrooms/${classroomId}/lessons/${lessonId}/assignments/${assignmentId}`
    );
    revalidatePath(`/learn/classrooms/${classroomId}`);
    revalidatePath("/learn");
    return { ok: true, data: { submissionId: latest.id } };
  }

  const nextAttempt = (latest?.attempt_number ?? 0) + 1;
  const { data: created, error } = await supabase
    .from("submissions")
    .insert({
      classroom_id: classroomId,
      assignment_id: assignmentId,
      student_id: user.id,
      attempt_number: nextAttempt,
      status: "submitted",
      manual_payload_json: asNonNullJson(parsed.data),
      submitted_at: now,
      media_expires_at: mediaExpiresAt,
    })
    .select("id")
    .single();

  if (error || !created) {
    return { ok: false, error: "Không thể nộp bài. Vui lòng thử lại." };
  }

  revalidatePath(
    `/learn/classrooms/${classroomId}/lessons/${lessonId}/assignments/${assignmentId}`
  );
  revalidatePath(`/learn/classrooms/${classroomId}/lessons/${lessonId}`);
  revalidatePath(`/learn/classrooms/${classroomId}`);
  revalidatePath("/learn");
  return { ok: true, data: { submissionId: created.id } };
}
