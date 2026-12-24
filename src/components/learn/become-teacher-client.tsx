"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  Send,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { SUBJECT_OPTIONS, SUBJECT_PRESETS } from "@/lib/constants/subjects";
import type { SubjectType } from "@/lib/schemas/contracts";
import { toWorkspaceSlug } from "@/lib/utils/slug";
import {
  redeemTeacherInviteCodeAction,
  submitTeacherRequestAction,
} from "@/lib/actions/teacher-access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export interface LatestTeacherRequest {
  id: string;
  workspace_name: string;
  workspace_slug: string;
  default_subject: SubjectType;
  bio: string | null;
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
}

interface BecomeTeacherClientProps {
  userName: string;
  latestRequest: LatestTeacherRequest | null;
  migrationPending?: boolean;
}

type Mode = "request" | "invite";

function formatDateTime(iso: string): string {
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

export function BecomeTeacherClient({
  userName,
  latestRequest,
  migrationPending = false,
}: BecomeTeacherClientProps) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("request");
  const [isPending, startTransition] = useTransition();

  const defaultWorkspaceName = `Lớp của ${userName}`;
  const [workspaceName, setWorkspaceName] = useState(
    latestRequest?.workspace_name || defaultWorkspaceName
  );
  const [workspaceSlug, setWorkspaceSlug] = useState(
    latestRequest?.workspace_slug || toWorkspaceSlug(defaultWorkspaceName)
  );
  const [slugTouched, setSlugTouched] = useState(Boolean(latestRequest?.workspace_slug));
  const [defaultSubject, setDefaultSubject] = useState<SubjectType>(
    latestRequest?.default_subject || "japanese"
  );
  const [bio, setBio] = useState(latestRequest?.bio || "");
  const [inviteCode, setInviteCode] = useState("");
  const [submittedPending, setSubmittedPending] = useState(
    latestRequest?.status === "pending"
  );

  function handleWorkspaceNameChange(value: string) {
    setWorkspaceName(value);
    if (!slugTouched) {
      setWorkspaceSlug(toWorkspaceSlug(value));
    }
  }

  function handleSubmitRequest(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await submitTeacherRequestAction({
        workspace_name: workspaceName,
        workspace_slug: workspaceSlug,
        default_subject: defaultSubject,
        bio,
      });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success("Đã gửi đơn đăng ký làm Giáo viên!");
      setSubmittedPending(true);
      router.refresh();
    });
  }

  function handleRedeemInvite(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await redeemTeacherInviteCodeAction({
        code: inviteCode,
        workspace_name: workspaceName,
        workspace_slug: workspaceSlug,
        default_subject: defaultSubject,
        bio,
      });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success("Đã kích hoạt quyền Giáo viên và tạo Workspace thành công!");
      router.replace("/studio");
      router.refresh();
    });
  }

  const activeSubjectPreset = SUBJECT_PRESETS[defaultSubject];
  const hasPendingRequest = submittedPending || latestRequest?.status === "pending";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/learn"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại trang học tập
        </Link>
      </div>

      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Đăng ký làm Giáo viên
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Mặc định mỗi tài khoản là Học sinh. Bạn có thể gửi đơn chờ quản trị viên
          xét duyệt hoặc nhập Mã mời Giáo viên để mở ngay 1 Workspace riêng.
        </p>
      </div>

      {migrationPending && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-medium">Hệ thống đang chờ cập nhật cơ sở dữ liệu</p>
            <p className="mt-0.5 text-amber-700 dark:text-amber-300">
              Quản trị viên cần chạy SQL Migration 010 trên Supabase trước khi tiếp
              nhận đơn đăng ký hoặc mã mời Giáo viên.
            </p>
          </div>
        </div>
      )}

      {/* Segmented mode switcher */}
      <div
        role="tablist"
        aria-label="Phương thức kích hoạt quyền Giáo viên"
        className="grid grid-cols-2 rounded-xl border border-border bg-muted/80 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "request"}
          onClick={() => setMode("request")}
          className={cn(
            "flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors",
            mode === "request"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Send className="h-4 w-4" />
          Gửi đơn duyệt
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "invite"}
          onClick={() => setMode("invite")}
          className={cn(
            "flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors",
            mode === "invite"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <KeyRound className="h-4 w-4" />
          Nhập Mã mời
        </button>
      </div>

      {/* Mode 1: Submit Request */}
      {mode === "request" && hasPendingRequest ? (
        <section className="rounded-xl border border-border bg-card p-6 space-y-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
              <Clock className="h-5 w-5" />
            </span>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">
                Đơn đăng ký đang chờ phê duyệt
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Quản trị viên sẽ xem xét thông tin của bạn. Khi được duyệt, hệ thống
                tự tạo sẵn 1 Workspace và mở Teacher Studio trong menu tài khoản.
              </p>
            </div>
          </div>

          <dl className="divide-y divide-border/70 rounded-lg border border-border bg-muted/40 text-sm">
            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
              <dt className="text-muted-foreground">Không gian dạy học</dt>
              <dd className="font-medium text-foreground text-right">
                {latestRequest?.workspace_name || workspaceName}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
              <dt className="text-muted-foreground">Đường dẫn (slug)</dt>
              <dd className="font-mono text-xs text-foreground">
                /{latestRequest?.workspace_slug || workspaceSlug}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
              <dt className="text-muted-foreground">Môn giảng dạy</dt>
              <dd className="font-medium text-foreground">
                {SUBJECT_PRESETS[latestRequest?.default_subject || defaultSubject].label}
              </dd>
            </div>
            {latestRequest?.created_at && (
              <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                <dt className="text-muted-foreground">Thời gian gửi</dt>
                <dd className="tabular-nums text-foreground/90">
                  {formatDateTime(latestRequest.created_at)}
                </dd>
              </div>
            )}
          </dl>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 text-sm">
            <p className="text-muted-foreground">
              Đã nhận được Mã mời Giáo viên từ quản trị viên?
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMode("invite")}
              className="min-h-10 shrink-0"
            >
              <KeyRound className="mr-1.5 h-4 w-4" />
              Kích hoạt bằng Mã mời
            </Button>
          </div>
        </section>
      ) : (
        <section className="rounded-xl border border-border bg-card p-6 space-y-5">
          {mode === "request" && latestRequest?.status === "rejected" && (
            <div className="flex items-start gap-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-800 dark:text-rose-300">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div className="space-y-0.5">
                <p className="font-medium">
                  Đơn đăng ký trước đó chưa được phê duyệt
                </p>
                {latestRequest.admin_note && (
                  <p className="text-rose-700 dark:text-rose-300">Lý do: {latestRequest.admin_note}</p>
                )}
                <p className="text-rose-700 dark:text-rose-300">
                  Bạn có thể cập nhật lại thông tin và gửi đơn mới bên dưới.
                </p>
              </div>
            </div>
          )}

          <form
            onSubmit={mode === "invite" ? handleRedeemInvite : handleSubmitRequest}
            className="space-y-5"
          >
            {mode === "invite" && (
              <div className="space-y-1.5">
                <Label htmlFor="teacher-invite-code">Mã mời Giáo viên</Label>
                <Input
                  id="teacher-invite-code"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="Ví dụ: GV-7K9M2P"
                  required
                  minLength={6}
                  maxLength={32}
                  disabled={isPending || migrationPending}
                  className="min-h-11 font-mono uppercase tracking-wider"
                />
                <p className="text-xs text-muted-foreground">
                  Nhập mã do quản trị viên cấp để tự động tạo Workspace và mở Teacher
                  Studio ngay lập tức.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="teacher-ws-name">Tên không gian dạy học</Label>
                <Input
                  id="teacher-ws-name"
                  value={workspaceName}
                  onChange={(e) => handleWorkspaceNameChange(e.target.value)}
                  placeholder="Lớp Tiếng Nhật Sensei Lan"
                  required
                  minLength={2}
                  maxLength={100}
                  disabled={isPending || migrationPending}
                  className="min-h-11"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="teacher-ws-slug">Đường dẫn (slug)</Label>
                <div className="flex items-center">
                  <span className="inline-flex min-h-11 items-center rounded-l-md border border-r-0 border-border bg-muted/50 px-2.5 text-xs font-mono text-muted-foreground">
                    /
                  </span>
                  <Input
                    id="teacher-ws-slug"
                    value={workspaceSlug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setWorkspaceSlug(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9-]/g, "")
                      );
                    }}
                    placeholder="lop-sensei-lan"
                    required
                    minLength={2}
                    maxLength={60}
                    disabled={isPending || migrationPending}
                    className="min-h-11 rounded-l-none font-mono text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Môn giảng dạy chính</Label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {SUBJECT_OPTIONS.map((option) => {
                  const selected = defaultSubject === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      disabled={isPending || migrationPending}
                      onClick={() => setDefaultSubject(option.value)}
                      className={cn(
                        "flex flex-col items-start rounded-lg border p-3 text-left transition-colors",
                        selected
                          ? "border-indigo-600 bg-indigo-500/10"
                          : "border-border bg-card hover:border-slate-300"
                      )}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {option.label}
                        </span>
                        {selected && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-indigo-600" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                        {option.description}
                      </p>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">
                Nhãn kỹ năng mặc định:{" "}
                <span className="font-medium text-foreground/90">
                  {activeSubjectPreset.skillTags.join(" · ")}
                </span>
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="teacher-ws-bio">
                Giới thiệu ngắn{" "}
                <span className="font-normal text-muted-foreground/80">
                  (môn dạy, đối tượng học viên hoặc mục đích sử dụng)
                </span>
              </Label>
              <Textarea
                id="teacher-ws-bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                maxLength={500}
                disabled={isPending || migrationPending}
                placeholder="Ví dụ: Giáo viên luyện thi JLPT N5–N3 cho học viên đi làm, khoảng 30 học viên/kỳ."
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3 border-t border-border/70 pt-4">
              <Button
                type="submit"
                disabled={isPending || migrationPending}
                className="min-h-11 bg-indigo-600 px-5 text-white hover:bg-indigo-700"
              >
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {mode === "invite" ? "Đang kích hoạt..." : "Đang gửi đơn..."}
                  </>
                ) : mode === "invite" ? (
                  <>
                    <KeyRound className="mr-2 h-4 w-4" />
                    Kích hoạt &amp; Mở Teacher Studio
                  </>
                ) : (
                  <>
                    <Send className="mr-2 h-4 w-4" />
                    Gửi đơn đăng ký Giáo viên
                  </>
                )}
              </Button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
