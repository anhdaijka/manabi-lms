"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  Check,
  Copy,
  Loader2,
  Save,
  UserCheck,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteEnrollmentAction,
  updateClassroomApprovalModeAction,
  updateEnrollmentAction,
} from "@/lib/actions/classrooms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface StudentEnrollmentRow {
  id: string;
  student_id: string;
  full_name: string;
  email: string;
  status: "pending" | "active" | "archived";
  teacher_note: string;
  joined_at: string;
  progress_percent: number;
  completed_lessons: number;
  total_unlocked_lessons: number;
}

interface ClassroomStudentsClientProps {
  classroomId: string;
  inviteCode: string;
  requireApproval: boolean;
  enrollments: StudentEnrollmentRow[];
}

export function ClassroomStudentsClient({
  classroomId,
  inviteCode,
  requireApproval: initialRequireApproval,
  enrollments,
}: ClassroomStudentsClientProps) {
  const router = useRouter();
  const [requireApproval, setRequireApproval] = useState(
    initialRequireApproval
  );
  const [copied, setCopied] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    enrollments.forEach((e) => {
      map[e.id] = e.teacher_note;
    });
    return map;
  });

  const pending = enrollments.filter((e) => e.status === "pending");
  const active = enrollments.filter((e) => e.status === "active");
  const archived = enrollments.filter((e) => e.status === "archived");

  async function handleCopyLink() {
    const url = `${window.location.origin}/join/${inviteCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Đã copy link mời Zalo!");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.info(url);
    }
  }

  async function handleToggleApproval(next: boolean) {
    setRequireApproval(next);
    const res = await updateClassroomApprovalModeAction(classroomId, next);
    if (!res.ok) {
      setRequireApproval(!next);
      toast.error(res.error);
      return;
    }
    toast.success(
      next
        ? "Đã bật chế độ duyệt tay học sinh."
        : "Đã tắt duyệt tay (học sinh có mã vào lớp ngay)."
    );
  }

  async function handleApprove(row: StudentEnrollmentRow) {
    setBusyId(row.id);
    try {
      const res = await updateEnrollmentAction({
        classroomId,
        enrollmentId: row.id,
        status: "active",
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã duyệt ${row.full_name || row.email} vào lớp!`);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(row: StudentEnrollmentRow) {
    if (!window.confirm(`Từ chối yêu cầu của ${row.full_name || row.email}?`)) {
      return;
    }
    setBusyId(row.id);
    try {
      const res = await deleteEnrollmentAction(classroomId, row.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Đã từ chối yêu cầu.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleArchive(row: StudentEnrollmentRow) {
    if (!window.confirm(`Lưu trữ học viên ${row.full_name || row.email}?`)) {
      return;
    }
    setBusyId(row.id);
    try {
      const res = await updateEnrollmentAction({
        classroomId,
        enrollmentId: row.id,
        status: "archived",
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Đã lưu trữ học viên.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveNote(row: StudentEnrollmentRow) {
    setBusyId(row.id);
    try {
      const res = await updateEnrollmentAction({
        classroomId,
        enrollmentId: row.id,
        teacherNote: noteDrafts[row.id] ?? "",
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Đã lưu ghi chú riêng!");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Invite Code Box */}
      <Card className="bg-card border-indigo-500/30 shadow-xs">
        <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Mã mời tham gia lớp học
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-2xl font-bold tracking-widest text-foreground">
                {inviteCode}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCopyLink()}
                className="min-h-10 border-indigo-500/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/15"
              >
                {copied ? (
                  <Check className="mr-1.5 h-4 w-4" />
                ) : (
                  <Copy className="mr-1.5 h-4 w-4" />
                )}
                {copied ? "Đã copy link Zalo" : "Copy link mời Zalo"}
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/50 px-3.5 py-2.5">
            <div>
              <p className="text-sm font-medium text-foreground">
                Yêu cầu duyệt tay
              </p>
              <p className="text-xs text-muted-foreground">
                Bật khi thu học phí ngoài trước khi mở lớp
              </p>
            </div>
            <Switch
              checked={requireApproval}
              onCheckedChange={(v) => void handleToggleApproval(v)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Pending Approvals */}
      <Card className="bg-card border-border shadow-xs">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base">Học sinh chờ duyệt</CardTitle>
            <Badge className="bg-amber-500 text-white hover:bg-amber-500">
              {pending.length}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {pending.length === 0 ? (
            <p className="text-sm text-muted-foreground py-3">
              Không có yêu cầu nào đang chờ duyệt.
            </p>
          ) : (
            pending.map((row) => (
              <div
                key={row.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">
                    {row.full_name || "Chưa đặt tên"}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {row.email} • Gửi lúc{" "}
                    {new Date(row.joined_at).toLocaleString("vi-VN")}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyId === row.id}
                    onClick={() => void handleReject(row)}
                    variant="outline"
                    className="min-h-10 text-rose-600 border-rose-500/30 hover:bg-rose-500/15"
                  >
                    <UserX className="mr-1.5 h-4 w-4" />
                    Từ chối
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyId === row.id}
                    onClick={() => void handleApprove(row)}
                    className="min-h-10 bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    {busyId === row.id ? (
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    ) : (
                      <UserCheck className="mr-1.5 h-4 w-4" />
                    )}
                    Duyệt vào lớp
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Active Students */}
      <Card className="bg-card border-border shadow-xs">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base">Học viên đang học</CardTitle>
            <Badge variant="outline">{active.length}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {active.length === 0 ? (
            <p className="text-sm text-muted-foreground py-3">
              Chưa có học viên nào trong lớp.
            </p>
          ) : (
            active.map((row) => (
              <div
                key={row.id}
                className="rounded-xl border border-border bg-muted/40 p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">
                      {row.full_name || "Học viên"}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{row.email}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        {row.progress_percent}% hoàn thành
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {row.completed_lessons}/{row.total_unlocked_lessons} bài
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={busyId === row.id}
                      onClick={() => void handleArchive(row)}
                      title="Lưu trữ học viên"
                      className="h-9 w-9 text-muted-foreground/80 hover:text-rose-600 hover:bg-rose-500/15"
                    >
                      <Archive className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    value={noteDrafts[row.id] ?? ""}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({
                        ...prev,
                        [row.id]: e.target.value,
                      }))
                    }
                    placeholder="Ghi chú riêng tư (chỉ giáo viên thấy: tình trạng học phí, điểm cần lưu ý...)"
                    className="min-h-10 bg-card flex-1 text-xs sm:text-sm"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyId === row.id}
                    onClick={() => void handleSaveNote(row)}
                    className="min-h-10 bg-card shrink-0"
                  >
                    <Save className="mr-1.5 h-3.5 w-3.5" />
                    Lưu ghi chú
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Archived Students List (Restore Support) */}
      {archived.length > 0 && (
        <Card className="bg-card border-border shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-foreground/90">
              Học viên đã lưu trữ ({archived.length})
            </CardTitle>
            <CardDescription>
              Học viên đã nghỉ hoặc tạm dừng. Bấm khôi phục để mở lại quyền học.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {archived.map((row) => (
              <div
                key={row.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-border bg-muted/50 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-sm text-foreground">
                    {row.full_name || "Học viên"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{row.email}</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busyId === row.id}
                  onClick={() => void handleApprove(row)}
                  className="min-h-10 bg-card border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 shrink-0"
                >
                  Khôi phục vào lớp
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
