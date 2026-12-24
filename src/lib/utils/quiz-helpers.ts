export interface MatchPairStyle {
  name: string;
  cardClass: string;
  badgeClass: string;
  ringClass: string;
}

/**
 * 6 màu tương phản rõ để phân biệt từng cặp nối trong câu hỏi Matching.
 */
export const MATCH_PAIR_PALETTE: MatchPairStyle[] = [
  {
    name: "indigo",
    cardClass: "border-indigo-400 bg-indigo-50 text-indigo-950",
    badgeClass: "bg-indigo-600 text-white",
    ringClass: "ring-indigo-400",
  },
  {
    name: "emerald",
    cardClass: "border-emerald-400 bg-emerald-50 text-emerald-950",
    badgeClass: "bg-emerald-600 text-white",
    ringClass: "ring-emerald-400",
  },
  {
    name: "amber",
    cardClass: "border-amber-400 bg-amber-50 text-amber-950",
    badgeClass: "bg-amber-600 text-white",
    ringClass: "ring-amber-400",
  },
  {
    name: "rose",
    cardClass: "border-rose-400 bg-rose-50 text-rose-950",
    badgeClass: "bg-rose-600 text-white",
    ringClass: "ring-rose-400",
  },
  {
    name: "violet",
    cardClass: "border-violet-400 bg-violet-50 text-violet-950",
    badgeClass: "bg-violet-600 text-white",
    ringClass: "ring-violet-400",
  },
  {
    name: "cyan",
    cardClass: "border-cyan-400 bg-cyan-50 text-cyan-950",
    badgeClass: "bg-cyan-600 text-white",
    ringClass: "ring-cyan-400",
  },
];

/**
 * Gán cặp nối 1–1 chặt chẽ:
 * - Nếu `rightId` đã được nối với một mục bên trái khác, tự động gỡ liên kết cũ đó.
 * - Sau đó nối `leftId -> rightId`.
 */
export function assignMatchPair(
  pairs: Record<string, string>,
  leftId: string,
  rightId: string
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(pairs)) {
    if (k === leftId || v === rightId) continue;
    next[k] = v;
  }
  next[leftId] = rightId;
  return next;
}

/**
 * Gỡ liên kết của 1 mục bên trái.
 */
export function unpairMatch(
  pairs: Record<string, string>,
  leftId: string
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(pairs)) {
    if (k === leftId) continue;
    next[k] = v;
  }
  return next;
}

/**
 * Gỡ liên kết đang trỏ tới 1 mục bên phải.
 */
export function unpairMatchByRight(
  pairs: Record<string, string>,
  rightId: string
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(pairs)) {
    if (v === rightId) continue;
    next[k] = v;
  }
  return next;
}

export type QuestionCompletionState = "empty" | "partial" | "complete";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Tính chính xác trạng thái hoàn thành của 1 câu hỏi:
 * - `matching`: chỉ `"complete"` khi đã nối đủ toàn bộ mục cột trái; nối 1 phần là `"partial"`.
 * - `ordering`: chỉ `"complete"` khi đã xếp đủ toàn bộ mảnh; xếp 1 phần là `"partial"`.
 * - Các dạng khác: có dữ liệu là `"complete"`, ngược lại là `"empty"`.
 */
export function getQuestionCompletionState(
  question: { type: string; options_json: unknown },
  answer: unknown
): QuestionCompletionState {
  if (answer === undefined || answer === null) return "empty";

  if (question.type === "matching") {
    if (!isRecord(answer)) return "empty";
    const pairCount = Object.keys(answer).length;
    if (pairCount === 0) return "empty";
    const leftItems =
      isRecord(question.options_json) &&
      Array.isArray(question.options_json.left_items)
        ? question.options_json.left_items
        : [];
    if (leftItems.length > 0 && pairCount < leftItems.length) {
      return "partial";
    }
    return "complete";
  }

  if (question.type === "ordering") {
    if (!Array.isArray(answer) || answer.length === 0) return "empty";
    const items =
      isRecord(question.options_json) &&
      Array.isArray(question.options_json.items)
        ? question.options_json.items
        : [];
    if (items.length > 0 && answer.length < items.length) {
      return "partial";
    }
    return "complete";
  }

  if (typeof answer === "string") {
    return answer.trim().length > 0 ? "complete" : "empty";
  }
  if (typeof answer === "boolean") return "complete";
  if (Array.isArray(answer)) return answer.length > 0 ? "complete" : "empty";
  if (isRecord(answer)) {
    return Object.keys(answer).length > 0 ? "complete" : "empty";
  }
  return "empty";
}

export type ReadableAnswer =
  | { kind: "empty" }
  | { kind: "text"; text: string }
  | { kind: "list"; items: string[]; separator: string }
  | {
      kind: "pairs";
      pairs: Array<{ leftId: string; leftText: string; rightId: string; rightText: string }>;
    };

/**
 * Chuyển đổi câu trả lời (hoặc `correct_answer_json`) từ dạng ID thô (`i1`, `l1`, `r3`)
 * sang nội dung chữ thật để hiển thị rõ ràng trong màn hình Review.
 */
export function formatQuestionAnswerReadable(
  question: { type: string; options_json: unknown },
  rawAnswer: unknown
): ReadableAnswer {
  if (rawAnswer === null || rawAnswer === undefined) return { kind: "empty" };

  if (question.type === "single_choice") {
    const optId =
      typeof rawAnswer === "string"
        ? rawAnswer
        : isRecord(rawAnswer) && typeof rawAnswer.option_id === "string"
          ? rawAnswer.option_id
          : null;
    if (!optId) return { kind: "empty" };
    if (Array.isArray(question.options_json)) {
      const idx = question.options_json.findIndex(
        (o) => isRecord(o) && o.id === optId
      );
      if (idx >= 0) {
        const opt = question.options_json[idx] as { id: string; text: string };
        return {
          kind: "text",
          text: `${String.fromCharCode(65 + idx)}. ${opt.text}`,
        };
      }
    }
    return { kind: "text", text: optId.toUpperCase() };
  }

  if (question.type === "multi_choice") {
    const ids = Array.isArray(rawAnswer)
      ? rawAnswer.filter((v): v is string => typeof v === "string")
      : isRecord(rawAnswer) && Array.isArray(rawAnswer.option_ids)
        ? rawAnswer.option_ids.filter((v): v is string => typeof v === "string")
        : [];
    if (ids.length === 0) return { kind: "empty" };
    if (Array.isArray(question.options_json)) {
      const labels: string[] = [];
      for (const id of ids) {
        const idx = question.options_json.findIndex(
          (o) => isRecord(o) && o.id === id
        );
        if (idx >= 0) {
          const opt = question.options_json[idx] as { id: string; text: string };
          labels.push(`${String.fromCharCode(65 + idx)}. ${opt.text}`);
        } else {
          labels.push(id.toUpperCase());
        }
      }
      return { kind: "list", items: labels, separator: " • " };
    }
    return { kind: "list", items: ids.map((s) => s.toUpperCase()), separator: ", " };
  }

  if (question.type === "true_false") {
    const val =
      typeof rawAnswer === "boolean"
        ? rawAnswer
        : isRecord(rawAnswer) && typeof rawAnswer.value === "boolean"
          ? rawAnswer.value
          : null;
    if (val === null) return { kind: "empty" };
    return { kind: "text", text: val ? "Đúng (○)" : "Sai (×)" };
  }

  if (question.type === "fill_blank") {
    if (typeof rawAnswer === "string") {
      return rawAnswer.trim() ? { kind: "text", text: rawAnswer } : { kind: "empty" };
    }
    if (isRecord(rawAnswer) && Array.isArray(rawAnswer.accepted_answers)) {
      const arr = rawAnswer.accepted_answers.filter(
        (v): v is string => typeof v === "string"
      );
      return arr.length > 0
        ? { kind: "list", items: arr, separator: " / " }
        : { kind: "empty" };
    }
    return { kind: "empty" };
  }

  if (question.type === "ordering") {
    const ids = Array.isArray(rawAnswer)
      ? rawAnswer.filter((v): v is string => typeof v === "string")
      : isRecord(rawAnswer) && Array.isArray(rawAnswer.ordered_ids)
        ? rawAnswer.ordered_ids.filter((v): v is string => typeof v === "string")
        : [];
    if (ids.length === 0) return { kind: "empty" };
    const itemMap = new Map<string, string>();
    if (isRecord(question.options_json) && Array.isArray(question.options_json.items)) {
      for (const item of question.options_json.items) {
        if (isRecord(item) && typeof item.id === "string" && typeof item.text === "string") {
          itemMap.set(item.id, item.text);
        }
      }
    }
    return {
      kind: "list",
      items: ids.map((id) => itemMap.get(id) ?? id),
      separator: " → ",
    };
  }

  if (question.type === "matching") {
    const pairObj =
      isRecord(rawAnswer) && isRecord(rawAnswer.pairs)
        ? rawAnswer.pairs
        : isRecord(rawAnswer)
          ? rawAnswer
          : null;
    if (!pairObj) return { kind: "empty" };
    const entries = Object.entries(pairObj).filter(
      (e): e is [string, string] => typeof e[1] === "string"
    );
    if (entries.length === 0) return { kind: "empty" };

    const leftMap = new Map<string, string>();
    const rightMap = new Map<string, string>();
    const leftOrder = new Map<string, number>();

    if (isRecord(question.options_json)) {
      if (Array.isArray(question.options_json.left_items)) {
        question.options_json.left_items.forEach((item, idx) => {
          if (isRecord(item) && typeof item.id === "string" && typeof item.text === "string") {
            leftMap.set(item.id, item.text);
            leftOrder.set(item.id, idx);
          }
        });
      }
      if (Array.isArray(question.options_json.right_items)) {
        for (const item of question.options_json.right_items) {
          if (isRecord(item) && typeof item.id === "string" && typeof item.text === "string") {
            rightMap.set(item.id, item.text);
          }
        }
      }
    }

    const pairs = entries
      .map(([leftId, rightId]) => ({
        leftId,
        leftText: leftMap.get(leftId) ?? leftId,
        rightId,
        rightText: rightMap.get(rightId) ?? rightId,
      }))
      .sort(
        (a, b) => (leftOrder.get(a.leftId) ?? 999) - (leftOrder.get(b.leftId) ?? 999)
      );

    return { kind: "pairs", pairs };
  }

  return { kind: "text", text: String(rawAnswer) };
}

/**
 * Deterministic seeded shuffle (Mulberry32) so shuffled questions/options
 * stay stable across page reloads for the same student + attempt.
 */
export function seededShuffle<T>(items: T[], seedText: string): T[] {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedText.length; i += 1) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const rng = () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
