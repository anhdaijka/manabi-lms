"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  UserCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { SUBJECT_PRESETS } from "@/lib/constants/subjects";
import type { SubjectType } from "@/lib/schemas/contracts";
import {
  approveTeacherRequestAction,
  createTeacherInviteCodeAction,
  rejectTeacherRequestAction,
  toggleTeacherInviteCodeAction,
} from "@/lib/actions/teacher-access";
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
import { cn } from "@/lib/utils";

export interface AdminTeacherRequestItem {
  id: string;
  user_id: string;
  applicant_name: string;
  applicant_email: string;
  workspace_name: string;
  workspace_slug: string;
  default_subject: SubjectType;
  bio: string | null;
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export interface AdminInviteCodeItem {
  id: string;
  code: string;
  note: string | null;
  max_uses: number;
  used_count: number;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

interface AdminConsoleClientProps {
  requests: AdminTeacherRequestItem[];
  inviteCodes: AdminInviteCodeItem[];
}

type ActiveTab = "requests" | "invites";
type RequestFilter = "pending" | "approved" | "rejected" | "all";

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getInviteCodeStatus(item: AdminInviteCodeItem): {
  label: string;
  tone: string;
  usable: boolean;
} {
  if (!item.is_active) {
    return { label: "Đã tắt", tone: "text-slate-500", usable: false };
  }
  if (item.used_count >= item.max_uses) {
    return { label: "Hết lượt", tone: "text-slate-500", usable: false };
  }
  if (item.expires_at && new Date(item.expires_at).getTime() <= Date.now()) {
    return { label: "Hết hạn", tone: "text-amber-700", usable: false };
  }
  return { label: "Đang mở", tone: "text-emerald-700", usable: true };
}

export function AdminConsoleClient({
  requests,
  inviteCodes,
}: AdminConsoleClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActiveTab>("requests");
  const [requestFilter, setRequestFilter] = useState<RequestFilter>("pending");
  const [searchQuery, setSearchQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isCreatingCode, startCreateCode] = useTransition();

  // Reject dialog state
  const [rejectTarget, setRejectTarget] =
    useState<AdminTeacherRequestItem | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [isRejecting, startReject] = useTransition();

  // Create invite code form state
  const [customCode, setCustomCode] = useState("");
  const [codeNote, setCodeNote] = useState("");
  const [maxUses, setMaxUses] = useState("1");
  const [expiresAt, setExpiresAt] = useState("");

  const counts = useMemo(() => {
    const pending = requests.filter((r) => r.status === "pending").length;
    const approved = requests.filter((r) => r.status === "approved").length;
    const rejected = requests.filter((r) => r.status === "rejected").length;
    const activeCodes = inviteCodes.filter(
      (c) => getInviteCodeStatus(c).usable
    ).length;
    return { pending, approved, rejected, activeCodes };
  }, [requests, inviteCodes]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((item) => {
      if (requestFilter !== "all" && item.status !== requestFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.applicant_name.toLowerCase().includes(q) ||
        item.applicant_email.toLowerCase().includes(q) ||
        item.workspace_name.toLowerCase().includes(q) ||
        item.workspace_slug.toLowerCase().includes(q)
      );
    });
  }, [requests, requestFilter, searchQuery]);

  async function handleApprove(item: AdminTeacherRequestItem) {
    setBusyId(item.id);
    try {
      const res = await approveTeacherRequestAction({ requestId: item.id });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        `Đã duyệt ${item.applicant_name} và tạo Workspace "${item.workspace_name}".`
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  function handleConfirmReject(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectTarget) return;
    const target = rejectTarget;

    startReject(async () => {
      const res = await rejectTeacherRequestAction({
        requestId: target.id,
        adminNote: rejectNote,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã từ chối đơn đăng ký của ${target.applicant_name}.`);
      setRejectTarget(null);
      setRejectNote("");
      router.refresh();
    });
  }

  function handleCreateCode(e: React.FormEvent) {
    e.preventDefault();
    startCreateCode(async () => {
      const res = await createTeacherInviteCodeAction({
        code: customCode,
        note: codeNote,
        max_uses: Number(maxUses) || 1,
        expires_at: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success(`Đã tạo mã mời ${res.data.code}.`);
      setCustomCode("");
      setCodeNote("");
      setMaxUses("1");
      setExpiresAt("");
      router.refresh();
    });
  }

  async function handleToggleCode(item: AdminInviteCodeItem) {
    setBusyId(item.id);
    try {
      const res = await toggleTeacherInviteCodeAction({
        id: item.id,
        isActive: !item.is_active,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        item.is_active
          ? `Đã tạm tắt mã ${item.code}.`
          : `Đã kích hoạt lại mã ${item.code}.`
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleCopyCode(item: AdminInviteCodeItem) {
    try {
      await navigator.clipboard.writeText(item.code);
      setCopiedId(item.id);
      toast.success(`Đã sao chép mã ${item.code}`);
      setTimeout(() => {
        setCopiedId((current) => (current === item.id ? null : current));
      }, 2000);
    } catch {
      toast.error("Không thể sao chép tự động. Vui lòng chọn và copy thủ công.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Quản trị cấp quyền Giáo viên
          </h1>
          <p className="text-sm text-slate-600">
            Xét duyệt đơn mở Teacher Studio và phát hành mã mời Giáo viên kiểm soát
            số lượng Workspace.
          </p>
        </div>
      </div>

      {/* KPI Strip — single elevation, tabular numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Đơn chờ duyệt</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
            {counts.pending}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tự tạo 1 Workspace ngay khi duyệt
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Giáo viên đã duyệt</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
            {counts.approved}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {counts.rejected} đơn đã từ chối
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Mã mời đang mở</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
            {counts.activeCodes}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Tổng cộng {inviteCodes.length} mã đã phát hành
          </p>
        </div>
      </div>

      {/* Primary tab bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
        <div role="tablist" className="flex items-center gap-6">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "requests"}
            onClick={() => setActiveTab("requests")}
            className={cn(
              "inline-flex items-center gap-2 border-b-2 pb-3 text-sm font-medium transition-colors",
              activeTab === "requests"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-900"
            )}
          >
            <UserCheck className="h-4 w-4" />
            Đơn đăng ký Giáo viên
            <span className="tabular-nums text-xs text-slate-400">
              ({counts.pending})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "invites"}
            onClick={() => setActiveTab("invites")}
            className={cn(
              "inline-flex items-center gap-2 border-b-2 pb-3 text-sm font-medium transition-colors",
              activeTab === "invites"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-900"
            )}
          >
            <KeyRound className="h-4 w-4" />
            Mã mời Giáo viên
            <span className="tabular-nums text-xs text-slate-400">
              ({inviteCodes.length})
            </span>
          </button>
        </div>
      </div>

      {/* TAB 1: TEACHER REQUESTS */}
      {activeTab === "requests" && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 self-start">
              {(
                [
                  { id: "pending", label: "Chờ duyệt", count: counts.pending },
                  { id: "approved", label: "Đã duyệt", count: counts.approved },
                  { id: "rejected", label: "Từ chối", count: counts.rejected },
                  { id: "all", label: "Tất cả", count: requests.length },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRequestFilter(tab.id)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-xs font-medium transition-colors tabular-nums",
                    requestFilter === tab.id
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  {tab.label} ({tab.count})
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo tên, email hoặc slug..."
                className="h-9 bg-white pl-9 text-sm"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            {filteredRequests.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500">
                Không có đơn đăng ký nào phù hợp với bộ lọc hiện tại.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredRequests.map((item) => {
                  const isItemBusy = busyId === item.id;
                  const subjectLabel =
                    SUBJECT_PRESETS[item.default_subject]?.label ??
                    item.default_subject;

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 sm:p-5"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-semibold text-slate-900">
                            {item.applicant_name}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-sm text-slate-500">
                            {item.applicant_email}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={cn(
                              "text-xs font-medium",
                              item.status === "pending" && "text-amber-700",
                              item.status === "approved" && "text-emerald-700",
                              item.status === "rejected" && "text-rose-700"
                            )}
                          >
                            {item.status === "pending"
                              ? "Chờ duyệt"
                              : item.status === "approved"
                                ? "Đã duyệt"
                                : "Đã từ chối"}
                          </span>
                        </div>

                        <p className="text-sm text-slate-700">
                          Workspace:{" "}
                          <span className="font-medium text-slate-900">
                            {item.workspace_name}
                          </span>{" "}
                          <span className="font-mono text-xs text-slate-500">
                            /{item.workspace_slug}
                          </span>
                          <span className="mx-2 text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-600">{subjectLabel}</span>
                          <span className="mx-2 text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs tabular-nums text-slate-500">
                            Gửi lúc {formatDateTime(item.created_at)}
                          </span>
                        </p>

                        {item.bio && (
                          <p className="text-sm text-slate-600 leading-relaxed">
                            {item.bio}
                          </p>
                        )}

                        {item.admin_note && (
                          <p className="text-xs text-slate-500">
                            Ghi chú quản trị: {item.admin_note}
                          </p>
                        )}
                      </div>

                      {item.status === "pending" ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            type="button"
                            size="sm"
                            disabled={isItemBusy}
                            onClick={() => handleApprove(item)}
                            className="min-h-9 bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            {isItemBusy ? (
                              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                            ) : (
                              <CheckCircle2 className="mr-1.5 h-4 w-4" />
                            )}
                            Duyệt &amp; Tạo Workspace
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isItemBusy}
                            onClick={() => {
                              setRejectTarget(item);
                              setRejectNote("");
                            }}
                            className="min-h-9 border-slate-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <XCircle className="mr-1.5 h-4 w-4" />
                            Từ chối
                          </Button>
                        </div>
                      ) : (
                        <div className="text-xs tabular-nums text-slate-400 shrink-0">
                          Xử lý: {formatDateTime(item.reviewed_at)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 2: INVITE CODES */}
      {activeTab === "invites" && (
        <section className="space-y-5">
          <form
            onSubmit={handleCreateCode}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold text-slate-900">
                Tạo Mã mời Giáo viên mới
              </h2>
              <p className="text-xs text-slate-500">
                Giáo viên nhập mã này tại mục Đăng ký làm Giáo viên sẽ được tự tạo
                ngay 1 Workspace và mở Teacher Studio.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="invite-custom-code" className="text-xs">
                  Mã mời (tùy chọn)
                </Label>
                <Input
                  id="invite-custom-code"
                  value={customCode}
                  onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                  placeholder="Để trống tự sinh GV-..."
                  maxLength={32}
                  disabled={isCreatingCode}
                  className="h-9 font-mono uppercase text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="invite-note" className="text-xs">
                  Ghi chú cấp mã
                </Label>
                <Input
                  id="invite-note"
                  value={codeNote}
                  onChange={(e) => setCodeNote(e.target.value)}
                  placeholder="VD: Cấp cho cô Minh Anh"
                  maxLength={200}
                  disabled={isCreatingCode}
                  className="h-9 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="invite-max-uses" className="text-xs">
                  Số lượt dùng tối đa
                </Label>
                <Input
                  id="invite-max-uses"
                  type="number"
                  min={1}
                  max={100}
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  disabled={isCreatingCode}
                  className="h-9 tabular-nums text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="invite-expires" className="text-xs">
                  Hết hạn (tùy chọn)
                </Label>
                <Input
                  id="invite-expires"
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  disabled={isCreatingCode}
                  className="h-9 tabular-nums text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={isCreatingCode}
                className="min-h-9 bg-slate-900 text-white hover:bg-slate-800"
              >
                {isCreatingCode ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-1.5 h-4 w-4" />
                )}
                Tạo mã mời
              </Button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            {inviteCodes.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500">
                Chưa có mã mời Giáo viên nào được tạo.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="px-4 py-3">Mã mời</th>
                      <th className="px-4 py-3">Ghi chú</th>
                      <th className="px-4 py-3">Lượt dùng</th>
                      <th className="px-4 py-3">Hạn dùng</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inviteCodes.map((item) => {
                      const status = getInviteCodeStatus(item);
                      const isItemBusy = busyId === item.id;
                      const isCopied = copiedId === item.id;

                      return (
                        <tr key={item.id} className="hover:bg-slate-50/50">
                          <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                            {item.code}
                          </td>
                          <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                            {item.note || "—"}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-slate-700 whitespace-nowrap">
                            {item.used_count} / {item.max_uses}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-xs text-slate-500 whitespace-nowrap">
                            {item.expires_at
                              ? formatDateTime(item.expires_at)
                              : "Không giới hạn"}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={cn("text-xs font-medium", status.tone)}
                            >
                              {status.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleCopyCode(item)}
                                className="h-8 px-2.5 text-xs"
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="mr-1 h-3.5 w-3.5 text-emerald-600" />
                                    Đã chép
                                  </>
                                ) : (
                                  <>
                                    <Copy className="mr-1 h-3.5 w-3.5" />
                                    Sao chép
                                  </>
                                )}
                              </Button>

                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={isItemBusy}
                                onClick={() => handleToggleCode(item)}
                                className="h-8 px-2.5 text-xs text-slate-600 hover:text-slate-900"
                              >
                                {isItemBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : item.is_active ? (
                                  <>
                                    <PauseCircle className="mr-1 h-3.5 w-3.5" />
                                    Tắt
                                  </>
                                ) : (
                                  <>
                                    <PlayCircle className="mr-1 h-3.5 w-3.5" />
                                    Mở lại
                                  </>
                                )}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Reject Reason Dialog */}
      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open && !isRejecting) {
            setRejectTarget(null);
            setRejectNote("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Từ chối đơn đăng ký Giáo viên</DialogTitle>
            <DialogDescription>
              {rejectTarget
                ? `Từ chối yêu cầu mở Workspace "${rejectTarget.workspace_name}" của ${rejectTarget.applicant_name}. Học viên vẫn có thể gửi lại đơn sau.`
                : ""}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmReject} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reject-admin-note">Lý do từ chối (tùy chọn)</Label>
              <Textarea
                id="reject-admin-note"
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                rows={3}
                maxLength={500}
                placeholder="Ví dụ: Vui lòng bổ sung thông tin môn dạy hoặc liên hệ quản trị viên."
                disabled={isRejecting}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isRejecting}
                onClick={() => {
                  setRejectTarget(null);
                  setRejectNote("");
                }}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={isRejecting}
                className="bg-rose-600 text-white hover:bg-rose-700"
              >
                {isRejecting ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    Đang xử lý...
                  </>
                ) : (
                  "Xác nhận từ chối"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
