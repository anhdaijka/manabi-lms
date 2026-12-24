"use client";

import { Fragment } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  Info,
  Lightbulb,
  Volume2,
} from "lucide-react";
import { speakText } from "@/lib/audio/tts";
import { useFurigana } from "@/components/shared/furigana-provider";
import { FuriganaText } from "@/components/shared/furigana-text";
import { cn } from "@/lib/utils";

export type ReadingPaperTheme = "light" | "sepia" | "dark";
export type ReadingFontSize = "sm" | "base" | "lg" | "xl";
export type ReadingLineHeight = "compact" | "relaxed" | "loose";

type ColumnAlign = "left" | "center" | "right";
type CalloutKind = "tip" | "note" | "warning" | "example";

interface ThemeTokens {
  heading: string;
  body: string;
  muted: string;
  strong: string;
  hr: string;
  inlineCodeLang: string;
  inlineCodeAscii: string;
  codeBlock: string;
  quote: string;
  tableWrap: string;
  tableHead: string;
  tableHeadCell: string;
  tableRow: string;
  tableCell: string;
  link: string;
  callouts: Record<CalloutKind, { box: string; title: string; icon: string }>;
}

const THEME_STYLES: Record<ReadingPaperTheme, ThemeTokens> = {
  light: {
    heading: "text-foreground",
    body: "text-foreground",
    muted: "text-muted-foreground",
    strong: "font-semibold text-foreground",
    hr: "border-border",
    inlineCodeLang:
      "inline-block rounded-md border border-emerald-500/30/80 bg-emerald-500/10 px-1.5 py-0.5 font-sans font-medium text-foreground leading-[1.9]",
    inlineCodeAscii:
      "rounded-md border border-border bg-muted/80 px-1.5 py-0.5 font-mono text-[0.88em] text-foreground",
    codeBlock:
      "rounded-xl border border-border bg-slate-950 text-slate-100 p-4 overflow-x-auto font-mono text-xs sm:text-sm leading-relaxed",
    quote:
      "rounded-xl border border-border bg-muted/60 px-4 py-3 text-foreground/90",
    tableWrap: "overflow-x-auto rounded-xl border border-border bg-card",
    tableHead: "bg-muted/60 border-b border-border",
    tableHeadCell: "px-3.5 py-2.5 font-semibold text-foreground whitespace-nowrap",
    tableRow: "border-b border-border/70 last:border-b-0 hover:bg-muted/70/60 transition-colors",
    tableCell: "px-3.5 py-3 text-foreground align-top",
    link: "font-medium text-emerald-700 dark:text-emerald-300 underline decoration-emerald-300 underline-offset-4 hover:text-emerald-800",
    callouts: {
      tip: {
        box: "rounded-xl border border-emerald-500/30/90 bg-emerald-500/10 px-4 py-3.5 text-foreground",
        title: "text-emerald-800 dark:text-emerald-300",
        icon: "text-emerald-600",
      },
      note: {
        box: "rounded-xl border border-sky-500/30/90 bg-sky-500/10 px-4 py-3.5 text-foreground",
        title: "text-sky-800 dark:text-sky-300",
        icon: "text-sky-600",
      },
      warning: {
        box: "rounded-xl border border-amber-500/30/90 bg-amber-500/10 px-4 py-3.5 text-foreground",
        title: "text-amber-900 dark:text-amber-300",
        icon: "text-amber-600",
      },
      example: {
        box: "rounded-xl border border-indigo-500/30/90 bg-indigo-500/10 px-4 py-3.5 text-foreground",
        title: "text-indigo-900 dark:text-indigo-300",
        icon: "text-indigo-600",
      },
    },
  },
  sepia: {
    heading: "text-[#241B12]",
    body: "text-[#35291D]",
    muted: "text-[#7A6855]",
    strong: "font-semibold text-[#1C140C]",
    hr: "border-[#E3D6C1]",
    inlineCodeLang:
      "inline-block rounded-md border border-[#DFC9A6] bg-[#F2E7D3] px-1.5 py-0.5 font-sans font-medium text-[#241B12] leading-[1.9]",
    inlineCodeAscii:
      "rounded-md border border-[#E3D6C1] bg-[#EFE5D4] px-1.5 py-0.5 font-mono text-[0.88em] text-[#35291D]",
    codeBlock:
      "rounded-xl border border-[#D8C7AD] bg-[#261F18] text-[#F5ECDF] p-4 overflow-x-auto font-mono text-xs sm:text-sm leading-relaxed",
    quote:
      "rounded-xl border border-[#E3D6C1] bg-[#F3EAD9] px-4 py-3 text-[#463626]",
    tableWrap: "overflow-x-auto rounded-xl border border-[#E3D6C1] bg-[#FCF8F0]",
    tableHead: "bg-[#F3EAD9] border-b border-[#E3D6C1]",
    tableHeadCell: "px-3.5 py-2.5 font-semibold text-[#241B12] whitespace-nowrap",
    tableRow: "border-b border-[#EAE0CE] last:border-b-0 hover:bg-[#F6EFE2] transition-colors",
    tableCell: "px-3.5 py-3 text-[#35291D] align-top",
    link: "font-medium text-emerald-800 dark:text-emerald-300 underline decoration-emerald-400 underline-offset-4 hover:text-emerald-900",
    callouts: {
      tip: {
        box: "rounded-xl border border-[#C6DEC9] bg-[#EDF5EE] px-4 py-3.5 text-[#27392A]",
        title: "text-emerald-900 dark:text-emerald-300",
        icon: "text-emerald-700 dark:text-emerald-300",
      },
      note: {
        box: "rounded-xl border border-[#C5D8E6] bg-[#EEF4F8] px-4 py-3.5 text-[#243440]",
        title: "text-sky-900 dark:text-sky-300",
        icon: "text-sky-700 dark:text-sky-300",
      },
      warning: {
        box: "rounded-xl border border-[#E3CCA3] bg-[#F9F0DD] px-4 py-3.5 text-[#433015]",
        title: "text-amber-900 dark:text-amber-300",
        icon: "text-amber-700 dark:text-amber-300",
      },
      example: {
        box: "rounded-xl border border-[#D1D2E8] bg-[#F0F0F9] px-4 py-3.5 text-[#2A2B45]",
        title: "text-indigo-900 dark:text-indigo-300",
        icon: "text-indigo-700 dark:text-indigo-300",
      },
    },
  },
  dark: {
    heading: "text-slate-100",
    body: "text-slate-200",
    muted: "text-muted-foreground/80",
    strong: "font-semibold text-white",
    hr: "border-slate-800",
    inlineCodeLang:
      "inline-block rounded-md border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.5 font-sans font-medium text-emerald-100 leading-[1.9]",
    inlineCodeAscii:
      "rounded-md border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-[0.88em] text-slate-200",
    codeBlock:
      "rounded-xl border border-slate-800 bg-slate-950 text-slate-100 p-4 overflow-x-auto font-mono text-xs sm:text-sm leading-relaxed",
    quote:
      "rounded-xl border border-slate-800 bg-slate-800/60 px-4 py-3 text-slate-300",
    tableWrap: "overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/70",
    tableHead: "bg-slate-800/80 border-b border-slate-700",
    tableHeadCell: "px-3.5 py-2.5 font-semibold text-slate-100 whitespace-nowrap",
    tableRow: "border-b border-slate-800 last:border-b-0 hover:bg-slate-800/40 transition-colors",
    tableCell: "px-3.5 py-3 text-slate-200 align-top",
    link: "font-medium text-emerald-400 underline decoration-emerald-500/50 underline-offset-4 hover:text-emerald-300",
    callouts: {
      tip: {
        box: "rounded-xl border border-emerald-500/30 bg-emerald-950/50 px-4 py-3.5 text-slate-200",
        title: "text-emerald-300",
        icon: "text-emerald-400",
      },
      note: {
        box: "rounded-xl border border-sky-500/30 bg-sky-950/50 px-4 py-3.5 text-slate-200",
        title: "text-sky-300",
        icon: "text-sky-400",
      },
      warning: {
        box: "rounded-xl border border-amber-500/30 bg-amber-950/50 px-4 py-3.5 text-slate-200",
        title: "text-amber-300",
        icon: "text-amber-400",
      },
      example: {
        box: "rounded-xl border border-indigo-500/30 bg-indigo-950/50 px-4 py-3.5 text-slate-200",
        title: "text-indigo-300",
        icon: "text-indigo-400",
      },
    },
  },
};

const FONT_SIZE_CLASSES: Record<ReadingFontSize, string> = {
  sm: "text-[14px]",
  base: "text-[15.5px]",
  lg: "text-[17px]",
  xl: "text-[19px]",
};

const LINE_HEIGHT_CLASSES: Record<ReadingLineHeight, string> = {
  compact: "leading-[1.9]",
  relaxed: "leading-[2.15]",
  loose: "leading-[2.4]",
};

const CALLOUT_META: Record<
  CalloutKind,
  { label: string; icon: typeof Lightbulb }
> = {
  tip: { label: "Mẹo nhớ", icon: Lightbulb },
  note: { label: "Lưu ý", icon: Info },
  warning: { label: "Hay nhầm", icon: AlertTriangle },
  example: { label: "Ví dụ", icon: BookOpen },
};

const TABLE_SEPARATOR_REGEX =
  /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

function isSafeLinkUrl(url: string): boolean {
  const trimmed = url.trim();
  return /^(https?:\/\/|mailto:)/i.test(trimmed);
}

function hasNonAsciiOrRuby(text: string): boolean {
  return /[^\x00-\x7F]/.test(text) || /\[[^\[\]]+\]\([^()]+\)/.test(text);
}

function splitTableCells(line: string): string[] {
  let working = line.trim();
  if (working.startsWith("|")) working = working.slice(1);
  if (working.endsWith("|") && !working.endsWith("\\|")) {
    working = working.slice(0, -1);
  }

  const cells: string[] = [];
  let current = "";
  for (let i = 0; i < working.length; i += 1) {
    if (working[i] === "\\" && working[i + 1] === "|") {
      current += "|";
      i += 1;
      continue;
    }
    if (working[i] === "|") {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += working[i];
  }
  cells.push(current.trim());
  return cells;
}

function parseTableAlignments(separatorLine: string): ColumnAlign[] {
  return splitTableCells(separatorLine).map((cell) => {
    const trimmed = cell.trim();
    const startsColon = trimmed.startsWith(":");
    const endsColon = trimmed.endsWith(":");
    if (startsColon && endsColon) return "center";
    if (endsColon) return "right";
    return "left";
  });
}

function isTableStart(lines: string[], index: number): boolean {
  if (index + 1 >= lines.length) return false;
  const header = lines[index].trim();
  const separator = lines[index + 1].trim();
  if (!header.includes("|")) return false;
  if (!TABLE_SEPARATOR_REGEX.test(separator)) return false;
  const headerCells = splitTableCells(header);
  const sepCells = splitTableCells(separator);
  return headerCells.length >= 2 && sepCells.length >= 2;
}

function isBlockBoundary(lines: string[], index: number): boolean {
  const trimmed = lines[index].trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("```")) return true;
  if (/^#{1,4}\s+/.test(trimmed)) return true;
  if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) return true;
  if (trimmed.startsWith(">")) return true;
  if (/^[-*+]\s+/.test(trimmed)) return true;
  if (/^\d+\.\s+/.test(trimmed)) return true;
  if (isTableStart(lines, index)) return true;
  return false;
}

/**
 * Render inline markdown an toàn (zero dangerouslySetInnerHTML):
 * - Liên kết chuẩn [nhãn](https://...) tách bạch hoàn toàn khỏi Furigana [漢字](かんじ)
 * - `cụm ví dụ` vẫn phân tích đầy đủ Furigana bên trong!
 * - **đậm**, *nghiêng*, ~~gạch ngang~~ đều hỗ trợ Furigana lồng bên trong.
 */
function renderInline(
  line: string,
  theme: ThemeTokens,
  showFurigana?: boolean,
  ttsConfig?: { enabled: boolean; lang: "ja-JP" | "en-US" | "en-GB" | "zh-CN" | "ko-KR" | "vi-VN"; rate: number },
  depth = 0
): React.ReactNode {
  if (!line) return null;
  if (depth > 4) {
    return (
      <FuriganaText
        text={line}
        showFurigana={showFurigana}
        interactiveTts={Boolean(ttsConfig?.enabled)}
      />
    );
  }

  const tokenRegex =
    /(`[^`]+`|\*\*[^*]+?\*\*|~~[^~]+?~~|\*(?!\s)[^*]+?(?<!\s)\*|\[([^\[\]]+)\]\(((?:https?:\/\/|mailto:)[^)\s]+)\))/gi;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null = tokenRegex.exec(line);
  let keyIdx = 0;

  while (match !== null) {
    if (match.index > lastIndex) {
      const plain = line.slice(lastIndex, match.index);
      nodes.push(
        <Fragment key={`t-${keyIdx++}`}>
          <FuriganaText
            text={plain}
            showFurigana={showFurigana}
            interactiveTts={Boolean(ttsConfig?.enabled)}
          />
        </Fragment>
      );
    }

    const full = match[0];

    if (full.startsWith("`") && full.endsWith("`") && full.length > 2) {
      const inner = full.slice(1, -1);
      const isLangPhrase = hasNonAsciiOrRuby(inner);
      if (isLangPhrase && ttsConfig?.enabled) {
        nodes.push(
          <button
            key={`c-${keyIdx++}`}
            type="button"
            onClick={() => speakText(inner, ttsConfig.lang, ttsConfig.rate)}
            title="Bấm để nghe phát âm"
            className={cn(
              theme.inlineCodeLang,
              "group/tts inline-flex items-baseline gap-1 cursor-pointer hover:ring-1 hover:ring-primary/40 transition-all text-left"
            )}
          >
            <FuriganaText text={inner} showFurigana={showFurigana} />
            <Volume2 className="inline h-3 w-3 shrink-0 self-center opacity-45 group-hover/tts:opacity-100 text-primary" />
          </button>
        );
      } else {
        nodes.push(
          <code
            key={`c-${keyIdx++}`}
            className={isLangPhrase ? theme.inlineCodeLang : theme.inlineCodeAscii}
          >
            <FuriganaText text={inner} showFurigana={showFurigana} />
          </code>
        );
      }
    } else if (
      full.startsWith("**") &&
      full.endsWith("**") &&
      full.length > 4
    ) {
      nodes.push(
        <strong key={`b-${keyIdx++}`} className={theme.strong}>
          {renderInline(full.slice(2, -2), theme, showFurigana, ttsConfig, depth + 1)}
        </strong>
      );
    } else if (
      full.startsWith("~~") &&
      full.endsWith("~~") &&
      full.length > 4
    ) {
      nodes.push(
        <del key={`d-${keyIdx++}`} className="line-through opacity-75">
          {renderInline(full.slice(2, -2), theme, showFurigana, ttsConfig, depth + 1)}
        </del>
      );
    } else if (full.startsWith("*") && full.endsWith("*") && full.length > 2) {
      nodes.push(
        <em key={`i-${keyIdx++}`} className="italic">
          {renderInline(full.slice(1, -1), theme, showFurigana, ttsConfig, depth + 1)}
        </em>
      );
    } else if (match[2] && match[3] && isSafeLinkUrl(match[3])) {
      const label = match[2];
      const href = match[3].trim();
      const isExternal = /^https?:\/\//i.test(href);
      nodes.push(
        <a
          key={`a-${keyIdx++}`}
          href={href}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
          className={theme.link}
        >
          <FuriganaText text={label} showFurigana={showFurigana} />
        </a>
      );
    } else {
      nodes.push(
        <Fragment key={`f-${keyIdx++}`}>
          <FuriganaText
            text={full}
            showFurigana={showFurigana}
            interactiveTts={Boolean(ttsConfig?.enabled)}
          />
        </Fragment>
      );
    }

    lastIndex = match.index + full.length;
    match = tokenRegex.exec(line);
  }

  if (lastIndex < line.length) {
    nodes.push(
      <Fragment key={`tail-${keyIdx++}`}>
        <FuriganaText
          text={line.slice(lastIndex)}
          showFurigana={showFurigana}
          interactiveTts={Boolean(ttsConfig?.enabled)}
        />
      </Fragment>
    );
  }

  return nodes;
}

interface RichFuriganaMarkdownProps {
  markdown: string;
  showFurigana?: boolean;
  paperTheme?: ReadingPaperTheme;
  fontSize?: ReadingFontSize;
  lineHeight?: ReadingLineHeight;
  headingIdPrefix?: string;
  className?: string;
}

export function RichFuriganaMarkdown({
  markdown,
  showFurigana,
  paperTheme = "light",
  fontSize = "base",
  lineHeight = "relaxed",
  headingIdPrefix = "",
  className,
}: RichFuriganaMarkdownProps) {
  const furiCtx = useFurigana();
  const ttsConfig = {
    enabled: furiCtx.enableTts,
    lang: furiCtx.ttsLang,
    rate: furiCtx.ttsRate,
  };
  const theme = THEME_STYLES[paperTheme];
  const sizeClass = FONT_SIZE_CLASSES[fontSize];
  const leadingClass = LINE_HEIGHT_CLASSES[lineHeight];

  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];

  let i = 0;
  let headingCounter = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // 1. Fenced code block (``` ... ```) — giữ nguyên literal code, không phân tích Furigana
    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && lines[i].trim().startsWith("```")) {
        i += 1;
      }
      blocks.push(
        <pre key={`code-${i}`} className={theme.codeBlock}>
          <code>{codeLines.join("\n")}</code>
        </pre>
      );
      continue;
    }

    // 2. Horizontal Rule (---, ***, ___)
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className={cn("my-5 border-t", theme.hr)} />);
      i += 1;
      continue;
    }

    // 3. Headings H1–H4
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = headingMatch[2];
      const hid = `${headingIdPrefix}h-${headingCounter}`;
      headingCounter += 1;

      if (level === 1) {
        blocks.push(
          <h1
            key={`h1-${i}`}
            id={hid}
            className={cn(
              "scroll-mt-28 text-xl sm:text-2xl font-bold tracking-tight pt-3 pb-1 leading-[1.8]",
              theme.heading
            )}
          >
            {renderInline(content, theme, showFurigana, ttsConfig)}
          </h1>
        );
      } else if (level === 2) {
        blocks.push(
          <h2
            key={`h2-${i}`}
            id={hid}
            className={cn(
              "scroll-mt-28 text-lg sm:text-xl font-bold tracking-tight pt-4 pb-1 leading-[1.85] border-b",
              theme.heading,
              theme.hr
            )}
          >
            {renderInline(content, theme, showFurigana, ttsConfig)}
          </h2>
        );
      } else if (level === 3) {
        blocks.push(
          <h3
            key={`h3-${i}`}
            id={hid}
            className={cn(
              "scroll-mt-28 text-base sm:text-[17px] font-semibold pt-3 leading-[1.9]",
              theme.heading
            )}
          >
            {renderInline(content, theme, showFurigana, ttsConfig)}
          </h3>
        );
      } else {
        blocks.push(
          <h4
            key={`h4-${i}`}
            id={hid}
            className={cn(
              "scroll-mt-28 text-sm sm:text-base font-semibold pt-2 leading-[1.9]",
              theme.heading
            )}
          >
            {renderInline(content, theme, showFurigana, ttsConfig)}
          </h4>
        );
      }
      i += 1;
      continue;
    }

    // 4. GFM Markdown Table
    if (isTableStart(lines, i)) {
      const headers = splitTableCells(lines[i]);
      const alignments = parseTableAlignments(lines[i + 1]);
      i += 2;

      const rows: string[][] = [];
      while (i < lines.length) {
        const rowTrimmed = lines[i].trim();
        if (!rowTrimmed || !rowTrimmed.includes("|")) break;
        if (TABLE_SEPARATOR_REGEX.test(rowTrimmed)) {
          i += 1;
          continue;
        }
        rows.push(splitTableCells(lines[i]));
        i += 1;
      }

      const alignClass = (colIdx: number) => {
        const align = alignments[colIdx] ?? "left";
        if (align === "center") return "text-center";
        if (align === "right") return "text-right";
        return "text-left";
      };

      blocks.push(
        <div key={`tbl-${i}`} className={cn("my-4", theme.tableWrap)}>
          <table className={cn("w-full border-collapse", sizeClass)}>
            <thead className={theme.tableHead}>
              <tr>
                {headers.map((cell, cIdx) => (
                  <th
                    key={cIdx}
                    className={cn(
                      theme.tableHeadCell,
                      alignClass(cIdx),
                      "leading-[1.9]"
                    )}
                  >
                    {renderInline(cell, theme, showFurigana, ttsConfig)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className={theme.tableRow}>
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className={cn(
                        theme.tableCell,
                        alignClass(cIdx),
                        leadingClass
                      )}
                    >
                      {renderInline(row[cIdx] ?? "", theme, showFurigana, ttsConfig)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // 5. Blockquote & Pedagogical Callouts (> [!TIP], > [!NOTE], > [!WARNING], > [!EXAMPLE])
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }

      const firstLine = quoteLines[0]?.trim() ?? "";
      const calloutMatch = firstLine.match(/^\[!(TIP|NOTE|WARNING|EXAMPLE)\]\s*(.*)$/i);

      if (calloutMatch) {
        const kind = calloutMatch[1].toLowerCase() as CalloutKind;
        const customTitle = calloutMatch[2]?.trim();
        const meta = CALLOUT_META[kind];
        const calloutStyle = theme.callouts[kind];
        const Icon = meta.icon;
        const bodyLines = quoteLines.slice(1).filter((l) => l.trim().length > 0);

        blocks.push(
          <aside key={`co-${i}`} className={cn("my-3 space-y-1.5", calloutStyle.box)}>
            <div className={cn("flex items-center gap-2 text-sm font-semibold", calloutStyle.title)}>
              <Icon className={cn("h-4 w-4 shrink-0", calloutStyle.icon)} />
              <span>{customTitle || meta.label}</span>
            </div>
            {bodyLines.length > 0 && (
              <div className={cn("space-y-1.5", sizeClass, leadingClass)}>
                {bodyLines.map((ql, idx) => (
                  <p key={idx}>{renderInline(ql, theme, showFurigana, ttsConfig)}</p>
                ))}
              </div>
            )}
          </aside>
        );
      } else {
        const cleanLines = quoteLines.filter((l) => l.trim().length > 0);
        blocks.push(
          <blockquote
            key={`q-${i}`}
            className={cn("my-3 space-y-1.5", theme.quote, sizeClass, leadingClass)}
          >
            {cleanLines.map((ql, idx) => (
              <p key={idx}>{renderInline(ql, theme, showFurigana, ttsConfig)}</p>
            ))}
          </blockquote>
        );
      }
      continue;
    }

    // 6. Unordered / Task List (-, *, + with optional nesting)
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: { text: string; indent: number; checked: boolean | null }[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        const indentMatch = lines[i].match(/^(\s*)/);
        const indent = Math.min(2, Math.floor((indentMatch?.[1]?.length ?? 0) / 2));
        const rawItem = lines[i].trim().replace(/^[-*+]\s+/, "");
        const taskMatch = rawItem.match(/^\[( |x|X)\]\s+(.*)$/);
        if (taskMatch) {
          items.push({
            text: taskMatch[2],
            indent,
            checked: taskMatch[1].toLowerCase() === "x",
          });
        } else {
          items.push({ text: rawItem, indent, checked: null });
        }
        i += 1;
      }

      const hasTasks = items.some((item) => item.checked !== null);
      blocks.push(
        <ul
          key={`ul-${i}`}
          className={cn(
            hasTasks ? "space-y-2 pl-1" : "list-disc pl-6 space-y-2",
            theme.body,
            sizeClass,
            leadingClass
          )}
        >
          {items.map((item, idx) => (
            <li
              key={idx}
              className={cn(
                item.indent === 1 && "ml-5",
                item.indent >= 2 && "ml-10",
                item.checked !== null && "flex items-start gap-2.5 list-none"
              )}
            >
              {item.checked !== null && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-2 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                    item.checked
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-border bg-transparent"
                  )}
                >
                  {item.checked && <Check className="h-3 w-3" />}
                </span>
              )}
              <span className="min-w-0">
                {renderInline(item.text, theme, showFurigana, ttsConfig)}
              </span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // 7. Ordered List (1. 2. 3.)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: { text: string; indent: number }[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const indentMatch = lines[i].match(/^(\s*)/);
        const indent = Math.min(2, Math.floor((indentMatch?.[1]?.length ?? 0) / 2));
        items.push({
          text: lines[i].trim().replace(/^\d+\.\s+/, ""),
          indent,
        });
        i += 1;
      }
      blocks.push(
        <ol
          key={`ol-${i}`}
          className={cn(
            "list-decimal pl-6 space-y-2",
            theme.body,
            sizeClass,
            leadingClass
          )}
        >
          {items.map((item, idx) => (
            <li
              key={idx}
              className={cn(item.indent === 1 && "ml-5", item.indent >= 2 && "ml-10")}
            >
              {renderInline(item.text, theme, showFurigana, ttsConfig)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // 8. Paragraph
    const paraLines: string[] = [];
    while (i < lines.length && !isBlockBoundary(lines, i)) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p
        key={`p-${i}`}
        className={cn("whitespace-pre-wrap", theme.body, sizeClass, leadingClass)}
      >
        {paraLines.map((pl, idx) => (
          <Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInline(pl, theme, showFurigana, ttsConfig)}
          </Fragment>
        ))}
      </p>
    );
  }

  return <div className={cn("space-y-3.5", className)}>{blocks}</div>;
}
