"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Archive,
  Check,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  Phone,
  Search,
  StickyNote,
  Tag,
  UserCheck,
  UserCog,
  UserPlus,
  UserX,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteEnrollmentAction,
  teacherAddStudentByEmailAction,
  updateClassroomApprovalModeAction,
  updateEnrollmentAction,
  upsertStudentCrmProfileAction,
} from "@/lib/actions/classrooms";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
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
import { cn } from "@/lib/utils";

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
  student_alias: string;
  parent_name: string;
  parent_phone: string;
  private_notes: string;
  behavior_tags: string[];
  report_count: number;
}

const PRESET_BEHAVIOR_TAGS = [
  "Tiến bộ tốt",
  "Cần sát sao",
  "Năng nổ",
  "Nhút nhát",
  "Hay quên bài",
  "Phát âm tốt",
  "Cần luyện viết",
  "Cần nhắc học phí",
];

function sanitizeZaloPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("84") && digits.length >= 10) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

interface ClassroomStudentsClientProps {
  classroomId: string;
  inviteCode: string;
  requireApproval: boolean;
  enrollments: StudentEnrollmentRow[];
  migration013Missing: boolean;
}

export function ClassroomStudentsClient({
  classroomId,
  inviteCode,
  requireApproval: initialRequireApproval,
  enrollments,
  migration013Missing,
}: ClassroomStudentsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [requireApproval, setRequireApproval] = useState(
    initialRequireApproval
  );
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "pending" | "archived"
  >("all");

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingCrmRow, setEditingCrmRow] =
    useState<StudentEnrollmentRow | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    kind: "reject" | "archive";
    row: StudentEnrollmentRow;
  } | null>(null);

  const pending = useMemo(
    () => enrollments.filter((e) => e.status === "pending"),
    [enrollments]
  );
  const active = useMemo(
    () => enrollments.filter((e) => e.status === "active"),
    [enrollments]
  );
  const archived = useMemo(
    () => enrollments.filter((e) => e.status === "archived"),
    [enrollments]
  );

  const filteredActive = useMemo(() => {
    const q = search.trim().toLowerCase();
    return active.filter((row) => {
      if (!q) return true;
      return (
        row.full_name.toLowerCase().includes(q) ||
        row.student_alias.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.parent_name.toLowerCase().includes(q) ||
        row.parent_phone.toLowerCase().includes(q) ||
        row.behavior_tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [active, search]);

  async function handleCopyLink() {
    const url = `${window.location.origin}/join/${inviteCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      toast.success("Đã copy link mời lớp!");
      window.setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      toast.info(url);
    }
  }

  async function handleCopyPhone(studentId: string, phone: string) {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedPhoneId(studentId);
      toast.success(`Đã copy SĐT phụ huynh: ${phone}`);
      window.setTimeout(() => setCopiedPhoneId(null), 1800);
    } catch {
      toast.info(phone);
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
      toast.success(`Đã duyệt ${row.student_alias || row.full_name || row.email} vào lớp!`);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  function handleRunConfirmedAction() {
    if (!confirmAction) return;
    const { kind, row } = confirmAction;
    startTransition(async () => {
      if (kind === "reject") {
        const res = await deleteEnrollmentAction(classroomId, row.id);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success("Đã từ chối yêu cầu tham gia.");
      } else {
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
      }
      setConfirmAction(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {migration013Missing && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-400/50 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <p>
            Hãy chạy file{" "}
            <code className="rounded bg-background/60 px-1.5 py-0.5 font-mono">
              docs/migrations/013_rbac_ownership_admin_crud_and_student_crm.sql
            </code>{" "}
            trên Supabase SQL Editor để lưu SĐT Phụ huynh, biệt danh học sinh,
            ghi chú riêng và thêm học viên trực tiếp bằng email.
          </p>
        </div>
      )}

      {/* Invite Code & Quick Actions Bar */}
      <Card className="bg-card border-primary/25 shadow-xs">
        <CardContent className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Mã mời tham gia lớp học
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-2xl font-bold tracking-widest text-foreground">
                {inviteCode}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCopyLink()}
                className="min-h-9"
              >
                {copiedInvite ? (
                  <Check className="mr-1.5 h-4 w-4 text-emerald-500" />
                ) : (
                  <Copy className="mr-1.5 h-4 w-4" />
                )}
                {copiedInvite ? "Đã copy link" : "Copy link mời"}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setAddModalOpen(true)}
                className="min-h-9 gap-1.5"
              >
                <UserPlus className="h-4 w-4" />
                Thêm học viên
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/50 px-3.5 py-2.5">
            <div>
              <p className="text-sm font-medium text-foreground">
                Yêu cầu duyệt tay
              </p>
              <p className="text-xs text-muted-foreground">
                Bật khi cần duyệt trước khi học viên vào lớp
              </p>
            </div>
            <Switch
              checked={requireApproval}
              onCheckedChange={(v) => void handleToggleApproval(v)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Search & Status Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-xs">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên, biệt danh, email, tên hoặc SĐT phụ huynh..."
            className="pl-9 h-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: `Tất cả (${enrollments.length})` },
              { id: "active", label: `Đang học (${active.length})` },
              { id: "pending", label: `Chờ duyệt (${pending.length})` },
              { id: "archived", label: `Lưu trữ (${archived.length})` },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setStatusFilter(pill.id)}
              className={cn(
                "rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                statusFilter === pill.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              )}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pending Approvals */}
      {(statusFilter === "all" || statusFilter === "pending") &&
        pending.length > 0 && (
          <Card className="bg-card border-amber-500/35 shadow-xs">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">Học sinh chờ duyệt</CardTitle>
                <Badge className="bg-amber-500 text-white hover:bg-amber-500">
                  {pending.length}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {pending.map((row) => (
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
                      onClick={() => setConfirmAction({ kind: "reject", row })}
                      variant="outline"
                      className="min-h-9 text-rose-600 border-rose-500/30 hover:bg-rose-500/15"
                    >
                      <UserX className="mr-1.5 h-4 w-4" />
                      Từ chối
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyId === row.id}
                      onClick={() => void handleApprove(row)}
                      className="min-h-9 bg-emerald-600 text-white hover:bg-emerald-700"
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
              ))}
            </CardContent>
          </Card>
        )}

      {/* Active Students CRM List */}
      {(statusFilter === "all" || statusFilter === "active") && (
        <Card className="bg-card border-border shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">
                  Danh sách Học viên & Hồ sơ Phụ huynh
                </CardTitle>
                <Badge variant="outline">{filteredActive.length}</Badge>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                <Lock className="h-3 w-3 text-primary" />
                Thông tin PH & ghi chú riêng chỉ hiển thị với Giáo viên
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {filteredActive.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                {active.length === 0
                  ? "Chưa có học viên nào trong lớp. Hãy gửi mã mời hoặc bấm Thêm học viên."
                  : "Không tìm thấy học viên nào khớp từ khóa."}
              </p>
            ) : (
              filteredActive.map((row) => {
                const displayName =
                  row.student_alias || row.full_name || "Học viên";
                const zaloDigits = sanitizeZaloPhone(row.parent_phone);
                return (
                  <div
                    key={row.id}
                    className="rounded-2xl border border-border bg-muted/30 p-4 space-y-3 transition-colors hover:border-primary/35"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-base text-foreground">
                            {displayName}
                          </p>
                          {row.student_alias && row.full_name && (
                            <span className="text-xs text-muted-foreground">
                              ({row.full_name})
                            </span>
                          )}
                          <Badge
                            variant="outline"
                            className="border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-mono tabular-nums"
                          >
                            {row.progress_percent}% ({row.completed_lessons}/
                            {row.total_unlocked_lessons} bài)
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {row.email}
                        </p>

                        {/* Parent Contact Row */}
                        {(row.parent_name || row.parent_phone) && (
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                            <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-1 font-medium text-foreground">
                              <Phone className="h-3 w-3 text-primary" />
                              {row.parent_name ? `${row.parent_name}: ` : "PH: "}
                              <span className="font-mono font-semibold tabular-nums">
                                {row.parent_phone || "Chưa có SĐT"}
                              </span>
                            </span>
                            {row.parent_phone && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopyPhone(
                                    row.student_id,
                                    row.parent_phone
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                              >
                                {copiedPhoneId === row.student_id ? (
                                  <Check className="h-3 w-3 text-emerald-500" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                Copy SĐT
                              </button>
                            )}
                            {zaloDigits.length >= 9 && (
                              <a
                                href={`https://zalo.me/${zaloDigits}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/20"
                              >
                                Mở Zalo PH
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        )}

                        {/* Behavior Tags */}
                        {row.behavior_tags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {row.behavior_tags.map((tag) => (
                              <span
                                key={tag}
                                className="inline-flex items-center gap-1 rounded-md bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground"
                              >
                                <Tag className="h-2.5 w-2.5" />
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Private Notes Preview */}
                        {row.private_notes && (
                          <p className="flex items-start gap-1.5 pt-1 text-xs text-muted-foreground">
                            <StickyNote className="h-3.5 w-3.5 shrink-0 text-amber-500 mt-0.5" />
                            <span className="line-clamp-2">
                              {row.private_notes}
                            </span>
                          </p>
                        )}
                      </div>

                      {/* Row Actions */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingCrmRow(row)}
                          className="h-9 gap-1.5 text-xs bg-card"
                        >
                          <UserCog className="h-3.5 w-3.5 text-primary" />
                          Hồ sơ & PH
                        </Button>
                        <Link
                          href={`/studio/classrooms/${classroomId}/reports?studentId=${row.student_id}`}
                          className={cn(
                            buttonVariants({ variant: "default", size: "sm" }),
                            "h-9 gap-1.5 text-xs"
                          )}
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" />
                          Phiếu nhận xét
                          {row.report_count > 0 && (
                            <span className="rounded-full bg-primary-foreground/20 px-1.5 py-0.2 text-[10px] font-bold tabular-nums">
                              {row.report_count}
                            </span>
                          )}
                        </Link>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={busyId === row.id}
                          onClick={() =>
                            setConfirmAction({ kind: "archive", row })
                          }
                          title="Lưu trữ học viên"
                          className="h-9 w-9 text-muted-foreground hover:text-rose-600 hover:bg-rose-500/15"
                        >
                          <Archive className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      )}

      {/* Archived Students List */}
      {(statusFilter === "all" || statusFilter === "archived") &&
        archived.length > 0 && (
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
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-border bg-muted/50 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-sm text-foreground">
                      {row.student_alias || row.full_name || "Học viên"}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {row.email}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyId === row.id}
                    onClick={() => void handleApprove(row)}
                    className="min-h-9 bg-card border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 shrink-0"
                  >
                    Khôi phục vào lớp
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

      {/* Add Student By Email Modal */}
      {addModalOpen && (
        <AddStudentModal
          classroomId={classroomId}
          onClose={() => setAddModalOpen(false)}
        />
      )}

      {/* Student CRM Profile Modal */}
      {editingCrmRow && (
        <StudentCrmModal
          key={editingCrmRow.student_id}
          classroomId={classroomId}
          row={editingCrmRow}
          onClose={() => setEditingCrmRow(null)}
        />
      )}

      {/* Confirm Reject / Archive Dialog */}
      <Dialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      >
        <DialogContent className="sm:max-w-md bg-card text-card-foreground">
          <DialogHeader>
            <DialogTitle>
              {confirmAction?.kind === "reject"
                ? "Từ chối yêu cầu vào lớp?"
                : "Lưu trữ học viên này?"}
            </DialogTitle>
            <DialogDescription>
              {confirmAction?.kind === "reject"
                ? `Yêu cầu tham gia lớp của ${confirmAction.row.full_name || confirmAction.row.email} sẽ bị xóa.`
                : `Học viên ${confirmAction?.row.student_alias || confirmAction?.row.full_name || confirmAction?.row.email} sẽ tạm ngừng quyền truy cập lớp (có thể khôi phục sau).`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmAction(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={handleRunConfirmedAction}
            >
              {isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {confirmAction?.kind === "reject" ? "Từ chối" : "Lưu trữ"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ============================================================
// ADD STUDENT BY EMAIL MODAL
// ============================================================

function AddStudentModal({
  classroomId,
  onClose,
}: {
  classroomId: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [studentAlias, setStudentAlias] = useState("");
  const [parentName, setParentName] = useState("");
  const [parentPhone, setParentPhone] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await teacherAddStudentByEmailAction({
        classroomId,
        email,
        studentAlias,
        parentName,
        parentPhone,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Đã thêm học viên vào lớp thành công!");
      router.refresh();
      onClose();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md bg-card text-card-foreground">
        <DialogHeader>
          <DialogTitle>Thêm học viên vào lớp</DialogTitle>
          <DialogDescription>
            Nhập email tài khoản học viên để thêm thẳng vào lớp và điền sẵn
            thông tin phụ huynh (tùy chọn).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="add-stu-email" className="text-xs font-semibold">
              Email tài khoản học viên *
            </Label>
            <Input
              id="add-stu-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="hocvien@gmail.com"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="add-stu-alias" className="text-xs font-semibold">
              Tên gọi / Biệt danh trong lớp (tùy chọn)
            </Label>
            <Input
              id="add-stu-alias"
              value={studentAlias}
              onChange={(e) => setStudentAlias(e.target.value)}
              placeholder="VD: Bé Minh Anh (N5)"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="add-stu-pname" className="text-xs font-semibold">
                Tên Phụ huynh
              </Label>
              <Input
                id="add-stu-pname"
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                placeholder="Chị Hương"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-stu-pphone" className="text-xs font-semibold">
                SĐT / Zalo Phụ huynh
              </Label>
              <Input
                id="add-stu-pphone"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                placeholder="0912345678"
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Thêm vào lớp
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================
// STUDENT CRM PROFILE MODAL (TEACHER-ONLY)
// ============================================================

function StudentCrmModal({
  classroomId,
  row,
  onClose,
}: {
  classroomId: string;
  row: StudentEnrollmentRow;
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [studentAlias, setStudentAlias] = useState(row.student_alias);
  const [parentName, setParentName] = useState(row.parent_name);
  const [parentPhone, setParentPhone] = useState(row.parent_phone);
  const [privateNotes, setPrivateNotes] = useState(row.private_notes);
  const [tags, setTags] = useState<string[]>(row.behavior_tags);
  const [customTag, setCustomTag] = useState("");

  function toggleTag(tag: string) {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  function handleAddCustomTag() {
    const clean = customTag.trim();
    if (!clean) return;
    if (!tags.includes(clean) && tags.length < 12) {
      setTags((prev) => [...prev, clean]);
    }
    setCustomTag("");
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertStudentCrmProfileAction({
        enrollmentId: row.id,
        classroomId,
        studentId: row.student_id,
        studentAlias,
        parentName,
        parentPhone,
        privateNotes,
        behaviorTags: tags,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Đã lưu hồ sơ học viên & liên hệ phụ huynh!");
      router.refresh();
      onClose();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-card text-card-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserCog className="h-4 w-4 text-primary" />
            Hồ sơ Học viên & Phụ huynh
          </DialogTitle>
          <DialogDescription>
            {row.full_name || "Học viên"} ({row.email}) — Bảo mật chỉ dành riêng
            cho Giáo viên.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="crm-alias" className="text-xs font-semibold">
              Tên gọi / Biệt danh đặt riêng cho học viên
            </Label>
            <Input
              id="crm-alias"
              value={studentAlias}
              onChange={(e) => setStudentAlias(e.target.value)}
              placeholder="VD: Minh Anh (Lớp 8A) — dùng khi xưng hô trong Phiếu nhận xét"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="crm-pname" className="text-xs font-semibold">
                Tên Phụ huynh
              </Label>
              <Input
                id="crm-pname"
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                placeholder="VD: Chị Lan / Anh Hùng"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="crm-pphone" className="text-xs font-semibold">
                Số điện thoại / Zalo Phụ huynh
              </Label>
              <Input
                id="crm-pphone"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                placeholder="09xxxxxxxx"
                className="font-mono"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold">
              Nhãn lưu ý nhanh (chọn nhiều)
            </Label>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_BEHAVIOR_TAGS.map((tag) => {
                const selected = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={cn(
                      "rounded-lg border-2 px-2.5 py-1 text-xs font-semibold transition-all",
                      selected
                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                        : "border-border bg-muted/40 text-muted-foreground hover:border-primary/50 hover:text-foreground"
                    )}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            {/* Custom added tags */}
            {tags.filter((t) => !PRESET_BEHAVIOR_TAGS.includes(t)).length >
              0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {tags
                  .filter((t) => !PRESET_BEHAVIOR_TAGS.includes(t))
                  .map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"
                    >
                      {t}
                      <button
                        type="button"
                        onClick={() => toggleTag(t)}
                        className="hover:opacity-80"
                        aria-label={`Xóa nhãn ${t}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <Input
                value={customTag}
                onChange={(e) => setCustomTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustomTag();
                  }
                }}
                placeholder="Thêm nhãn tùy chỉnh..."
                className="h-8 text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddCustomTag}
                className="h-8 text-xs shrink-0"
              >
                Thêm nhãn
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="crm-notes" className="text-xs font-semibold">
              Ghi chú riêng của Giáo viên (học sinh không thấy)
            </Label>
            <Textarea
              id="crm-notes"
              rows={4}
              value={privateNotes}
              onChange={(e) => setPrivateNotes(e.target.value)}
              placeholder="Ghi chú về tính cách, mục tiêu thi cử, lưu ý trao đổi với phụ huynh, tình trạng học phí..."
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Lưu hồ sơ
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
