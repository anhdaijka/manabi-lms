import type { SubjectType } from "@/lib/schemas/contracts";

export type KnowledgeTier = "learned" | "current" | "uncharted";

export interface GameVocabItem {
  id: string;
  term: string;
  reading: string;
  meaning: string;
  hanViet?: string | null;
  subjectType: SubjectType;
  lessonId: string;
  lessonTitle: string;
  classroomId?: string;
  masteryTier: KnowledgeTier;
  xpMultiplier: 1 | 1.3 | 1.8;
}

export const TIER_MULTIPLIERS: Record<KnowledgeTier, 1 | 1.3 | 1.8> = {
  learned: 1,
  current: 1.3,
  uncharted: 1.8,
};

const RUBY_REGEX = /\[([^\]]+?)\]\(([^)]+?)\)/g;

/**
 * Strips inline [Kanji](furigana) annotations to yield plain display term
 * AND a pure reading string.
 */
export function parseAnnotatedTerm(raw: string): {
  plainTerm: string;
  extractedReading: string;
} {
  const cleaned = raw
    .replace(/[`*_~]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  let hasRuby = false;
  const plainTerm = cleaned.replace(RUBY_REGEX, (_, base: string) => {
    hasRuby = true;
    return base.trim();
  });

  const extractedReading = hasRuby
    ? cleaned.replace(RUBY_REGEX, (_, _base: string, reading: string) =>
        reading.trim()
      )
    : "";

  return {
    plainTerm: plainTerm.trim(),
    extractedReading: extractedReading.trim(),
  };
}

function cleanMeaningText(raw: string): string {
  const { plainTerm } = parseAnnotatedTerm(raw);
  // Keep concise primary meaning before verbose parenthetical examples
  const withoutParens = plainTerm
    .replace(/\([^)]{18,}\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const base = withoutParens || plainTerm;
  return base.length > 52 ? `${base.slice(0, 50).trim()}…` : base;
}

/**
 * Extracts playable vocabulary pairs from Markdown theory tables
 * (e.g. `| [食](た)べます | たべます | THỰC | Ăn (...) |`)
 * and bulleted annotated entries so EVERY teacher lesson powers the 2D games!
 */
export function extractVocabFromMarkdown(
  markdown: string,
  meta: {
    lessonId: string;
    lessonTitle: string;
    subjectType: SubjectType;
    classroomId?: string;
    masteryTier: KnowledgeTier;
  }
): GameVocabItem[] {
  const items: GameVocabItem[] = [];
  const seen = new Set<string>();
  const lines = markdown.split(/\r?\n/);

  let idx = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // 1. Markdown table row: | col1 | col2 | col3 | col4 |
    if (line.startsWith("|") && line.endsWith("|")) {
      const cells = line
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());

      if (cells.length < 2) continue;

      // Skip header separator row (|:---|---:|)
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;

      const firstLower = cells[0].toLowerCase();
      if (
        firstLower.includes("động từ") ||
        firstLower.includes("từ vựng") ||
        firstLower.includes("word") ||
        firstLower.includes("kanji") ||
        firstLower.includes("hán tự") ||
        firstLower.includes("thuật ngữ") ||
        firstLower === "từ"
      ) {
        continue;
      }

      const col0 = parseAnnotatedTerm(cells[0]);
      if (!col0.plainTerm || col0.plainTerm.length > 36) continue;

      let reading = col0.extractedReading;
      let hanViet: string | null = null;
      let meaningRaw = "";

      if (cells.length >= 4) {
        // Common 4-col language table: Term | Reading | Han-Viet | Meaning
        const col1 = parseAnnotatedTerm(cells[1]).plainTerm;
        if (!reading && col1 && col1 !== "-") reading = col1;
        const col2 = parseAnnotatedTerm(cells[2]).plainTerm;
        if (col2 && col2.length <= 24 && col2 !== "-") hanViet = col2;
        meaningRaw = cells[3];
      } else if (cells.length === 3) {
        // 3-col table: Term | Reading | Meaning
        const col1 = parseAnnotatedTerm(cells[1]).plainTerm;
        if (!reading && col1 && col1 !== "-") reading = col1;
        meaningRaw = cells[2];
      } else {
        // 2-col table: Term | Meaning
        meaningRaw = cells[1];
      }

      const meaning = cleanMeaningText(meaningRaw);
      if (!meaning || meaning === "-" || meaning.length < 1) continue;

      const key = `${col0.plainTerm.toLowerCase()}::${meaning.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);

      items.push({
        id: `md-${meta.lessonId}-${idx++}`,
        term: col0.plainTerm,
        reading: reading || col0.plainTerm,
        meaning,
        hanViet,
        subjectType: meta.subjectType,
        lessonId: meta.lessonId,
        lessonTitle: meta.lessonTitle,
        classroomId: meta.classroomId,
        masteryTier: meta.masteryTier,
        xpMultiplier: TIER_MULTIPLIERS[meta.masteryTier],
      });
      continue;
    }

    // 2. Bulleted ruby entry: - [水](みず): nước  OR  - [食べる](たべる) — ăn
    if (/^[-*+]\s+/.test(line) && line.includes("[") && line.includes("](")) {
      const stripped = line.replace(/^[-*+]\s+/, "");
      const sepMatch = stripped.match(/\s*(?::|—|–|-)\s+/);
      if (!sepMatch || sepMatch.index === undefined) continue;
      const left = stripped.slice(0, sepMatch.index);
      const right = stripped.slice(sepMatch.index + sepMatch[0].length);
      const parsedLeft = parseAnnotatedTerm(left);
      const meaning = cleanMeaningText(right);
      if (
        !parsedLeft.plainTerm ||
        parsedLeft.plainTerm.length > 30 ||
        !meaning
      ) {
        continue;
      }
      const key = `${parsedLeft.plainTerm.toLowerCase()}::${meaning.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);

      items.push({
        id: `mdb-${meta.lessonId}-${idx++}`,
        term: parsedLeft.plainTerm,
        reading: parsedLeft.extractedReading || parsedLeft.plainTerm,
        meaning,
        hanViet: null,
        subjectType: meta.subjectType,
        lessonId: meta.lessonId,
        lessonTitle: meta.lessonTitle,
        classroomId: meta.classroomId,
        masteryTier: meta.masteryTier,
        xpMultiplier: TIER_MULTIPLIERS[meta.masteryTier],
      });
    }
  }

  return items;
}

/**
 * Splits a target reading / word into 2–5 interactive Rune Tiles for tactile
 * assembly gameplay (works cleanly for Kana, Pinyin, Hangul, English & Vietnamese!).
 */
export function buildRuneCraftingChallenge(
  item: GameVocabItem,
  distractorPool: GameVocabItem[]
): {
  promptLabel: string;
  promptMain: string;
  promptSub: string;
  answerDisplay: string;
  correctTokens: string[];
  shuffledTiles: { id: string; text: string; isDistractor: boolean }[];
} {
  // Decide what the player crafts:
  // If item has a distinct reading (e.g. Kanji -> Hiragana, Hanzi -> Pinyin), craft the reading!
  // Otherwise craft the term itself from the meaning prompt!
  const hasDistinctReading =
    item.reading.trim().length >= 2 &&
    item.reading.trim().toLowerCase() !== item.term.trim().toLowerCase();

  const targetRaw = (hasDistinctReading ? item.reading : item.term).trim();
  const promptMain = hasDistinctReading ? item.term : item.meaning;
  const promptSub = hasDistinctReading
    ? `Nghĩa: ${item.meaning}${item.hanViet ? ` · ${item.hanViet}` : ""}`
    : `Chủ đề: ${item.lessonTitle}`;
  const promptLabel = hasDistinctReading
    ? "Ghép cách đọc đúng"
    : "Ghép từ đúng";

  const correctTokens = splitIntoChunks(targetRaw);

  // Build 2–3 plausible distractor rune tiles from other items in the pool
  const distractorTokens: string[] = [];
  const used = new Set(correctTokens.map((t) => t.toLowerCase()));

  for (const other of distractorPool) {
    if (other.id === item.id) continue;
    const otherTarget = hasDistinctReading ? other.reading : other.term;
    const otherChunks = splitIntoChunks(otherTarget);
    for (const chunk of otherChunks) {
      if (
        chunk &&
        !used.has(chunk.toLowerCase()) &&
        distractorTokens.length < 2
      ) {
        used.add(chunk.toLowerCase());
        distractorTokens.push(chunk);
      }
    }
    if (distractorTokens.length >= 2) break;
  }

  const allTiles = [
    ...correctTokens.map((text, i) => ({
      id: `c-${i}-${text}`,
      text,
      isDistractor: false,
    })),
    ...distractorTokens.map((text, i) => ({
      id: `d-${i}-${text}`,
      text,
      isDistractor: true,
    })),
  ];

  // Deterministic-safe Fisher-Yates shuffle
  for (let i = allTiles.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = allTiles[i];
    allTiles[i] = allTiles[j];
    allTiles[j] = tmp;
  }

  return {
    promptLabel,
    promptMain,
    promptSub,
    answerDisplay: targetRaw,
    correctTokens,
    shuffledTiles: allTiles,
  };
}

function splitIntoChunks(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return ["?"];

  // Multi-word phrase (Pinyin / English / Vietnamese): split by spaces first
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2 && words.length <= 5) {
    return words;
  }
  if (words.length > 5) {
    return words.slice(0, 5);
  }

  // Single word (Japanese kana, Hangul, or English word): split cleanly into 2–4 chunks
  const chars = Array.from(trimmed);
  if (chars.length <= 4) {
    return chars;
  }

  const targetChunkCount = Math.min(4, Math.max(3, Math.ceil(chars.length / 2)));
  const chunkSize = Math.ceil(chars.length / targetChunkCount);
  const chunks: string[] = [];
  for (let i = 0; i < chars.length; i += chunkSize) {
    chunks.push(chars.slice(i, i + chunkSize).join(""));
  }
  return chunks;
}

/**
 * Curated Starter Packs (ONLY used as fallback when a brand-new user hasn't
 * joined any classroom with vocabulary yet). Stratified into 3 clear levels!
 */
export const STARTER_PACK_ITEMS: GameVocabItem[] = [
  // Japanese — Level 1 (Learned)
  { id: "st-jp-1", term: "食べます", reading: "たべます", meaning: "Ăn", hanViet: "THỰC", subjectType: "japanese", lessonId: "starter-jp-1", lessonTitle: "Khởi động Nhật · Cấp 1", masteryTier: "learned", xpMultiplier: 1 },
  { id: "st-jp-2", term: "飲みます", reading: "のみます", meaning: "Uống", hanViet: "ẨM", subjectType: "japanese", lessonId: "starter-jp-1", lessonTitle: "Khởi động Nhật · Cấp 1", masteryTier: "learned", xpMultiplier: 1 },
  { id: "st-jp-3", term: "見ます", reading: "みます", meaning: "Xem, nhìn", hanViet: "KIẾN", subjectType: "japanese", lessonId: "starter-jp-1", lessonTitle: "Khởi động Nhật · Cấp 1", masteryTier: "learned", xpMultiplier: 1 },
  { id: "st-jp-4", term: "読みます", reading: "よみます", meaning: "Đọc sách", hanViet: "ĐỘC", subjectType: "japanese", lessonId: "starter-jp-1", lessonTitle: "Khởi động Nhật · Cấp 1", masteryTier: "learned", xpMultiplier: 1 },
  { id: "st-jp-5", term: "書きます", reading: "かきます", meaning: "Viết, vẽ", hanViet: "THƯ", subjectType: "japanese", lessonId: "starter-jp-1", lessonTitle: "Khởi động Nhật · Cấp 1", masteryTier: "learned", xpMultiplier: 1 },
  { id: "st-jp-6", term: "買います", reading: "かいます", meaning: "Mua sắm", hanViet: "MÃI", subjectType: "japanese", lessonId: "starter-jp-1", lessonTitle: "Khởi động Nhật · Cấp 1", masteryTier: "learned", xpMultiplier: 1 },
  // Japanese — Level 2 (Current)
  { id: "st-jp-7", term: "図書館", reading: "としょかん", meaning: "Thư viện", hanViet: "ĐỒ THƯ QUÁN", subjectType: "japanese", lessonId: "starter-jp-2", lessonTitle: "Khởi động Nhật · Cấp 2", masteryTier: "current", xpMultiplier: 1.3 },
  { id: "st-jp-8", term: "新幹線", reading: "しんかんせん", meaning: "Tàu cao tốc Shinkansen", hanViet: "TÂN CÁN TUYẾN", subjectType: "japanese", lessonId: "starter-jp-2", lessonTitle: "Khởi động Nhật · Cấp 2", masteryTier: "current", xpMultiplier: 1.3 },
  { id: "st-jp-9", term: "約束", reading: "やくそく", meaning: "Lời hứa, cuộc hẹn", hanViet: "ƯỚC THÚC", subjectType: "japanese", lessonId: "starter-jp-2", lessonTitle: "Khởi động Nhật · Cấp 2", masteryTier: "current", xpMultiplier: 1.3 },
  // Japanese — Level 3 (Uncharted x1.8 XP!)
  { id: "st-jp-10", term: "一生懸命", reading: "いっしょうけんめい", meaning: "Nỗ lực hết sức mình", hanViet: "NHẤT SINH HUYỀN MỆNH", subjectType: "japanese", lessonId: "starter-jp-3", lessonTitle: "Vượt cấp Nhật · Cấp 3", masteryTier: "uncharted", xpMultiplier: 1.8 },
  { id: "st-jp-11", term: "経験", reading: "けいけん", meaning: "Kinh nghiệm sống", hanViet: "KINH NGHIỆM", subjectType: "japanese", lessonId: "starter-jp-3", lessonTitle: "Vượt cấp Nhật · Cấp 3", masteryTier: "uncharted", xpMultiplier: 1.8 },
  { id: "st-jp-12", term: "環境", reading: "かんきょう", meaning: "Môi trường", hanViet: "HOÀN CẢNH", subjectType: "japanese", lessonId: "starter-jp-3", lessonTitle: "Vượt cấp Nhật · Cấp 3", masteryTier: "uncharted", xpMultiplier: 1.8 },

  // English — Stratified
  { id: "st-en-1", term: "journey", reading: "journey", meaning: "Hành trình", subjectType: "english", lessonId: "starter-en-1", lessonTitle: "Khởi động Anh · Cấp 1", masteryTier: "learned", xpMultiplier: 1 },
  { id: "st-en-2", term: "curious", reading: "curious", meaning: "Tò mò, ham học hỏi", subjectType: "english", lessonId: "starter-en-1", lessonTitle: "Khởi động Anh · Cấp 1", masteryTier: "learned", xpMultiplier: 1 },
  { id: "st-en-3", term: "horizon", reading: "horizon", meaning: "Đường chân trời", subjectType: "english", lessonId: "starter-en-2", lessonTitle: "Khởi động Anh · Cấp 2", masteryTier: "current", xpMultiplier: 1.3 },
  { id: "st-en-4", term: "resilient", reading: "resilient", meaning: "Kiên cường, bền bỉ", subjectType: "english", lessonId: "starter-en-3", lessonTitle: "Vượt cấp Anh · Cấp 3", masteryTier: "uncharted", xpMultiplier: 1.8 },

  // Chinese — Stratified
  { id: "st-zh-1", term: "学习", reading: "xué xí", meaning: "Học tập", hanViet: "HỌC TẬP", subjectType: "chinese", lessonId: "starter-zh-1", lessonTitle: "Khởi động Trung · Cấp 1", masteryTier: "learned", xpMultiplier: 1 },
  { id: "st-zh-2", term: "朋友", reading: "péng you", meaning: "Bạn bè", hanViet: "BẰNG HỮU", subjectType: "chinese", lessonId: "starter-zh-1", lessonTitle: "Khởi động Trung · Cấp 1", masteryTier: "learned", xpMultiplier: 1 },
  { id: "st-zh-3", term: "坚持", reading: "jiān chí", meaning: "Kiên trì bền bỉ", hanViet: "KIÊN TRÌ", subjectType: "chinese", lessonId: "starter-zh-3", lessonTitle: "Vượt cấp Trung · Cấp 3", masteryTier: "uncharted", xpMultiplier: 1.8 },

  // Korean — Stratified
  { id: "st-ko-1", term: "공부하다", reading: "gongbuhada", meaning: "Học bài", subjectType: "korean", lessonId: "starter-ko-1", lessonTitle: "Khởi động Hàn · Cấp 1", masteryTier: "learned", xpMultiplier: 1 },
  { id: "st-ko-2", term: "약속", reading: "yaksok", meaning: "Cuộc hẹn, lời hứa", subjectType: "korean", lessonId: "starter-ko-2", lessonTitle: "Khởi động Hàn · Cấp 2", masteryTier: "current", xpMultiplier: 1.3 },
  { id: "st-ko-3", term: "도전하다", reading: "dojeonhada", meaning: "Thử thách bản thân", subjectType: "korean", lessonId: "starter-ko-3", lessonTitle: "Vượt cấp Hàn · Cấp 3", masteryTier: "uncharted", xpMultiplier: 1.8 },
];
