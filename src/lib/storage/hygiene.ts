function isStoragePath(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length > 0 &&
    !trimmed.startsWith("http://") &&
    !trimmed.startsWith("https://")
  );
}

export interface ExpiredMediaExtraction {
  submissionMediaPaths: string[];
  feedbackAudioPath: string | null;
  cleanedManualPayload: Record<string, unknown>;
}

/**
 * Tách danh sách đường dẫn file Storage cần xóa khỏi một submission đã hết hạn media,
 * đồng thời trả về `manual_payload_json` đã làm sạch nhưng vẫn giữ nguyên `text`, `video_url`, `video_embed_url`.
 */
export function extractExpiredMediaFromSubmission(submission: {
  id: string;
  manual_payload_json: unknown;
  teacher_feedback_audio_url: string | null;
}): ExpiredMediaExtraction {
  const submissionMediaPaths: string[] = [];
  const rawPayload =
    submission.manual_payload_json &&
    typeof submission.manual_payload_json === "object" &&
    !Array.isArray(submission.manual_payload_json)
      ? (submission.manual_payload_json as Record<string, unknown>)
      : {};

  const cleanedManualPayload: Record<string, unknown> = {};

  if (typeof rawPayload.text === "string" && rawPayload.text.length > 0) {
    cleanedManualPayload.text = rawPayload.text;
  }
  if (typeof rawPayload.video_url === "string" && rawPayload.video_url.length > 0) {
    cleanedManualPayload.video_url = rawPayload.video_url;
  }
  if (
    typeof rawPayload.video_embed_url === "string" &&
    rawPayload.video_embed_url.length > 0
  ) {
    cleanedManualPayload.video_embed_url = rawPayload.video_embed_url;
  }

  let removedAny = false;

  if (typeof rawPayload.audio_path === "string" && isStoragePath(rawPayload.audio_path)) {
    submissionMediaPaths.push(rawPayload.audio_path);
    removedAny = true;
  } else if (typeof rawPayload.audio_path === "string") {
    // External URL: keep untouched instead of trying to delete from Storage
    cleanedManualPayload.audio_path = rawPayload.audio_path;
  }

  if (Array.isArray(rawPayload.image_paths)) {
    const externalImages: string[] = [];
    for (const item of rawPayload.image_paths) {
      if (typeof item !== "string" || item.length === 0) continue;
      if (isStoragePath(item)) {
        submissionMediaPaths.push(item);
        removedAny = true;
      } else {
        externalImages.push(item);
      }
    }
    if (externalImages.length > 0) {
      cleanedManualPayload.image_paths = externalImages;
    }
  }

  const feedbackAudioPath =
    submission.teacher_feedback_audio_url &&
    isStoragePath(submission.teacher_feedback_audio_url)
      ? submission.teacher_feedback_audio_url
      : null;

  if (removedAny || feedbackAudioPath) {
    cleanedManualPayload.media_cleaned = true;
  }

  return {
    submissionMediaPaths,
    feedbackAudioPath,
    cleanedManualPayload,
  };
}
