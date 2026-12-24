import Papa from "papaparse";
import * as XLSX from "xlsx";
import {
  CsvFlashcardRowSchema,
  CsvQuizRowSchema,
  type CsvFlashcardRow,
  type CsvQuizRow,
} from "@/lib/schemas/contracts";

export interface ValidatedImportRow<T> {
  rowNumber: number;
  valid: boolean;
  data?: T;
  raw: Record<string, unknown>;
  errors: string[];
}

export const FLASHCARD_TEMPLATE_CSV =
  "\uFEFF" +
  [
    "front_text,reading_text,han_viet,back_meaning,example_sentence,example_translation",
    '勉強,べんきょう,MIỄN CƯỜNG,Học tập,[毎日](まいにち)[日本語](にほんご)を[勉強](べんきょう)します。,Mỗi ngày tôi đều học tiếng Nhật.',
    '図書館,としょかん,ĐỒ THƯ QUÁN,Thư viện,[図書館](としょかん)で[本](ほん)を[借](か)ります。,Tôi mượn sách ở thư viện.',
    '約束,やくそく,ƯỚC THÚC,Cuộc hẹn / Lời hứa,[明日](あした)[友達](ともだち)と[約束](やくそく)があります。,Ngày mai tôi có hẹn với bạn.',
  ].join("\r\n");

export const QUIZ_TEMPLATE_CSV =
  "\uFEFF" +
  [
    "group_key,group_passage,type,prompt,option_a,option_b,option_c,option_d,correct_answer,explanation,knowledge_tags,points",
    ',,single_choice,[毎日](まいにち)[日本語](にほんご)を＿＿＿います。,食べて,飲んで,勉強して,寝て,C,勉強する nghĩa là học tập.,Từ vựng N4;Động từ,1',
    'DOC_1,[昨日](きのう)、[私](わたし)は[図書館](としょかん)へ[行](い)って[本](ほん)を[借](か)りました。,single_choice,[私](わたし)は[昨日](きのう)どこへ[行](い)きましたか。,学校,図書館,スーパー,公園,B,Đoạn văn ghi 図書館へ行きました。,Đọc hiểu;N4,1',
    'DOC_1,,true_false,[私](わたし)は[本](ほん)を[買](か)いました。,,,,,false,Đoạn văn ghi 本を借りました (mượn), không phải mua.,Đọc hiểu;N4,1',
  ].join("\r\n");

export function downloadCsvTemplate(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function parseSpreadsheetFile(
  file: File
): Promise<Record<string, unknown>[]> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (ext === "csv") {
    const text = await file.text();
    const result = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.replace(/^\uFEFF/, "").trim().toLowerCase(),
    });
    return result.data;
  }

  if (ext === "xlsx" || ext === "xls") {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const firstSheet = workbook.SheetNames[0];
    if (!firstSheet) return [];
    const sheet = workbook.Sheets[firstSheet];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: "",
      raw: false,
    });
    return rawRows.map((row) => {
      const normalized: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(row)) {
        normalized[k.replace(/^\uFEFF/, "").trim().toLowerCase()] =
          v === null || v === undefined ? "" : String(v).trim();
      }
      return normalized;
    });
  }

  throw new Error("Chỉ hỗ trợ tệp định dạng .csv, .xlsx hoặc .xls.");
}

export function validateFlashcardRows(
  rows: Record<string, unknown>[]
): ValidatedImportRow<CsvFlashcardRow>[] {
  return rows.map((raw, idx) => {
    const parsed = CsvFlashcardRowSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        rowNumber: idx + 2,
        valid: false,
        raw,
        errors: parsed.error.issues.map((i) => i.message),
      };
    }
    return {
      rowNumber: idx + 2,
      valid: true,
      data: parsed.data,
      raw,
      errors: [],
    };
  });
}

function getChoiceLetters(row: CsvQuizRow): string[] {
  const letters: string[] = [];
  if (row.option_a) letters.push("A");
  if (row.option_b) letters.push("B");
  if (row.option_c) letters.push("C");
  if (row.option_d) letters.push("D");
  return letters;
}

export function validateQuizRows(
  rows: Record<string, unknown>[]
): ValidatedImportRow<CsvQuizRow>[] {
  return rows.map((raw, idx) => {
    const parsed = CsvQuizRowSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        rowNumber: idx + 2,
        valid: false,
        raw,
        errors: parsed.error.issues.map((i) => i.message),
      };
    }

    const row = parsed.data;
    const errors: string[] = [];
    const availableLetters = getChoiceLetters(row);

    if (row.type === "single_choice") {
      if (availableLetters.length < 2) {
        errors.push("Cần ít nhất 2 lựa chọn (option_a, option_b).");
      }
      const ans = row.correct_answer.toUpperCase();
      if (!availableLetters.includes(ans)) {
        errors.push(`Đáp án "${row.correct_answer}" không khớp các lựa chọn (${availableLetters.join(", ")}).`);
      }
    } else if (row.type === "multi_choice") {
      if (availableLetters.length < 2) {
        errors.push("Cần ít nhất 2 lựa chọn.");
      }
      const answers = row.correct_answer
        .split("|")
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      if (
        answers.length === 0 ||
        answers.some((a) => !availableLetters.includes(a))
      ) {
        errors.push(`Đáp án "${row.correct_answer}" không hợp lệ (ví dụ chuẩn: A|C).`);
      }
    } else if (row.type === "true_false") {
      const lower = row.correct_answer.toLowerCase();
      if (lower !== "true" && lower !== "false") {
        errors.push('Đáp án true_false phải là "true" hoặc "false".');
      }
    } else if (row.type === "ordering") {
      if (availableLetters.length < 2) {
        errors.push("Câu sắp xếp cần ít nhất 2 mảnh câu (option_a..d).");
      }
      const indices = row.correct_answer
        .split("|")
        .map((s) => Number.parseInt(s.trim(), 10));
      const expectedCount = availableLetters.length;
      const validSet =
        indices.length === expectedCount &&
        indices.every((n) => n >= 1 && n <= expectedCount) &&
        new Set(indices).size === expectedCount;
      if (!validSet) {
        errors.push(
          `Đáp án ordering phải là hoán vị 1..${expectedCount} phân cách bởi | (VD: 2|1|3|4).`
        );
      }
    }

    return {
      rowNumber: idx + 2,
      valid: errors.length === 0,
      data: errors.length === 0 ? row : undefined,
      raw,
      errors,
    };
  });
}

/**
 * Chuyển 1 dòng CSV Quiz hợp lệ thành options_json + correct_answer_json đúng chuẩn file 10.
 */
export function convertCsvQuizRowToDbPayload(row: CsvQuizRow) {
  const letters = [
    { key: "a", text: row.option_a },
    { key: "b", text: row.option_b },
    { key: "c", text: row.option_c },
    { key: "d", text: row.option_d },
  ].filter((o) => o.text.length > 0);

  const knowledge_tags = row.knowledge_tags
    ? row.knowledge_tags
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  if (row.type === "single_choice") {
    return {
      type: row.type,
      options_json: letters.map((o) => ({ id: o.key, text: o.text })),
      correct_answer_json: {
        option_id: row.correct_answer.trim().toLowerCase(),
      },
      knowledge_tags,
    };
  }

  if (row.type === "multi_choice") {
    return {
      type: row.type,
      options_json: letters.map((o) => ({ id: o.key, text: o.text })),
      correct_answer_json: {
        option_ids: row.correct_answer
          .split("|")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
      },
      knowledge_tags,
    };
  }

  if (row.type === "true_false") {
    return {
      type: row.type,
      options_json: [
        { id: "true", text: "Đúng (○)" },
        { id: "false", text: "Sai (×)" },
      ],
      correct_answer_json: {
        value: row.correct_answer.trim().toLowerCase() === "true",
      },
      knowledge_tags,
    };
  }

  if (row.type === "fill_blank") {
    return {
      type: row.type,
      options_json: { case_sensitive: false },
      correct_answer_json: {
        accepted_answers: row.correct_answer
          .split("|")
          .map((s) => s.trim())
          .filter(Boolean),
      },
      knowledge_tags,
    };
  }

  // ordering
  const items = letters.map((o, idx) => ({
    id: String(idx + 1),
    text: o.text,
  }));
  return {
    type: "ordering" as const,
    options_json: { items },
    correct_answer_json: {
      ordered_ids: row.correct_answer
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean),
    },
    knowledge_tags,
  };
}
