"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dices, Loader2, Settings2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  deleteClassroomAction,
  updateClassroomAction,
} from "@/lib/actions/classrooms";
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

export interface ClassroomSettingsData {
  id: string;
  name: string;
  description: string;
  inviteCode: string;
  requireApproval: boolean;
  isActive: boolean;
  startDate: string;
  endDate: string;
}

function randomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `MNB-${suffix}`;
}

export function ClassroomSettingsDialog({
  classroom,
  canDelete,
}: {
  classroom: ClassroomSettingsData;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState(classroom.name);
  const [description, setDescription] = useState(classroom.description);
  const [inviteCode, setInviteCode] = useState(classroom.inviteCode);
  const [startDate, setStartDate] = useState(classroom.startDate);
  const [endDate, setEndDate] = useState(classroom.endDate);
  const [requireApproval, setRequireApproval] = useState(
    classroom.requireApproval
  );
  const [isActive, setIsActive] = useState(classroom.isActive);

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setName(classroom.name);
      setDescription(classroom.description);
      setInviteCode(classroom.inviteCode);
      setStartDate(classroom.startDate);
      setEndDate(classroom.endDate);
      setRequireApproval(classroom.requireApproval);
      setIsActive(classroom.isActive);
    }
    setOpen(nextOpen);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateClassroomAction({
        classroomId: classroom.id,
        name,
        description,
        inviteCode,
        startDate,
        endDate,
        requireApproval,
        isActive,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Đã cập nhật cài đặt lớp học!");
      setOpen(false);
      router.refresh();
    });
  }

  function handleDelete() {
    startTransition(async () => {
      const res = await deleteClassroomAction(classroom.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã xóa lớp "${classroom.name}".`);
      setConfirmDeleteOpen(false);
      setOpen(false);
      router.push("/studio/classrooms");
      router.refresh();
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => handleOpenChange(true)}
        className="gap-1.5 min-h-10 shrink-0"
      >
        <Settings2 className="h-4 w-4 text-primary" />
        Cài đặt lớp
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-lg bg-card text-card-foreground">
          <DialogHeader>
            <DialogTitle>Cài đặt Lớp học</DialogTitle>
            <DialogDescription>
              Chỉnh sửa thông tin, mã mời, ngày khai giảng và trạng thái hoạt động.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="studio-cls-name" className="text-xs font-semibold">
                Tên lớp học
              </Label>
              <Input
                id="studio-cls-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="studio-cls-desc" className="text-xs font-semibold">
                Mô tả / Lịch học (tùy chọn)
              </Label>
              <Textarea
                id="studio-cls-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="VD: Tối Thứ 2-4-6, 19:30 - 21:00 qua Zoom..."
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="studio-cls-start" className="text-xs font-semibold">
                  Ngày khai giảng
                </Label>
                <Input
                  id="studio-cls-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="studio-cls-end" className="text-xs font-semibold">
                  Ngày kết thúc dự kiến
                </Label>
                <Input
                  id="studio-cls-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="studio-cls-code" className="text-xs font-semibold">
                Mã mời lớp
              </Label>
              <div className="flex gap-2">
                <Input
                  id="studio-cls-code"
                  value={inviteCode}
                  onChange={(e) =>
                    setInviteCode(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "")
                    )
                  }
                  className="font-mono uppercase"
                  required
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setInviteCode(randomCode())}
                  title="Tạo mã mới"
                >
                  <Dices className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/35 px-3 py-2.5 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireApproval}
                  onChange={(e) => setRequireApproval(e.target.checked)}
                  className="h-4 w-4 rounded accent-primary"
                />
                Duyệt tay học viên mới
              </label>
              <label className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/35 px-3 py-2.5 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded accent-primary"
                />
                Lớp đang hoạt động
              </label>
            </div>

            <DialogFooter className="sm:justify-between">
              {canDelete ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={isPending}
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400 gap-1.5"
                >
                  <Trash2 className="h-4 w-4" />
                  Xóa lớp học
                </Button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                >
                  Hủy
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending && (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  )}
                  Lưu cài đặt
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <DialogContent className="sm:max-w-md bg-card text-card-foreground">
          <DialogHeader>
            <DialogTitle className="text-rose-600 dark:text-rose-400">
              Xóa vĩnh viễn lớp học này?
            </DialogTitle>
            <DialogDescription>
              Lớp <strong>{classroom.name}</strong> cùng toàn bộ danh sách ghi
              danh, điểm danh và phiếu nhận xét của lớp sẽ bị xóa. Hành động này
              không thể hoàn tác.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDeleteOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={handleDelete}
            >
              {isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Xác nhận Xóa lớp
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
