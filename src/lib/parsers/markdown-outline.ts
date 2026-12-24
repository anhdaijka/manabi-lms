import { stripFurigana } from "@/lib/parsers/furigana";

export interface MarkdownHeadingItem {
  id: string;
  level: 1 | 2 | 3 | 4;
  text: string;
}

export interface MarkdownSection {
  id: string;
  title: string | null;
  level: 1 | 2 | 3 | null;
  markdown: string;
}

function cleanHeadingText(raw: string): string {
  const withoutFurigana = stripFurigana(raw);
  return withoutFurigana
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|mailto:)[^)]+\)/gi, "$1")
    .trim();
}

/**
 * Trích xuất danh sách tiêu đề (H1-H3) từ Markdown để tạo Mục lục tự động,
 * bỏ qua các dòng nằm bên trong khối mã ``` ... ```.
 */
export function extractMarkdownHeadings(
  markdown: string,
  idPrefix = ""
): MarkdownHeadingItem[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const headings: MarkdownHeadingItem[] = [];
  let inCodeFence = false;
  let headingIdx = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;

    const match = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (match) {
      const level = match[1].length as 1 | 2 | 3 | 4;
      const text = cleanHeadingText(match[2]);
      if (text.length > 0) {
        headings.push({
          id: `${idPrefix}h-${headingIdx}`,
          level,
          text,
        });
      }
      headingIdx += 1;
    }
  }

  return headings;
}

/**
 * Tự động chia một khối Markdown dài thành các phân mục nhỏ theo tiêu đề chính (## hoặc ###)
 * để hỗ trợ thu gọn từng phần và chế độ học Từng bước (Guided Steps) chống ngợp chữ.
 */
export function splitMarkdownIntoSections(
  markdown: string,
  idPrefix = "sec-"
): MarkdownSection[] {
  const normalized = markdown.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const lines = normalized.split("\n");
  let inCodeFence = false;
  let hasH2 = false;
  let hasH3 = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;
    if (/^##\s+/.test(trimmed)) hasH2 = true;
    else if (/^###\s+/.test(trimmed)) hasH3 = true;
  }

  const splitLevel = hasH2 ? 2 : hasH3 ? 3 : null;
  if (!splitLevel) {
    return [
      {
        id: `${idPrefix}0`,
        title: null,
        level: null,
        markdown: normalized,
      },
    ];
  }

  const headingRegex = splitLevel === 2 ? /^##\s+(.+)$/ : /^###\s+(.+)$/;
  const sections: MarkdownSection[] = [];
  let currentTitle: string | null = null;
  let currentLevel: 1 | 2 | 3 | null = null;
  let buffer: string[] = [];
  let secIdx = 0;

  inCodeFence = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence;
      buffer.push(line);
      continue;
    }

    if (!inCodeFence) {
      const match = trimmed.match(headingRegex);
      if (match) {
        const body = buffer.join("\n").trim();
        if (body.length > 0 || currentTitle !== null) {
          sections.push({
            id: `${idPrefix}${secIdx}`,
            title: currentTitle,
            level: currentLevel,
            markdown: body,
          });
          secIdx += 1;
        }
        currentTitle = cleanHeadingText(match[1]);
        currentLevel = splitLevel;
        buffer = [];
        continue;
      }
    }

    buffer.push(line);
  }

  const tailBody = buffer.join("\n").trim();
  if (tailBody.length > 0 || currentTitle !== null) {
    sections.push({
      id: `${idPrefix}${secIdx}`,
      title: currentTitle,
      level: currentLevel,
      markdown: tailBody,
    });
  }

  return sections;
}
