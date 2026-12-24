"use client";

import { Fragment } from "react";
import { parseFurigana } from "@/lib/parsers/furigana";
import {
  detectPinyinTone,
  getPinyinToneClass,
} from "@/lib/parsers/pinyin-tones";
import { speakText } from "@/lib/audio/tts";
import { useFurigana } from "@/components/shared/furigana-provider";
import { cn } from "@/lib/utils";

interface FuriganaTextProps {
  text: string;
  /** Ghi đè trạng thái từ FuriganaProvider nếu cần (VD: preview riêng lẻ) */
  showFurigana?: boolean;
  className?: string;
  rtClassName?: string;
  /** Cho phép bấm vào từ có phiên âm để nghe phát âm TTS */
  interactiveTts?: boolean;
}

export function FuriganaText({
  text,
  showFurigana: override,
  className,
  rtClassName,
  interactiveTts = false,
}: FuriganaTextProps) {
  const ctx = useFurigana();
  const visible = override ?? ctx.showFurigana;
  const tokens = parseFurigana(text);
  const canSpeak = interactiveTts && ctx.enableTts;
  const isChineseTones = ctx.subjectType === "chinese" && ctx.toneColors;
  const isHoverReveal = visible && ctx.revealMode === "hover";

  return (
    <span className={cn(className)}>
      {tokens.map((token, idx) => {
        if (token.type === "text") {
          return <Fragment key={idx}>{token.value}</Fragment>;
        }

        const handleSpeak = canSpeak
          ? (e: React.MouseEvent) => {
              e.stopPropagation();
              speakText(token.base, ctx.ttsLang, ctx.ttsRate);
            }
          : undefined;

        if (!visible) {
          return canSpeak ? (
            <button
              key={idx}
              type="button"
              onClick={handleSpeak}
              title={`Nghe phát âm "${token.base}"`}
              className="inline cursor-pointer rounded px-0.5 hover:bg-primary/10 transition-colors"
            >
              {token.base}
            </button>
          ) : (
            <span key={idx}>{token.base}</span>
          );
        }

        // For Chinese Pinyin with 4-tone coloring, color each syllable
        const readingContent = isChineseTones
          ? token.reading.split(/(\s+)/).map((part, pIdx) => {
              if (!part.trim()) return <Fragment key={pIdx}>{part}</Fragment>;
              const tone = detectPinyinTone(part);
              return (
                <span key={pIdx} className={getPinyinToneClass(tone)}>
                  {part}
                </span>
              );
            })
          : token.reading;

        const rubyNode = (
          <ruby
            className={cn(
              "mx-[1.5px] group/ruby",
              canSpeak &&
                "cursor-pointer rounded px-0.5 hover:bg-primary/10 transition-colors"
            )}
            onClick={handleSpeak}
            title={
              canSpeak
                ? `Bấm để nghe phát âm "${token.base}"`
                : isHoverReveal
                  ? token.reading
                  : undefined
            }
          >
            {token.base}
            <rt
              className={cn(
                "text-[0.62em] font-normal leading-none select-none transition-opacity",
                isChineseTones ? "font-medium opacity-95" : "text-current opacity-75",
                isHoverReveal &&
                  "opacity-0 group-hover/ruby:opacity-100 group-focus-within/ruby:opacity-100",
                rtClassName
              )}
            >
              {readingContent}
            </rt>
          </ruby>
        );

        return <Fragment key={idx}>{rubyNode}</Fragment>;
      })}
    </span>
  );
}
