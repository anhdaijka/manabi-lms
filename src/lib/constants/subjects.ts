import type { SubjectType, TtsLang } from "@/lib/schemas/contracts";

export interface SubjectPreset {
  value: SubjectType;
  label: string;
  shortLabel: string;
  countryName: string;
  description: string;
  enableFuriganaDefault: boolean;
  ttsLangDefault: TtsLang;
  ttsOptions: { value: TtsLang; label: string }[];
  annotationLabel: string;
  annotationShortLabel: string;
  annotationExample: string;
  handwritingGuide: "kanji" | "hanzi" | "hangul" | null;
  skillTags: string[];
}

export const SUBJECT_PRESETS: Record<SubjectType, SubjectPreset> = {
  japanese: {
    value: "japanese",
    label: "Tiếng Nhật (JLPT)",
    shortLabel: "Tiếng Nhật",
    countryName: "Nhật Bản",
    description:
      "Bật sẵn Furigana, bảng luyện viết Kanji, đọc TTS tiếng Nhật & bộ nhãn kỹ năng JLPT.",
    enableFuriganaDefault: true,
    ttsLangDefault: "ja-JP",
    ttsOptions: [{ value: "ja-JP", label: "Tiếng Nhật (ja-JP)" }],
    annotationLabel: "Furigana",
    annotationShortLabel: "あ/漢",
    annotationExample: "[勉強](べんきょう)",
    handwritingGuide: "kanji",
    skillTags: ["Kanji", "Từ vựng", "Ngữ pháp", "Đọc hiểu", "Nghe hiểu", "Kaiwa"],
  },
  english: {
    value: "english",
    label: "Tiếng Anh (IELTS / Giao tiếp)",
    shortLabel: "Tiếng Anh",
    countryName: "Anh / Mỹ",
    description:
      "Hỗ trợ phiên âm IPA, đọc phát âm Anh-Mỹ / Anh-Anh & nhãn kỹ năng IELTS, TOEIC.",
    enableFuriganaDefault: true,
    ttsLangDefault: "en-US",
    ttsOptions: [
      { value: "en-US", label: "Tiếng Anh - Mỹ (en-US)" },
      { value: "en-GB", label: "Tiếng Anh - Anh (en-GB)" },
    ],
    annotationLabel: "Phiên âm IPA",
    annotationShortLabel: "IPA",
    annotationExample: "[schedule](/ˈʃedjuːl/)",
    handwritingGuide: null,
    skillTags: [
      "Vocabulary",
      "Grammar",
      "Reading",
      "Listening",
      "Speaking",
      "Writing",
    ],
  },
  chinese: {
    value: "chinese",
    label: "Tiếng Trung (HSK)",
    shortLabel: "Tiếng Trung",
    countryName: "Trung Quốc",
    description:
      "Bật sẵn Pinyin kèm tô màu 4 thanh điệu, bảng luyện viết Hán tự Điền tự & đọc TTS zh-CN.",
    enableFuriganaDefault: true,
    ttsLangDefault: "zh-CN",
    ttsOptions: [{ value: "zh-CN", label: "Tiếng Trung Phổ Thông (zh-CN)" }],
    annotationLabel: "Pinyin",
    annotationShortLabel: "Pīn",
    annotationExample: "[你好](nǐ hǎo)",
    handwritingGuide: "hanzi",
    skillTags: ["Hán tự", "Từ vựng", "Ngữ pháp", "Đọc hiểu", "Nghe hiểu", "Khẩu ngữ"],
  },
  korean: {
    value: "korean",
    label: "Tiếng Hàn (TOPIK)",
    shortLabel: "Tiếng Hàn",
    countryName: "Hàn Quốc",
    description:
      "Hỗ trợ phiên âm cách đọc Hangul, bảng luyện viết ô Hangul, đọc TTS ko-KR & nhãn TOPIK.",
    enableFuriganaDefault: true,
    ttsLangDefault: "ko-KR",
    ttsOptions: [{ value: "ko-KR", label: "Tiếng Hàn (ko-KR)" }],
    annotationLabel: "Phiên âm",
    annotationShortLabel: "한/a",
    annotationExample: "[한국어](han-gu-geo)",
    handwritingGuide: "hangul",
    skillTags: ["Từ vựng", "Ngữ pháp", "Đọc hiểu", "Nghe hiểu", "Viết (쓰기)", "Giao tiếp"],
  },
  general: {
    value: "general",
    label: "Đa môn / Tổng quát",
    shortLabel: "Đa môn",
    countryName: "Đa môn",
    description:
      "Dành cho Toán, Lý, Hóa, Tin học hoặc các khóa học kỹ năng chuyên môn khác.",
    enableFuriganaDefault: false,
    ttsLangDefault: "vi-VN",
    ttsOptions: [{ value: "vi-VN", label: "Tiếng Việt (vi-VN)" }],
    annotationLabel: "Chú thích",
    annotationShortLabel: "Chú thích",
    annotationExample: "[thuật ngữ](giải nghĩa)",
    handwritingGuide: null,
    skillTags: ["Lý thuyết", "Bài tập", "Thực hành", "Kiểm tra", "Ôn tập"],
  },
};

export const SUBJECT_OPTIONS: SubjectPreset[] = [
  SUBJECT_PRESETS.japanese,
  SUBJECT_PRESETS.english,
  SUBJECT_PRESETS.chinese,
  SUBJECT_PRESETS.korean,
  SUBJECT_PRESETS.general,
];

export const ALL_TTS_LANG_OPTIONS: { value: TtsLang; label: string }[] = [
  { value: "ja-JP", label: "Tiếng Nhật (ja-JP)" },
  { value: "en-US", label: "Tiếng Anh - Mỹ (en-US)" },
  { value: "en-GB", label: "Tiếng Anh - Anh (en-GB)" },
  { value: "zh-CN", label: "Tiếng Trung (zh-CN)" },
  { value: "ko-KR", label: "Tiếng Hàn (ko-KR)" },
  { value: "vi-VN", label: "Tiếng Việt (vi-VN)" },
];
