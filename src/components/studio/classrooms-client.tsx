"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Copy,
  Loader2,
  Plus,
  Users,
  Check,
  Clock,
  ArrowRight,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import {
  createClassroomAction,
  updateClassroomAction,
} from "@/lib/actions/classrooms";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface ClassroomListItem {
  id: string;
  name: string;
  description?: string | null;
  course_id: string;
  course_title: string;
  invite_code: string;
  require_approval: boolean;
  is_active: boolean;
  active_students: number;
  pending_students: number;
}

interface ClassroomsClientProps {
  workspaceId: string;
  canEdit: boolean;
  courses: Array<{ id: string; title: string }>;
  classrooms: ClassroomListItem[];
}

export function ClassroomsClient({
  workspaceId,
  canEdit,
  courses,
  classrooms,
}: ClassroomsClientProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassroomListItem | null>(
    null
  );
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "closed">(
    "all"
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [name, setName] = useState("");
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [description, setDescription] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [requireApproval, setRequireApproval] = useState(true);

  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editRequireApproval, setEditRequireApproval] = useState(true);
  const [editIsActive, setEditIsActive] = useState(true);

  const filteredClassrooms = classrooms.filter((cls) => {
    if (statusFilter === "active") return cls.is_active;
    if (statusFilter === "closed") return !cls.is_active;
    return true;
  });

  function openEditDialog(cls: ClassroomListItem) {
    setEditingClass(cls);
    setEditName(cls.name);
    setEditDescription(cls.description ?? "");
    setEditRequireApproval(cls.require_approval);
    setEditIsActive(cls.is_active);
    setEditDialogOpen(true);
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!editingClass) return;
    setIsSaving(true);
    try {
      const res = await updateClassroomAction({
        classroomId: editingClass.id,
        name: editName,
        description: editDescription,
        requireApproval: editRequireApproval,
        isActive: editIsActive,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Đã cập nhật thông tin lớp học!");
      setEditDialogOpen(false);
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCopyLink(cls: ClassroomListItem) {
    const url = `${window.location.origin}/join/${cls.invite_code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(cls.id);
      toast.success(`Đã copy link mời lớp ${cls.name}!`);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.info(`Link mời: ${url}`);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!courseId) {
      toast.error("Bạn cần tạo ít nhất 1 khóa học trước khi mở lớp.");
      return;
    }
    setIsSaving(true);
    try {
      const res = await createClassroomAction({
        workspaceId,
        courseId,
        name,
        description,
        inviteCode: inviteCode.trim() || undefined,
        requireApproval,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã mở lớp học với mã mời ${res.data.inviteCode}!`);
      setDialogOpen(false);
      router.push(`/studio/classrooms/${res.data.classroomId}/students`);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Quản lý Lớp học
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Tạo nhiều lớp từ cùng một giáo trình, duyệt học sinh và điều tiết mở
            khóa theo tuần.
          </p>
        </div>

        {canEdit && (
          <Button
            onClick={() => {
              setName("");
              setDescription("");
              setInviteCode("");
              setCourseId(courses[0]?.id ?? "");
              setRequireApproval(true);
              setDialogOpen(true);
            }}
            className="min-h-11 bg-indigo-600 text-white hover:bg-indigo-700 self-start sm:self-auto"
          >
            <Plus className="mr-2 h-4 w-4" />
            Mở lớp học mới
          </Button>
        )}
      </div>

      {classrooms.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "all", label: `Tất cả (${classrooms.length})` },
              {
                key: "active",
                label: `Đang mở (${classrooms.filter((c) => c.is_active).length})`,
              },
              {
                key: "closed",
                label: `Đã đóng (${classrooms.filter((c) => !c.is_active).length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                statusFilter === tab.key
                  ? "bg-indigo-600 text-white"
                  : "bg-card border border-border text-muted-foreground hover:bg-muted/70"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {classrooms.length === 0 ? (
        <Card className="border-dashed border-border bg-card">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center space-y-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600">
              <Users className="h-6 w-6" />
            </span>
            <div className="space-y-1 max-w-md">
              <p className="font-semibold text-foreground">
                Chưa có lớp học nào đang mở
              </p>
              <p className="text-sm text-muted-foreground">
                {courses.length === 0
                  ? "Hãy tạo 1 khóa học trong mục Giáo trình trước khi mở lớp."
                  : "Tạo lớp học để nhận mã mời gửi vào nhóm Zalo cho học sinh."}
              </p>
            </div>
            {courses.length === 0 ? (
              <Link
                href="/studio/courses"
                className={cn(
                  buttonVariants(),
                  "min-h-11 bg-indigo-600 text-white hover:bg-indigo-700"
                )}
              >
                Đến Thư viện Giáo trình →
              </Link>
            ) : (
              canEdit && (
                <Button
                  onClick={() => setDialogOpen(true)}
                  className="min-h-11 bg-indigo-600 text-white hover:bg-indigo-700"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Mở lớp đầu tiên
                </Button>
              )
            )}
          </CardContent>
        </Card>
      ) : filteredClassrooms.length === 0 ? (
        <Card className="border-dashed border-border bg-card">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Không có lớp học nào trong mục này.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredClassrooms.map((cls) => (
            <Card
              key={cls.id}
              className="border-border bg-card shadow-xs hover:border-indigo-300 transition-all flex flex-col"
            >
              <CardHeader className="space-y-2 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge
                    variant="outline"
                    className={
                      cls.is_active
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "text-muted-foreground"
                    }
                  >
                    {cls.is_active ? "Đang học" : "Đã đóng"}
                  </Badge>
                  <div className="flex items-center gap-1.5">
                    {cls.pending_students > 0 && (
                      <Badge className="bg-amber-500 text-white hover:bg-amber-500">
                        <Clock className="mr-1 h-3 w-3" />
                        {cls.pending_students} chờ duyệt
                      </Badge>
                    )}
                    {canEdit && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Chỉnh sửa lớp ${cls.name}`}
                        onClick={() => openEditDialog(cls)}
                        className="h-8 w-8 text-muted-foreground/80 hover:text-indigo-600 hover:bg-indigo-500/15"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
                <CardTitle className="text-base font-semibold text-foreground">
                  <Link
                    href={`/studio/classrooms/${cls.id}`}
                    className="hover:text-indigo-700"
                  >
                    {cls.name}
                  </Link>
                </CardTitle>
                <CardDescription className="text-xs truncate">
                  Giáo trình: {cls.course_title}
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-0 pb-4 flex-1 space-y-3">
                <div className="flex items-center justify-between rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs">
                  <div>
                    <span className="text-muted-foreground">Mã mời: </span>
                    <span className="font-mono font-bold text-foreground tracking-wider">
                      {cls.invite_code}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyLink(cls)}
                    className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-800"
                  >
                    {copiedId === cls.id ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Đã copy
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy link
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-muted-foreground/80" />
                    {cls.active_students} học viên đang học
                  </span>
                </div>
              </CardContent>

              <CardFooter className="border-t border-border/70 pt-3 gap-2">
                <Link
                  href={`/studio/classrooms/${cls.id}/students`}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "min-h-10 flex-1"
                  )}
                >
                  Học sinh
                </Link>
                <Link
                  href={`/studio/classrooms/${cls.id}/schedule`}
                  className={cn(
                    buttonVariants({ size: "sm" }),
                    "min-h-10 flex-1 bg-indigo-600 text-white hover:bg-indigo-700"
                  )}
                >
                  Mở khóa
                  <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Create Classroom Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg bg-card">
          <DialogHeader>
            <DialogTitle>Mở lớp học mới</DialogTitle>
            <DialogDescription>
              Liên kết lớp với một giáo trình gốc. Hệ thống sẽ sinh mã mời để
              gửi qua Zalo.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cls-name">Tên lớp học *</Label>
              <Input
                id="cls-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: N4 Tối T2-T4 (K06)"
                className="min-h-11"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cls-course">Giáo trình gốc *</Label>
              <select
                id="cls-course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="flex min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
                required
              >
                {courses.length === 0 && (
                  <option value="">Chưa có khóa học nào</option>
                )}
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cls-code">Mã mời tùy chỉnh (để trống tự sinh)</Label>
              <Input
                id="cls-code"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="VD: LAN-N4K06"
                className="min-h-11 font-mono uppercase tracking-wider"
                maxLength={24}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cls-desc">Mô tả / Lịch học (tùy chọn)</Label>
              <Textarea
                id="cls-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="19:30 – 21:00 Thứ 2 & Thứ 4 hàng tuần..."
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/50 p-3">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Yêu cầu giáo viên duyệt tay
                </p>
                <p className="text-xs text-muted-foreground">
                  Học sinh nhập mã sẽ ở trạng thái chờ duyệt cho tới khi bạn xác
                  nhận học phí.
                </p>
              </div>
              <Switch
                checked={requireApproval}
                onCheckedChange={setRequireApproval}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={isSaving || courses.length === 0}
                className="bg-indigo-600 text-white hover:bg-indigo-700"
              >
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Tạo lớp học
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Classroom Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="sm:max-w-lg bg-card">
          <DialogHeader>
            <DialogTitle>Chỉnh sửa lớp học</DialogTitle>
            <DialogDescription>
              Cập nhật tên, lịch học, chế độ duyệt học viên hoặc đóng/mở lớp.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-cls-name">Tên lớp học *</Label>
              <Input
                id="edit-cls-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="min-h-11"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-cls-desc">Mô tả / Lịch học (tùy chọn)</Label>
              <Textarea
                id="edit-cls-desc"
                rows={2}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="19:30 – 21:00 Thứ 2 & Thứ 4 hàng tuần..."
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/50 p-3">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Yêu cầu giáo viên duyệt tay
                </p>
                <p className="text-xs text-muted-foreground">
                  Học sinh nhập mã sẽ ở trạng thái chờ duyệt trước khi vào lớp.
                </p>
              </div>
              <Switch
                checked={editRequireApproval}
                onCheckedChange={setEditRequireApproval}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/50 p-3">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Trạng thái lớp đang mở
                </p>
                <p className="text-xs text-muted-foreground">
                  Tắt tùy chọn này khi khóa học đã kết thúc để đóng nhận học
                  viên mới.
                </p>
              </div>
              <Switch
                checked={editIsActive}
                onCheckedChange={setEditIsActive}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditDialogOpen(false)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                className="bg-indigo-600 text-white hover:bg-indigo-700"
              >
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Lưu thay đổi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
