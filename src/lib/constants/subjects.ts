import type { SubjectType } from "@/lib/schemas/contracts";

export interface SubjectPreset {
  value: SubjectType;
  label: string;
  description: string;
  enableFuriganaDefault: boolean;
  ttsLangDefault: "ja-JP" | "en-US" | "vi-VN";
  skillTags: string[];
}

export const SUBJECT_PRESETS: Record<SubjectType, SubjectPreset> = {
  japanese: {
    value: "japanese",
    label: "Tiếng Nhật (JLPT)",
    description: "Tự động bật Furigana, đọc TTS tiếng Nhật & bộ nhãn kỹ năng JLPT.",
    enableFuriganaDefault: true,
    ttsLangDefault: "ja-JP",
    skillTags: ["Kanji", "Từ vựng", "Ngữ pháp", "Đọc hiểu", "Nghe hiểu", "Kaiwa"],
  },
  english: {
    value: "english",
    label: "Tiếng Anh",
    description: "Phù hợp dạy giao tiếp, IELTS, TOEIC hoặc ôn thi THPT.",
    enableFuriganaDefault: false,
    ttsLangDefault: "en-US",
    skillTags: ["Vocabulary", "Grammar", "Reading", "Listening", "Speaking", "Writing"],
  },
  general: {
    value: "general",
    label: "Đa môn / Tổng quát",
    description: "Dành cho Toán, Lý, Hóa, Tin học hoặc các khóa học kỹ năng khác.",
    enableFuriganaDefault: false,
    ttsLangDefault: "vi-VN",
    skillTags: ["Lý thuyết", "Bài tập", "Thực hành", "Kiểm tra", "Ôn tập"],
  },
};

export const SUBJECT_OPTIONS: SubjectPreset[] = [
  SUBJECT_PRESETS.japanese,
  SUBJECT_PRESETS.english,
  SUBJECT_PRESETS.general,
];
