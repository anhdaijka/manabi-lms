"use client";

import { Keyboard } from "lucide-react";
import { useStudyAtmosphere } from "@/components/atmosphere/study-atmosphere-provider";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const SHORTCUTS = [
  { keys: ["Alt", "A"], label: "Mở / Đóng Không gian Học tập & Nhạc nền" },
  { keys: ["Alt", "M"], label: "Bật / Tắt nhanh âm thanh nền (Web Audio)" },
  { keys: ["Alt", "P"], label: "Bắt đầu / Tạm dừng đồng hồ Pomodoro" },
  { keys: ["Alt", "D"], label: "Mở / Đóng bảng nháp viết tay (Kanji / Hán tự / Hangul)" },
  { keys: ["Alt", "Z"], label: "Bật / Tắt chế độ tập trung tối đa (Zen) trong bài học" },
  { keys: ["Alt", "F"], label: "Ẩn / Hiện phiên âm (Furigana / Pinyin / IPA)" },
  { keys: ["?"], label: "Mở bảng tra cứu phím tắt này" },
];

export function ShortcutsModal() {
  const { shortcutsOpen, setShortcutsOpen } = useStudyAtmosphere();

  return (
    <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
      <DialogContent className="sm:max-w-md bg-card text-card-foreground border-border">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Keyboard className="h-4 w-4 text-primary" />
            Phím tắt nhanh học tập
          </DialogTitle>
          <DialogDescription className="text-xs">
            Các phím tắt tự động tạm nghỉ khi bạn đang gõ trong ô nhập văn bản hoặc
            trình soạn bài.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 divide-y divide-border rounded-xl border border-border overflow-hidden">
          {SHORTCUTS.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm bg-background/50"
            >
              <span className="text-foreground text-xs sm:text-sm">
                {item.label}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {item.keys.map((k) => (
                  <kbd
                    key={k}
                    className="rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-foreground shadow-[0_1px_0_rgba(0,0,0,0.08)]"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
