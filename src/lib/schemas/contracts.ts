/**
 * ============================================================================
 * 10. MANABILMS — DATA CONTRACTS & ZOD SCHEMAS FOR ALL JSONB COLUMNS
 * ============================================================================
 * Đặt file này tại: `src/lib/schemas/contracts.ts`
 * Mục đích: Đảm bảo 100% tính nhất quán (Single Source of Truth) giữa
 *           Database JSONB, Server Actions, API Routes và React Forms.
 *           Antigravity Agent TUYỆT ĐỐI không tự bịa cấu trúc JSONB khác file này.
 * ============================================================================
 */

import { z } from "zod";

// ============================================================================
// 1. WORKSPACE & COURSE SETTINGS
// ============================================================================

export const SubjectTypeSchema = z.enum([
  "japanese",
  "english",
  "chinese",
  "korean",
  "general",
]);
export type SubjectType = z.infer<typeof SubjectTypeSchema>;

export const TtsLangSchema = z.enum([
  "ja-JP",
  "en-US",
  "en-GB",
  "zh-CN",
  "ko-KR",
  "vi-VN",
]);
export type TtsLang = z.infer<typeof TtsLangSchema>;

export const WorkspaceBrandingConfigSchema = z.object({
  skill_tags: z
    .array(z.string().min(1).max(40))
    .default(["Kanji", "Từ vựng", "Ngữ pháp", "Đọc hiểu", "Nghe hiểu", "Kaiwa"]),
  logo_url: z.string().url().optional().nullable(),
  primary_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});
export type WorkspaceBrandingConfig = z.infer<typeof WorkspaceBrandingConfigSchema>;

export const CourseSettingsSchema = z.object({
  enable_furigana: z.boolean().default(true),
  enable_tts: z.boolean().default(true),
  tts_lang: TtsLangSchema.default("ja-JP"),
  enable_tone_colors: z.boolean().default(true),
  skill_tags: z.array(z.string().min(1).max(40)).optional(),
});
export type CourseSettings = z.infer<typeof CourseSettingsSchema>;

export const StudyAudioProviderSchema = z.enum([
  "youtube",
  "spotify",
  "soundcloud",
]);
export type StudyAudioProvider = z.infer<typeof StudyAudioProviderSchema>;

export const StudyAudioPresetInputSchema = z.object({
  title: z.string().trim().min(2, "Tên kênh/bài nhạc tối thiểu 2 ký tự").max(120),
  source_url: z.string().trim().url("Vui lòng nhập đường dẫn hợp lệ (https://...)"),
  mood_tag: z.string().trim().min(1).max(40).default("Chill Lo-fi"),
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
});
export type StudyAudioPresetInput = z.infer<typeof StudyAudioPresetInputSchema>;

// ============================================================================
// 2. LESSON BLOCKS (`lesson_blocks.content_json`)
// ============================================================================

export const SlideEmbedContentSchema = z.object({
  raw_url: z.string().url(),
  embed_url: z.string().url(),
  provider: z.enum(["canva", "google_slides", "powerpoint", "other_whitelisted"]),
  aspect_ratio: z.enum(["16:9", "4:3"]).default("16:9"),
});

export const VideoUrlContentSchema = z.object({
  raw_url: z.string().url(),
  embed_url: z.string().url(),
  provider: z.enum(["youtube", "vimeo", "google_drive", "loom"]),
  duration_label: z.string().max(20).optional(),
});

export const RichTextContentSchema = z.object({
  markdown: z.string().min(1), // Hỗ trợ cú pháp [漢字](かんじ)
});

export const PdfContentSchema = z.object({
  file_url: z.string().min(1), // Supabase Storage path hoặc external URL
  file_name: z.string().min(1),
  file_size_bytes: z.number().int().nonnegative().optional(),
  allow_download: z.boolean().default(true),
});

export const AudioContentSchema = z.object({
  audio_url: z.string().min(1),
  transcript: z.string().optional(), // Hỗ trợ Furigana
  duration_seconds: z.number().nonnegative().optional(),
});

export const LessonBlockPayloadSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("slide_embed"), content: SlideEmbedContentSchema }),
  z.object({ type: z.literal("video_url"), content: VideoUrlContentSchema }),
  z.object({ type: z.literal("richtext"), content: RichTextContentSchema }),
  z.object({ type: z.literal("pdf"), content: PdfContentSchema }),
  z.object({ type: z.literal("audio"), content: AudioContentSchema }),
]);
export type LessonBlockPayload = z.infer<typeof LessonBlockPayloadSchema>;

// ============================================================================
// 3. ASSIGNMENT CONFIG (`assignments.config_json`)
// ============================================================================

export const ManualSubmissionTypeSchema = z.enum([
  "text",
  "video_url",
  "audio_record",
  "image_upload",
]);
export type ManualSubmissionType = z.infer<typeof ManualSubmissionTypeSchema>;

export const AssignmentConfigSchema = z.object({
  // Dùng cho Quiz / Mock Exam
  shuffle_questions: z.boolean().default(false),
  shuffle_options: z.boolean().default(false),
  time_limit_minutes: z.number().int().min(0).max(300).default(0), // 0 = không giới hạn
  max_attempts: z.number().int().min(0).max(100).default(0), // 0 = không giới hạn
  max_practice_checks: z.number().int().min(0).max(50).default(3), // 0 = tắt kiểm tra tức thì ở chế độ practice

  // Dùng cho Manual Task (Nói Kaiwa / Viết / Chụp vở)
  allowed_submission_types: z
    .array(ManualSubmissionTypeSchema)
    .default(["text", "video_url", "audio_record", "image_upload"]),
  rubric_text: z.string().max(2000).optional(),
  sample_answer: z.string().max(5000).optional(),
});
export type AssignmentConfig = z.infer<typeof AssignmentConfigSchema>;

// ============================================================================
// 4. QUESTIONS: OPTIONS & CORRECT ANSWERS (6 DẠNG CÂU HỎI)
// ============================================================================

export const ChoiceOptionSchema = z.object({
  id: z.string().min(1), // VD: "a", "b", "c", "d"
  text: z.string().min(1), // Hỗ trợ Furigana
  image_url: z.string().url().optional().nullable(),
});

export const MatchingPairSchema = z.object({
  left_id: z.string().min(1),
  left_text: z.string().min(1),
  right_id: z.string().min(1),
  right_text: z.string().min(1),
});

// Discriminated union đảm bảo options_json và correct_answer_json luôn khớp loại câu hỏi
export const QuestionPayloadSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("single_choice"),
    options_json: z.array(ChoiceOptionSchema).min(2).max(6),
    correct_answer_json: z.object({
      option_id: z.string().min(1),
    }),
  }),
  z.object({
    type: z.literal("multi_choice"),
    options_json: z.array(ChoiceOptionSchema).min(2).max(8),
    correct_answer_json: z.object({
      option_ids: z.array(z.string().min(1)).min(1),
    }),
  }),
  z.object({
    type: z.literal("true_false"),
    options_json: z.array(ChoiceOptionSchema).length(2).default([
      { id: "true", text: "Đúng (○)" },
      { id: "false", text: "Sai (×)" },
    ]),
    correct_answer_json: z.object({
      value: z.boolean(),
    }),
  }),
  z.object({
    type: z.literal("fill_blank"),
    options_json: z.object({
      placeholder: z.string().optional(),
      case_sensitive: z.boolean().default(false),
    }),
    correct_answer_json: z.object({
      accepted_answers: z.array(z.string().min(1)).min(1), // VD: ["べんきょう", "勉強"]
    }),
  }),
  z.object({
    type: z.literal("ordering"),
    // Dùng cho dạng tìm dấu sao ★ trong JLPT hoặc sắp xếp câu
    options_json: z.object({
      items: z.array(z.object({ id: z.string().min(1), text: z.string().min(1) })).min(2).max(10),
      star_position_index: z.number().int().min(0).optional(), // Optional: đánh dấu ô ★
    }),
    correct_answer_json: z.object({
      ordered_ids: z.array(z.string().min(1)).min(2),
    }),
  }),
  z.object({
    type: z.literal("matching"),
    options_json: z.object({
      left_items: z.array(z.object({ id: z.string().min(1), text: z.string().min(1) })).min(2),
      right_items: z.array(z.object({ id: z.string().min(1), text: z.string().min(1) })).min(2),
    }),
    correct_answer_json: z.object({
      // Map left_id -> right_id
      pairs: z.record(z.string(), z.string()),
    }),
  }),
]);
export type QuestionPayload = z.infer<typeof QuestionPayloadSchema>;

// ============================================================================
// 5. SUBMISSIONS: ANSWERS, GRADED DETAILS & MANUAL PAYLOAD
// ============================================================================

// Câu trả lời học sinh gửi lên theo từng question_id
export const StudentAnswerValueSchema = z.union([
  z.string(), // single_choice option_id hoặc fill_blank text
  z.boolean(), // true_false
  z.array(z.string()), // multi_choice option_ids hoặc ordering ordered_ids
  z.record(z.string(), z.string()), // matching pairs map
]);
export type StudentAnswerValue = z.infer<typeof StudentAnswerValueSchema>;

export const SubmissionAnswersMapSchema = z.record(
  z.string().uuid(),
  StudentAnswerValueSchema
);

// Snapshot kết quả chấm từng câu (chống lệch điểm khi giáo viên sửa đề gốc)
export const GradedQuestionDetailSchema = z.object({
  question_id: z.string().uuid(),
  is_correct: z.boolean(),
  points_earned: z.number().nonnegative(),
  max_points: z.number().positive(),
  student_answer: StudentAnswerValueSchema.nullable(),
  knowledge_tags: z.array(z.string()).default([]),
});
export type GradedQuestionDetail = z.infer<typeof GradedQuestionDetailSchema>;

// Bài nộp Manual Task (Nói Kaiwa / Viết / Chụp vở)
export const ManualSubmissionPayloadSchema = z
  .object({
    text: z.string().max(10000).optional(),
    video_url: z.string().url().optional(),
    video_embed_url: z.string().url().optional(),
    audio_path: z.string().optional(), // Path trong bucket `submission-media`
    audio_duration_sec: z.number().int().min(1).max(180).optional(),
    image_paths: z.array(z.string()).max(5).optional(), // Tối đa 5 ảnh WebP
  })
  .refine(
    (data) =>
      Boolean(
        (data.text && data.text.trim().length > 0) ||
          data.video_url ||
          data.audio_path ||
          (data.image_paths && data.image_paths.length > 0)
      ),
    { message: "Vui lòng nhập ít nhất một nội dung bài làm trước khi nộp." }
  );
export type ManualSubmissionPayload = z.infer<typeof ManualSubmissionPayloadSchema>;

// ============================================================================
// 6. CLASS SESSIONS ATTENDANCE (`class_sessions.attendance_json`)
// ============================================================================

export const AttendanceStatusSchema = z.enum([
  "present",
  "late",
  "absent_excused",
  "absent",
]);

export const AttendanceMapSchema = z.record(
  z.string().uuid(), // student_id
  z.object({
    status: AttendanceStatusSchema,
    note: z.string().max(200).optional().default(""),
  })
);
export type AttendanceMap = z.infer<typeof AttendanceMapSchema>;

// ============================================================================
// 7. BULK CSV/EXCEL IMPORT ROW VALIDATION SCHEMAS
// ============================================================================

export const CsvQuizRowSchema = z.object({
  group_key: z.string().trim().optional().default(""),
  group_passage: z.string().trim().optional().default(""),
  type: z.enum(["single_choice", "multi_choice", "true_false", "fill_blank", "ordering"]),
  prompt: z.string().trim().min(1, "Thiếu nội dung câu hỏi"),
  option_a: z.string().trim().optional().default(""),
  option_b: z.string().trim().optional().default(""),
  option_c: z.string().trim().optional().default(""),
  option_d: z.string().trim().optional().default(""),
  correct_answer: z.string().trim().min(1, "Thiếu đáp án đúng"),
  explanation: z.string().trim().optional().default(""),
  knowledge_tags: z.string().trim().optional().default(""),
  points: z.coerce.number().positive().default(1),
});
export type CsvQuizRow = z.infer<typeof CsvQuizRowSchema>;

export const CsvFlashcardRowSchema = z.object({
  front_text: z.string().trim().min(1, "Thiếu mặt trước (Từ/Kanji)"),
  reading_text: z.string().trim().optional().default(""),
  han_viet: z.string().trim().optional().default(""),
  back_meaning: z.string().trim().min(1, "Thiếu nghĩa của từ"),
  example_sentence: z.string().trim().optional().default(""),
  example_translation: z.string().trim().optional().default(""),
});
export type CsvFlashcardRow = z.infer<typeof CsvFlashcardRowSchema>;

// ============================================================================
// 8. GRADING ACTION PAYLOAD (TEACHER GRADING QUEUE)
// ============================================================================

export const TeacherGradeSubmissionSchema = z.object({
  submission_id: z.string().uuid(),
  score: z.number().min(0),
  status: z.enum(["graded", "redo_requested"]),
  teacher_feedback_text: z.string().max(3000).optional().default(""),
  teacher_feedback_audio_path: z.string().optional().nullable(),
});
export type TeacherGradeSubmission = z.infer<typeof TeacherGradeSubmissionSchema>;

// ============================================================================
// 9. 2-LAYER RBAC, STUDENT CRM & PARENT PROGRESS REPORTS (ZALO)
// ============================================================================

export const SystemRoleSchema = z.enum(["student", "teacher", "admin"]);
export type SystemRole = z.infer<typeof SystemRoleSchema>;

export const WorkspaceRoleSchema = z.enum(["owner", "co_teacher", "ta"]);
export type WorkspaceRole = z.infer<typeof WorkspaceRoleSchema>;

export const StudentCrmProfileSchema = z.object({
  enrollment_id: z.string().uuid(),
  classroom_id: z.string().uuid(),
  student_id: z.string().uuid(),
  student_alias: z.string().trim().max(80).optional().default(""),
  parent_name: z.string().trim().max(80).optional().default(""),
  parent_phone: z
    .string()
    .trim()
    .max(24)
    .refine(
      (val) => val === "" || /^[0-9+\-\s().]{8,20}$/.test(val),
      "Số điện thoại phụ huynh không hợp lệ (8–20 chữ số)."
    )
    .optional()
    .default(""),
  behavior_tags: z.array(z.string().trim().min(1).max(32)).max(8).default([]),
  private_notes: z.string().trim().max(3000).optional().default(""),
});
export type StudentCrmProfileInput = z.infer<typeof StudentCrmProfileSchema>;

export const ReportSkillRatingSchema = z.object({
  skill: z.string().trim().min(1, "Tên kỹ năng không được để trống").max(60),
  rating: z.coerce.number().int().min(1).max(5),
  note: z.string().trim().max(500).optional().default(""),
});
export type ReportSkillRating = z.infer<typeof ReportSkillRatingSchema>;

export const StudentProgressReportSchema = z.object({
  id: z.string().uuid().optional(),
  classroom_id: z.string().uuid(),
  enrollment_id: z.string().uuid().optional().nullable(),
  student_id: z.string().uuid(),
  period_label: z.string().trim().min(2, "Nhập tên kỳ nhận xét (VD: Tuần 4 - Tháng 12)").max(120),
  report_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày nhận xét không hợp lệ"),
  overall_rating: z.coerce.number().int().min(1).max(5).default(4),
  attendance_summary: z.string().trim().max(240).optional().default(""),
  skill_ratings: z.array(ReportSkillRatingSchema).min(1, "Cần ít nhất 1 kỹ năng đánh giá").max(12),
  strengths: z.string().trim().max(1500).optional().default(""),
  improvements: z.string().trim().max(1500).optional().default(""),
  parent_message: z.string().trim().max(1500).optional().default(""),
  status: z.enum(["draft", "finalized", "sent"]).default("finalized"),
});
export type StudentProgressReportInput = z.infer<typeof StudentProgressReportSchema>;

