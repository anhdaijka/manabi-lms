import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { extractExpiredMediaFromSubmission } from "@/lib/storage/hygiene";
import type { Database, Json } from "@/types/database";

function asNonNullJson(value: unknown): NonNullable<Json> {
  return JSON.parse(JSON.stringify(value)) as NonNullable<Json>;
}

async function runCleanup(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      {
        error:
          "SUPABASE_SERVICE_ROLE_KEY chưa được cấu hình cho tác vụ cron dọn dẹp media.",
      },
      { status: 501 }
    );
  }

  const admin = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const nowIso = new Date().toISOString();
  const { data: expiredRows, error: fetchError } = await admin
    .from("submissions")
    .select("id, manual_payload_json, teacher_feedback_audio_url")
    .not("media_expires_at", "is", null)
    .lte("media_expires_at", nowIso)
    .limit(500);

  if (fetchError) {
    return NextResponse.json(
      { error: "Không thể truy vấn danh sách submissions hết hạn." },
      { status: 500 }
    );
  }

  const rows = expiredRows ?? [];
  if (rows.length === 0) {
    return NextResponse.json({
      ok: true,
      cleanedSubmissions: 0,
      deletedSubmissionFiles: 0,
      deletedFeedbackFiles: 0,
    });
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
    const { error: subRmErr } = await admin.storage
      .from("submission-media")
      .remove(subPaths);
    if (subRmErr) {
      return NextResponse.json(
        { error: `Storage remove failed (submission-media): ${subRmErr.message}` },
        { status: 500 }
      );
    }
  }
  if (fbPaths.length > 0) {
    const { error: fbRmErr } = await admin.storage
      .from("teacher-feedback-audio")
      .remove(fbPaths);
    if (fbRmErr) {
      return NextResponse.json(
        { error: `Storage remove failed (teacher-feedback-audio): ${fbRmErr.message}` },
        { status: 500 }
      );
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
    const { error: updErr } = await admin
      .from("submissions")
      .update(updatePayload)
      .eq("id", upd.id);
    if (!updErr) cleanedSubmissions += 1;
  }

  return NextResponse.json({
    ok: true,
    cleanedSubmissions,
    deletedSubmissionFiles: subPaths.length,
    deletedFeedbackFiles: fbPaths.length,
  });
}

// Support both Vercel Cron (GET) and manual webhook triggers (POST)
export async function GET(request: Request) {
  return runCleanup(request);
}

export async function POST(request: Request) {
  return runCleanup(request);
}
