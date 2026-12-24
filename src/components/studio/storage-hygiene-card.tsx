"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HardDrive, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cleanupExpiredSubmissionMediaAction } from "@/lib/actions/storage-hygiene";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface StorageHygieneCardProps {
  workspaceId: string;
  expiredMediaCount: number;
  canEdit: boolean;
}

export function StorageHygieneCard({
  workspaceId,
  expiredMediaCount,
  canEdit,
}: StorageHygieneCardProps) {
  const router = useRouter();
  const [count, setCount] = useState(expiredMediaCount);
  const [isCleaning, setIsCleaning] = useState(false);

  async function handleCleanup() {
    if (count === 0) return;
    const confirmed = window.confirm(
      `Xóa các file ghi âm và ảnh đã hết hạn của ${count} bài nộp? Điểm số và nhận xét văn bản vẫn được giữ nguyên.`
    );
    if (!confirmed) return;

    setIsCleaning(true);
    const res = await cleanupExpiredSubmissionMediaAction(workspaceId);
    setIsCleaning(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    setCount(0);
    toast.success(
      `Đã dọn dẹp ${res.data.cleanedSubmissions} bài nộp (${res.data.deletedSubmissionFiles + res.data.deletedFeedbackFiles} file media đã xóa).`
    );
    router.refresh();
  }

  return (
    <Card className="border-border bg-card shadow-xs">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg text-foreground">
          <HardDrive className="h-5 w-5 text-muted-foreground" />
          Dung lượng &amp; Dọn dẹp Media hết hạn
        </CardTitle>
        <CardDescription>
          Tự động loại bỏ file ghi âm và ảnh chụp vở đã quá hạn lưu trữ
          (`media_expires_at`). Điểm số, lời nhận xét text và lịch sử làm bài
          luôn được giữ nguyên 100%.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-sm font-medium text-foreground">
            Bài nộp có media hết hạn:{" "}
            <span className={count > 0 ? "text-amber-700 font-bold" : "text-emerald-700 dark:text-emerald-300 font-bold"}>
              {count}
            </span>
          </p>
          <p className="text-xs text-muted-foreground">
            {count > 0
              ? "Bấm nút bên cạnh để giải phóng dung lượng Supabase Storage."
              : "Hiện không có file media nào hết hạn cần dọn dẹp."}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={!canEdit || count === 0 || isCleaning}
          onClick={() => void handleCleanup()}
          className="min-h-11 shrink-0 border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-500/15 disabled:opacity-50"
        >
          {isCleaning ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Trash2 className="mr-2 h-4 w-4" />
          )}
          Dọn dẹp media hết hạn
        </Button>
      </CardContent>
    </Card>
  );
}
