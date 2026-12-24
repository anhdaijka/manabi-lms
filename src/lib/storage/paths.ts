export type StorageBucket =
  | "course-assets"
  | "submission-media"
  | "teacher-feedback-audio";

export const BUCKET_LIMITS: Record<
  StorageBucket,
  { maxBytes: number; allowedMimes: string[] }
> = {
  "course-assets": {
    maxBytes: 15 * 1024 * 1024, // 15MB
    allowedMimes: [
      "application/pdf",
      "audio/mpeg",
      "audio/mp4",
      "audio/webm",
      "image/webp",
      "image/png",
      "image/jpeg",
    ],
  },
  "submission-media": {
    maxBytes: 5 * 1024 * 1024, // 5MB
    allowedMimes: [
      "image/webp",
      "image/jpeg",
      "image/png",
      "audio/webm",
      "audio/mp4",
      "audio/mpeg",
    ],
  },
  "teacher-feedback-audio": {
    maxBytes: 3 * 1024 * 1024, // 3MB
    allowedMimes: ["audio/webm", "audio/mp4", "audio/mpeg"],
  },
};

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned.slice(0, 80) || "file";
}

/**
 * Quy ước path khớp chính xác với RLS trong `06_SUPABASE_RLS_AND_AUTH.sql`:
 * - course-assets:          {workspace_id}/{course_id}/{filename}
 * - submission-media:       {classroom_id}/{student_id}/{submission_id}/{filename}
 * - teacher-feedback-audio: {classroom_id}/{submission_id}/{filename}
 */
export function buildCourseAssetPath(
  workspaceId: string,
  courseId: string,
  fileName: string
): string {
  return `${workspaceId}/${courseId}/${Date.now()}-${sanitizeFilename(fileName)}`;
}

export function buildSubmissionMediaPath(
  classroomId: string,
  studentId: string,
  submissionId: string,
  fileName: string
): string {
  return `${classroomId}/${studentId}/${submissionId}/${Date.now()}-${sanitizeFilename(fileName)}`;
}

export function buildTeacherFeedbackAudioPath(
  classroomId: string,
  submissionId: string,
  fileName: string
): string {
  return `${classroomId}/${submissionId}/${Date.now()}-${sanitizeFilename(fileName)}`;
}

export function isStoragePath(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length > 0 &&
    !trimmed.startsWith("http://") &&
    !trimmed.startsWith("https://")
  );
}
