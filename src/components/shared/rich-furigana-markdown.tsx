"use client";

import { Fragment } from "react";
import { FuriganaText } from "@/components/shared/furigana-text";
import { cn } from "@/lib/utils";

/**
 * Render inline markdown an toàn: **đậm**, *nghiêng*, `code`, và Furigana [漢字](かんじ).
 * Không dùng dangerouslySetInnerHTML để chống XSS 100%.
 */
function renderInline(line: string, showFurigana?: boolean) {
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = line.split(pattern);

  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          <FuriganaText
            text={part.slice(2, -2)}
            showFurigana={showFurigana}
          />
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic">
          <FuriganaText
            text={part.slice(1, -1)}
            showFurigana={showFurigana}
          />
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.9em] text-slate-800"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return (
      <Fragment key={idx}>
        <FuriganaText text={part} showFurigana={showFurigana} />
      </Fragment>
    );
  });
}

interface RichFuriganaMarkdownProps {
  markdown: string;
  showFurigana?: boolean;
  className?: string;
}

export function RichFuriganaMarkdown({
  markdown,
  showFurigana,
  className,
}: RichFuriganaMarkdownProps) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h3
          key={i}
          className="text-base font-semibold text-slate-900 pt-2 leading-[1.9]"
        >
          {renderInline(trimmed.slice(4), showFurigana)}
        </h3>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith("## ")) {
      blocks.push(
        <h2
          key={i}
          className="text-lg font-bold text-slate-900 pt-3 leading-[1.9]"
        >
          {renderInline(trimmed.slice(3), showFurigana)}
        </h2>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith("# ")) {
      blocks.push(
        <h1
          key={i}
          className="text-xl font-bold text-slate-900 pt-3 leading-[1.9]"
        >
          {renderInline(trimmed.slice(2), showFurigana)}
        </h1>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`q-${i}`}
          className="border-l-4 border-emerald-400 bg-emerald-50/60 px-4 py-2.5 rounded-r-lg text-slate-700 leading-[2.1] space-y-1"
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx}>{renderInline(ql, showFurigana)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul
          key={`ul-${i}`}
          className="list-disc pl-6 space-y-1.5 text-slate-700 leading-[2.1]"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, showFurigana)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ol
          key={`ol-${i}`}
          className="list-decimal pl-6 space-y-1.5 text-slate-700 leading-[2.1]"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, showFurigana)}</li>
          ))}
        </ol>
      );
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,3}\s+|>\s+|[-*]\s+|\d+\.\s+)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p
        key={`p-${i}`}
        className="text-base text-slate-800 leading-[2.1] whitespace-pre-wrap"
      >
        {paraLines.map((pl, idx) => (
          <Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInline(pl, showFurigana)}
          </Fragment>
        ))}
      </p>
    );
  }

  return <div className={cn("space-y-3", className)}>{blocks}</div>;
}
