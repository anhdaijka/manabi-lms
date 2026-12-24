"use client";

import { Fragment } from "react";
import { parseFurigana } from "@/lib/parsers/furigana";
import { useFurigana } from "@/components/shared/furigana-provider";
import { cn } from "@/lib/utils";

interface FuriganaTextProps {
  text: string;
  /** Ghi đè trạng thái từ FuriganaProvider nếu cần (VD: preview riêng lẻ) */
  showFurigana?: boolean;
  className?: string;
  rtClassName?: string;
}

export function FuriganaText({
  text,
  showFurigana: override,
  className,
  rtClassName,
}: FuriganaTextProps) {
  const ctx = useFurigana();
  const visible = override ?? ctx.showFurigana;
  const tokens = parseFurigana(text);

  return (
    <span className={cn(className)}>
      {tokens.map((token, idx) => {
        if (token.type === "text") {
          return <Fragment key={idx}>{token.value}</Fragment>;
        }
        if (!visible) {
          return <span key={idx}>{token.base}</span>;
        }
        return (
          <ruby key={idx} className="mx-[1.5px]">
            {token.base}
            <rt
              className={cn(
                "text-[0.62em] font-normal leading-none select-none text-slate-500",
                rtClassName
              )}
            >
              {token.reading}
            </rt>
          </ruby>
        );
      })}
    </span>
  );
}
