export type FuriganaToken =
  | { type: "text"; value: string }
  | { type: "ruby"; base: string; reading: string };

const FURIGANA_REGEX = /\[([^\[\]]+)\]\(([^()]+)\)/g;

/**
 * Parse chuỗi văn bản chứa cú pháp [漢字](かんじ) sang mảng AST token an toàn.
 * Tuyệt đối không tạo HTML string và không dùng dangerouslySetInnerHTML.
 */
export function parseFurigana(input: string): FuriganaToken[] {
  if (!input) return [];

  const tokens: FuriganaToken[] = [];
  let lastIndex = 0;

  FURIGANA_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null = FURIGANA_REGEX.exec(input);

  while (match !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        type: "text",
        value: input.slice(lastIndex, match.index),
      });
    }

    const base = match[1].trim();
    const reading = match[2].trim();
    const isLinkTarget =
      /^(https?:\/\/|mailto:|\/|#)/i.test(reading);

    if (base.length > 0 && reading.length > 0 && !isLinkTarget) {
      tokens.push({ type: "ruby", base, reading });
    } else {
      tokens.push({ type: "text", value: match[0] });
    }

    lastIndex = match.index + match[0].length;
    match = FURIGANA_REGEX.exec(input);
  }

  if (lastIndex < input.length) {
    tokens.push({ type: "text", value: input.slice(lastIndex) });
  }

  return tokens;
}

/**
 * Trả về văn bản gốc đã lược bỏ phần phiên âm Furigana.
 */
export function stripFurigana(input: string): string {
  return parseFurigana(input)
    .map((token) => (token.type === "ruby" ? token.base : token.value))
    .join("");
}
