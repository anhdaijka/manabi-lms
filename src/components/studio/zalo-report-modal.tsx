"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import {
  formatClassReminderZaloReport,
  formatPersonalZaloReport,
  type PersonalZaloReportInput,
} from "@/lib/utils/zalo-report";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface ClassReminderOption {
  assignmentId: string;
  assignmentTitle: string;
  dueAtFormatted: string | null;
  doneNames: string[];
  missingNames: string[];
  directPath: string;
}

interface ZaloReportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "personal" | "class_reminder";
  classroomName: string;
  personalInput?: PersonalZaloReportInput | null;
  reminderOptions?: ClassReminderOption[];
}

export function ZaloReportModal({
  open,
  onOpenChange,
  mode,
  classroomName,
  personalInput,
  reminderOptions = [],
}: ZaloReportModalProps) {
  const [customNote, setCustomNote] = useState("");
  const [selectedAsgId, setSelectedAsgId] = useState(
    reminderOptions[0]?.assignmentId ?? ""
  );
  const [editedText, setEditedText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "";

  const generatedText = (() => {
    if (mode === "personal" && personalInput) {
      return formatPersonalZaloReport({
        ...personalInput,
        customNote,
      });
    }
    const chosen =
      reminderOptions.find((o) => o.assignmentId === selectedAsgId) ??
      reminderOptions[0];
    if (!chosen) {
      return `📢 NHẮC BÀI TẬP — ${classroomName}\nHiện chưa có bài tập nào được mở.`;
    }
    return formatClassReminderZaloReport({
      classroomName,
      assignmentTitle: chosen.assignmentTitle,
      dueAtFormatted: chosen.dueAtFormatted,
      doneNames: chosen.doneNames,
      missingNames: chosen.missingNames,
      directAssignmentUrl: `${origin}${chosen.directPath}`,
    });
  })();

  const displayText = editedText ?? generatedText;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(displayText);
      setCopied(true);
      toast.success("Đã copy báo cáo! Bạn có thể dán thẳng vào Zalo.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Không thể tự động copy. Vui lòng chọn văn bản và nhấn Ctrl+C.");
    }
  }

  function handleClose(next: boolean) {
    if (!next) {
      setCustomNote("");
      setEditedText(null);
      setCopied(false);
    }
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-xl bg-white">
        <DialogHeader>
          <DialogTitle>
            {mode === "personal"
              ? "Copy báo cáo cá nhân gửi Zalo"
              : "Copy nhắc bài tập cả lớp gửi Zalo"}
          </DialogTitle>
          <DialogDescription>
            Bạn có thể chỉnh sửa nhẹ nội dung trước khi bấm Copy để dán vào
            Zalo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {mode === "personal" ? (
            <div className="space-y-1">
              <Label htmlFor="zalo-note" className="text-xs">
                Lời nhận xét thêm của giáo viên (tùy chọn)
              </Label>
              <Input
                id="zalo-note"
                value={customNote}
                onChange={(e) => {
                  setCustomNote(e.target.value);
                  setEditedText(null);
                }}
                placeholder="VD: Tuần này em rất chăm chỉ, nhớ ôn lại trợ từ に nhé!"
                className="min-h-10"
              />
            </div>
          ) : (
            reminderOptions.length > 0 && (
              <div className="space-y-1">
                <Label htmlFor="zalo-asg" className="text-xs">
                  Chọn bài tập cần nhắc
                </Label>
                <select
                  id="zalo-asg"
                  value={selectedAsgId}
                  onChange={(e) => {
                    setSelectedAsgId(e.target.value);
                    setEditedText(null);
                  }}
                  className="flex min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  {reminderOptions.map((opt) => (
                    <option key={opt.assignmentId} value={opt.assignmentId}>
                      {opt.assignmentTitle} ({opt.missingNames.length} chưa nộp)
                    </option>
                  ))}
                </select>
              </div>
            )
          )}

          <div className="space-y-1">
            <Label htmlFor="zalo-preview" className="text-xs">
              Nội dung báo cáo (chỉnh sửa trực tiếp được)
            </Label>
            <Textarea
              id="zalo-preview"
              rows={11}
              value={displayText}
              onChange={(e) => setEditedText(e.target.value)}
              className="font-sans text-sm leading-relaxed bg-slate-50"
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleClose(false)}
          >
            Đóng
          </Button>
          <Button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
          >
            {copied ? (
              <>
                <Check className="mr-2 h-4 w-4" />
                Đã copy!
              </>
            ) : (
              <>
                <Copy className="mr-2 h-4 w-4" />
                Copy báo cáo Zalo
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
