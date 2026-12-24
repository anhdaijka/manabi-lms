"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Ban,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Music,
  Pencil,
  Plus,
  Presentation,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { signOutAction } from "@/lib/actions/auth";
import {
  approveTeacherRequestAction,
  createTeacherInviteCodeAction,
  deleteTeacherInviteCodeAction,
  rejectTeacherRequestAction,
  toggleTeacherInviteCodeAction,
} from "@/lib/actions/teacher-access";
import {
  createStudyAudioPresetAction,
  deleteStudyAudioPresetAction,
  toggleStudyAudioPresetAction,
} from "@/lib/actions/study-audio";
import {
  adminDeleteClassroomAction,
  adminDeleteCourseAction,
  adminDeleteUserProfileAction,
  adminDeleteWorkspaceAction,
  adminSetClassroomActiveAction,
  adminSetUserSuspendedAction,
} from "@/lib/actions/admin-management";
import { MASCOT_MAP, type MascotId } from "@/lib/constants/mascots";
import type {
  SubjectType,
  SystemRole,
  WorkspaceRole,
} from "@/lib/schemas/contracts";
import { PixelLogo } from "@/components/shared/pixel-logo";
import { PixelFlag } from "@/components/shared/pixel-flag";
import { ThemeQuickToggle } from "@/components/atmosphere/theme-quick-toggle";
import {
  AdminAnalyticsCharts,
  type DailyGrowthPoint,
  type LanguageDistributionPoint,
} from "@/components/admin/admin-analytics-charts";
import {
  ClassroomCrudModal,
  ConfirmDeleteModal,
  CourseCrudModal,
  EditInviteCodeModal,
  EditStudyAudioModal,
  EditUserModal,
  WorkspaceCrudModal,
  WorkspaceMembersModal,
} from "@/components/admin/admin-crud-modals";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export interface AdminTeacherRequestItem {
  id: string;
  user_id: string;
  applicant_name: string;
  applicant_email: string;
  workspace_name: string;
  workspace_slug: string;
  default_subject: string;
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

export interface AdminStudyAudioItem {
  id: string;
  title: string;
  provider: "youtube" | "spotify" | "soundcloud";
  source_url: string;
  embed_url: string;
  mood_tag: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface AdminUserItem {
  id: string;
  email: string;
  full_name: string;
  system_role: SystemRole;
  is_platform_admin: boolean;
  is_suspended: boolean;
  suspended_reason: string | null;
  has_workspace: boolean;
  xp_total: number;
  selected_pet_id: string;
  created_at: string;
}

export interface AdminWorkspaceMemberItem {
  user_id: string;
  full_name: string;
  email: string;
  role: WorkspaceRole;
}

export interface AdminWorkspaceItem {
  id: string;
  name: string;
  slug: string;
  default_subject: SubjectType;
  owner_id: string;
  bio: string | null;
  owner_name: string;
  owner_email: string;
  course_count: number;
  members: AdminWorkspaceMemberItem[];
  created_at: string;
}

export interface AdminCourseItem {
  id: string;
  workspace_id: string;
  title: string;
  subject_type: SubjectType;
  level_tag: string | null;
  description: string | null;
  is_archived: boolean;
  workspace_name: string;
  classroom_count: number;
  created_at: string;
}

export interface AdminClassroomItem {
  id: string;
  course_id: string;
  name: string;
  invite_code: string;
  course_title: string;
  workspace_name: string;
  subject_type: SubjectType;
  require_approval: boolean;
  is_active: boolean;
  student_count: number;
  created_at: string;
}

export interface AdminAuditLogItem {
  id: string;
  actor_name: string;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string | null;
  summary: string;
  created_at: string;
}

interface AdminConsoleClientProps {
  currentAdminId: string;
  currentAdminLabel: string;
  requests: AdminTeacherRequestItem[];
  inviteCodes: AdminInviteCodeItem[];
  audioPresets: AdminStudyAudioItem[];
  audioMigrationMissing: boolean;
  users: AdminUserItem[];
  workspaces: AdminWorkspaceItem[];
  courses: AdminCourseItem[];
  classrooms: AdminClassroomItem[];
  auditLogs: AdminAuditLogItem[];
  totalSubmissions: number;
  growthSeries: DailyGrowthPoint[];
  languageDistribution: LanguageDistributionPoint[];
  migration012Missing: boolean;
  migration013Missing: boolean;
}

type AdminSectionId =
  | "overview"
  | "users"
  | "academics"
  | "teachers"
  | "audio"
  | "audit";

const SUBJECT_LABELS: Record<string, string> = {
  japanese: "Tiếng Nhật",
  english: "Tiếng Anh",
  chinese: "Tiếng Trung",
  korean: "Tiếng Hàn",
  general: "Tổng quát",
};

const ACTION_LABELS: Record<string, { label: string; tone: string }> = {
  grant_admin: {
    label: "Cấp quyền Admin",
    tone: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
  },
  revoke_admin: {
    label: "Gỡ quyền Admin",
    tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  update_user: {
    label: "Sửa tài khoản",
    tone: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  },
  delete_user: {
    label: "Xóa tài khoản",
    tone: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
  suspend_user: {
    label: "Khóa tài khoản",
    tone: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
  unsuspend_user: {
    label: "Mở khóa tài khoản",
    tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  create_workspace: {
    label: "Tạo Workspace",
    tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  update_workspace: {
    label: "Sửa Workspace",
    tone: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  },
  delete_workspace: {
    label: "Xóa Workspace",
    tone: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
  upsert_workspace_member: {
    label: "Cập nhật nhân sự WS",
    tone: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
  },
  remove_workspace_member: {
    label: "Gỡ nhân sự WS",
    tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  create_course: {
    label: "Tạo Khóa học",
    tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  update_course: {
    label: "Sửa Khóa học",
    tone: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  },
  delete_course: {
    label: "Xóa Khóa học",
    tone: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
  create_classroom: {
    label: "Tạo Lớp học",
    tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  update_classroom: {
    label: "Sửa Lớp học",
    tone: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  },
  delete_classroom: {
    label: "Xóa Lớp học",
    tone: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
  activate_classroom: {
    label: "Mở lớp học",
    tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  deactivate_classroom: {
    label: "Đóng lớp học",
    tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  approve_teacher: {
    label: "Duyệt Giáo viên",
    tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
};

function formatDate(iso: string | null): string {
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

export function AdminConsoleClient({
  currentAdminId,
  currentAdminLabel,
  requests,
  inviteCodes,
  audioPresets,
  audioMigrationMissing,
  users,
  workspaces,
  courses,
  classrooms,
  auditLogs,
  totalSubmissions,
  growthSeries,
  languageDistribution,
  migration012Missing,
  migration013Missing,
}: AdminConsoleClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [activeSection, setActiveSection] = useState<AdminSectionId>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Users search & filter + CRUD modals
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<
    "all" | "admin" | "teacher" | "student" | "suspended"
  >("all");
  const [suspendDialogUser, setSuspendDialogUser] =
    useState<AdminUserItem | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [editingUser, setEditingUser] = useState<AdminUserItem | null>(null);

  // Academics sub-tab + CRUD modals
  const [academicTab, setAcademicTab] = useState<
    "workspaces" | "courses" | "classrooms"
  >("classrooms");
  const [academicSearch, setAcademicSearch] = useState("");
  const [wsModalState, setWsModalState] = useState<
    { mode: "create" } | { mode: "edit"; item: AdminWorkspaceItem } | null
  >(null);
  const [wsMembersTargetId, setWsMembersTargetId] = useState<string | null>(
    null
  );
  const [courseModalState, setCourseModalState] = useState<
    { mode: "create" } | { mode: "edit"; item: AdminCourseItem } | null
  >(null);
  const [classroomModalState, setClassroomModalState] = useState<
    { mode: "create" } | { mode: "edit"; item: AdminClassroomItem } | null
  >(null);

  // Teachers requests & invite codes
  const [reviewingReq, setReviewingReq] = useState<{
    req: AdminTeacherRequestItem;
    action: "approve" | "reject";
  } | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newNote, setNewNote] = useState("");
  const [newMaxUses, setNewMaxUses] = useState("5");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingInviteCode, setEditingInviteCode] =
    useState<AdminInviteCodeItem | null>(null);

  // Audio presets form + edit modal
  const [audioTitle, setAudioTitle] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const [audioMood, setAudioMood] = useState("Lofi Chill");
  const [editingAudio, setEditingAudio] = useState<AdminStudyAudioItem | null>(
    null
  );

  // Unified destructive delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: "user"; item: AdminUserItem }
    | { kind: "workspace"; item: AdminWorkspaceItem }
    | { kind: "course"; item: AdminCourseItem }
    | { kind: "classroom"; item: AdminClassroomItem }
    | { kind: "invite_code"; item: AdminInviteCodeItem }
    | { kind: "audio"; item: AdminStudyAudioItem }
    | null
  >(null);

  const activeMembersWorkspace = useMemo(
    () =>
      wsMembersTargetId
        ? workspaces.find((w) => w.id === wsMembersTargetId) ?? null
        : null,
    [workspaces, wsMembersTargetId]
  );

  const pendingReqCount = useMemo(
    () => requests.filter((r) => r.status === "pending").length,
    [requests]
  );

  const activeClassroomCount = useMemo(
    () => classrooms.filter((c) => c.is_active).length,
    [classrooms]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter === "admin" && u.system_role !== "admin") return false;
      if (userRoleFilter === "teacher" && u.system_role !== "teacher")
        return false;
      if (userRoleFilter === "student" && u.system_role !== "student")
        return false;
      if (userRoleFilter === "suspended" && !u.is_suspended) return false;
      if (!q) return true;
      return (
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userRoleFilter]);

  const filteredWorkspaces = useMemo(() => {
    const q = academicSearch.trim().toLowerCase();
    if (!q) return workspaces;
    return workspaces.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        w.slug.toLowerCase().includes(q) ||
        w.owner_name.toLowerCase().includes(q)
    );
  }, [workspaces, academicSearch]);

  const filteredCourses = useMemo(() => {
    const q = academicSearch.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.workspace_name.toLowerCase().includes(q)
    );
  }, [courses, academicSearch]);

  const filteredClassrooms = useMemo(() => {
    const q = academicSearch.trim().toLowerCase();
    if (!q) return classrooms;
    return classrooms.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.invite_code.toLowerCase().includes(q) ||
        c.course_title.toLowerCase().includes(q) ||
        c.workspace_name.toLowerCase().includes(q)
    );
  }, [classrooms, academicSearch]);

  const NAV_ITEMS: {
    id: AdminSectionId;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    { id: "overview", label: "Tổng quan & Biểu đồ", icon: LayoutDashboard },
    { id: "users", label: "Người dùng & Phân quyền", icon: Users },
    { id: "academics", label: "Workspace · Khóa · Lớp", icon: Building2 },
    {
      id: "teachers",
      label: "Duyệt Giáo viên & Mã mời",
      icon: KeyRound,
      badge: pendingReqCount > 0 ? pendingReqCount : undefined,
    },
    { id: "audio", label: "Kênh Âm thanh Học tập", icon: Music },
    { id: "audit", label: "Nhật ký Hệ thống", icon: Activity },
  ];

  const activeNavMeta =
    NAV_ITEMS.find((n) => n.id === activeSection) ?? NAV_ITEMS[0];

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startTransition(async () => {
      if (target.kind === "user") {
        const res = await adminDeleteUserProfileAction(target.item.id);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(`Đã xóa tài khoản ${target.item.full_name || target.item.email}`);
      } else if (target.kind === "workspace") {
        const res = await adminDeleteWorkspaceAction(target.item.id);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(`Đã xóa Workspace "${target.item.name}"`);
      } else if (target.kind === "course") {
        const res = await adminDeleteCourseAction(target.item.id);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(`Đã xóa khóa học "${target.item.title}"`);
      } else if (target.kind === "classroom") {
        const res = await adminDeleteClassroomAction(target.item.id);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(`Đã xóa lớp học "${target.item.name}"`);
      } else if (target.kind === "invite_code") {
        const res = await deleteTeacherInviteCodeAction(target.item.id);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(`Đã xóa mã mời ${target.item.code}`);
      } else if (target.kind === "audio") {
        const res = await deleteStudyAudioPresetAction({ id: target.item.id });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(`Đã xóa kênh "${target.item.title}"`);
      }
      setDeleteTarget(null);
      router.refresh();
    });
  }

  function handleConfirmSuspend() {
    if (!suspendDialogUser) return;
    const target = suspendDialogUser;
    const willSuspend = !target.is_suspended;
    startTransition(async () => {
      const res = await adminSetUserSuspendedAction({
        targetUserId: target.id,
        isSuspended: willSuspend,
        reason: willSuspend ? suspendReason.trim() || undefined : undefined,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        willSuspend
          ? `Đã khóa tài khoản ${target.full_name || target.email}`
          : `Đã mở khóa tài khoản ${target.full_name || target.email}`
      );
      setSuspendDialogUser(null);
      setSuspendReason("");
      router.refresh();
    });
  }

  function handleToggleClassroom(cls: AdminClassroomItem) {
    startTransition(async () => {
      const res = await adminSetClassroomActiveAction({
        classroomId: cls.id,
        isActive: !cls.is_active,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        !cls.is_active
          ? `Đã mở hoạt động lớp "${cls.name}"`
          : `Đã tạm đóng lớp "${cls.name}"`
      );
      router.refresh();
    });
  }

  function handleReviewSubmit() {
    if (!reviewingReq) return;
    const { req, action } = reviewingReq;
    startTransition(async () => {
      const res =
        action === "approve"
          ? await approveTeacherRequestAction({
              requestId: req.id,
              adminNote: adminNote.trim() || undefined,
            })
          : await rejectTeacherRequestAction({
              requestId: req.id,
              adminNote: adminNote.trim() || undefined,
            });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        action === "approve"
          ? `Đã phê duyệt đơn Giáo viên cho ${req.applicant_name}!`
          : `Đã từ chối đơn đăng ký của ${req.applicant_name}.`
      );
      setReviewingReq(null);
      setAdminNote("");
      router.refresh();
    });
  }

  function handleCreateCode(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createTeacherInviteCodeAction({
        code: newCode.trim() || undefined,
        note: newNote.trim() || undefined,
        max_uses: Number(newMaxUses) || 1,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã tạo mã mời Giáo viên: ${res.data.code}`);
      setNewCode("");
      setNewNote("");
      setNewMaxUses("5");
      router.refresh();
    });
  }

  function handleToggleInvite(code: AdminInviteCodeItem) {
    startTransition(async () => {
      const res = await toggleTeacherInviteCodeAction({
        id: code.id,
        isActive: !code.is_active,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        !code.is_active ? "Đã kích hoạt lại mã mời." : "Đã tắt mã mời."
      );
      router.refresh();
    });
  }

  function handleCopyCode(id: string, text: string) {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success(`Đã sao chép mã ${text}`);
    window.setTimeout(() => setCopiedId(null), 1800);
  }

  function handleAddAudio(e: React.FormEvent) {
    e.preventDefault();
    if (!audioTitle.trim() || !audioUrl.trim()) {
      toast.error("Vui lòng nhập tên kênh nhạc và đường dẫn nhúng.");
      return;
    }
    startTransition(async () => {
      const res = await createStudyAudioPresetAction({
        title: audioTitle.trim(),
        source_url: audioUrl.trim(),
        mood_tag: audioMood.trim() || "Lofi Chill",
        sort_order: audioPresets.length,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Đã thêm kênh nhạc nền học tập!");
      setAudioTitle("");
      setAudioUrl("");
      router.refresh();
    });
  }

  function handleToggleAudio(item: AdminStudyAudioItem) {
    startTransition(async () => {
      const res = await toggleStudyAudioPresetAction({
        id: item.id,
        isActive: !item.is_active,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        !item.is_active ? "Đã bật hiển thị kênh nhạc." : "Đã ẩn kênh nhạc."
      );
      router.refresh();
    });
  }

  function renderSidebarBody(onSelect?: () => void) {
    return (
      <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
        {/* Brand */}
        <div className="flex items-center gap-3 border-b border-(--clay-border-tint) px-4 py-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent border-2 border-primary/25 shadow-(--clay-shadow-sm)">
            <PixelLogo size={24} />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-tight text-foreground">
              Manabi<span className="text-primary">Admin</span>
            </p>
            <p className="truncate text-[11px] font-medium text-muted-foreground">
              Trung tâm Điều hành
            </p>
          </div>
        </div>

        {/* Navigation Modules */}
        <nav className="flex-1 space-y-1.5 p-3 overflow-y-auto">
          <p className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Quản trị Hệ thống
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  onSelect?.();
                }}
                className={cn(
                  "flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-bold transition-all min-h-11",
                  active
                    ? "bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                    : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                )}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums",
                      active
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Portal Links & Account — Admin uses /admin & /studio only */}
        <div className="border-t border-sidebar-border p-3 space-y-2">
          <Link
            href="/studio"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "w-full justify-start gap-2 min-h-9"
            )}
          >
            <Presentation className="h-4 w-4 text-primary" />
            Teacher Studio
          </Link>
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-sidebar-border">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground">
                {currentAdminLabel}
              </p>
              <p className="text-[10px] text-primary font-medium">
                Platform Admin
              </p>
            </div>
            <form action={signOutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-rose-500"
                title="Đăng xuất"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent flex">
      {/* Desktop 256px Floating Clay Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-3 lg:left-3 rounded-3xl border-2 border-(--clay-border-tint) bg-sidebar/95 backdrop-blur-md shadow-(--clay-shadow) z-30 overflow-hidden">
        {renderSidebarBody()}
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col lg:pl-[17.5rem] min-w-0">
        {/* Sticky Floating Clay Topbar with Breadcrumb & Theme Toggle */}
        <header className="sticky top-2.5 z-20 mx-4 sm:mx-6 lg:mx-8 mt-2.5 flex h-14 items-center justify-between gap-3 rounded-2xl border-2 border-(--clay-border-tint) bg-card/92 backdrop-blur-md shadow-(--clay-shadow-sm) px-4 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <SheetTrigger
                render={
                  <button
                    type="button"
                    aria-label="Mở menu quản trị"
                    className={cn(
                      buttonVariants({ variant: "ghost", size: "icon" }),
                      "lg:hidden h-9 w-9 shrink-0"
                    )}
                  />
                }
              >
                <Menu className="h-5 w-5" />
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0">
                <SheetHeader className="sr-only">
                  <SheetTitle>Điều hướng Quản trị</SheetTitle>
                </SheetHeader>
                {renderSidebarBody(() => setMobileNavOpen(false))}
              </SheetContent>
            </Sheet>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-muted-foreground">
                Admin
              </span>
              <span className="hidden sm:inline text-border">/</span>
              <span className="truncate font-semibold text-foreground">
                {activeNavMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeQuickToggle />
            <Badge
              variant="secondary"
              className="hidden sm:inline-flex gap-1 font-mono text-[11px]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              Admin Mode
            </Badge>
          </div>
        </header>

        {/* Active Module Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {(migration012Missing || migration013Missing) && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-400/50 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">
                  Cần cập nhật SQL Migration mới nhất trên Supabase để kích hoạt toàn bộ Full CRUD & RBAC
                </p>
                <p className="text-xs opacity-90">
                  Hãy chạy file{" "}
                  <code className="rounded bg-background/60 px-1.5 py-0.5 font-mono">
                    docs/migrations/013_rbac_ownership_admin_crud_and_student_crm.sql
                  </code>{" "}
                  (và 012 nếu chưa chạy) trong Supabase SQL Editor.
                </p>
              </div>
            </div>
          )}

          {/* ================= MODULE 1: OVERVIEW & CHARTS ================= */}
          {activeSection === "overview" && (
            <div className="space-y-6">
              <h1 className="font-heading text-2xl font-black tracking-tight text-foreground">
                Tổng quan hệ thống
              </h1>

              {/* 6 Clean SaaS KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
                {[
                  {
                    label: "Người dùng",
                    value: users.length,
                    icon: Users,
                    onClick: () => setActiveSection("users"),
                  },
                  {
                    label: "Workspaces",
                    value: workspaces.length,
                    icon: Building2,
                    onClick: () => {
                      setAcademicTab("workspaces");
                      setActiveSection("academics");
                    },
                  },
                  {
                    label: "Khóa học",
                    value: courses.length,
                    icon: BookOpen,
                    onClick: () => {
                      setAcademicTab("courses");
                      setActiveSection("academics");
                    },
                  },
                  {
                    label: "Lớp hoạt động",
                    value: activeClassroomCount,
                    sub: `/ ${classrooms.length} tổng`,
                    icon: GraduationCap,
                    onClick: () => {
                      setAcademicTab("classrooms");
                      setActiveSection("academics");
                    },
                  },
                  {
                    label: "Đơn GV chờ duyệt",
                    value: pendingReqCount,
                    highlight: pendingReqCount > 0,
                    icon: UserCheck,
                    onClick: () => setActiveSection("teachers"),
                  },
                  {
                    label: "Tổng bài nộp",
                    value: totalSubmissions,
                    icon: CheckCircle2,
                    onClick: undefined,
                  },
                ].map((kpi) => {
                  const Icon = kpi.icon;
                  return (
                    <button
                      key={kpi.label}
                      type="button"
                      onClick={kpi.onClick}
                      disabled={!kpi.onClick}
                      className={cn(
                        kpi.onClick ? "clay-card-interactive cursor-pointer" : "clay-card",
                        "p-4 text-left transition-all",
                        kpi.highlight && "border-amber-500/70 bg-amber-500/10"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">
                          {kpi.label}
                        </span>
                        <Icon className="h-4 w-4 text-primary" />
                      </div>
                      <p className="mt-2 text-2xl font-bold text-foreground tabular-nums">
                        {kpi.value.toLocaleString("vi-VN")}
                        {kpi.sub && (
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            {kpi.sub}
                          </span>
                        )}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Charts */}
              <AdminAnalyticsCharts
                growthSeries={growthSeries}
                languageDistribution={languageDistribution}
              />

              {/* Recent Audit Logs Preview */}
              <div className="clay-card p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Activity className="h-4 w-4 text-primary" />
                    Hoạt động Quản trị Gần đây
                  </h3>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveSection("audit")}
                  >
                    Xem tất cả
                  </Button>
                </div>

                {auditLogs.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4">
                    Chưa có bản ghi nhật ký nào. Các thao tác phân quyền, khóa
                    tài khoản hoặc đóng/mở lớp sẽ được tự động lưu tại đây.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {auditLogs.slice(0, 5).map((log) => {
                      const meta = ACTION_LABELS[log.action] ?? {
                        label: log.action,
                        tone: "bg-muted text-foreground border-border",
                      };
                      return (
                        <div
                          key={log.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={cn(
                                "rounded-md border px-2 py-0.5 font-semibold shrink-0",
                                meta.tone
                              )}
                            >
                              {meta.label}
                            </span>
                            <span className="truncate text-foreground">
                              {log.summary}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
                            {log.actor_name} · {formatDate(log.created_at)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= MODULE 2: USERS & RBAC ================= */}
          {activeSection === "users" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-foreground">
                    Quản lý Người dùng & Phân quyền
                  </h1>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Tổng cộng {users.length} tài khoản · Cấp/gỡ quyền Admin và
                    tạm khóa tài khoản vi phạm an toàn.
                  </p>
                </div>
              </div>

              {/* Filter Toolbar */}
              <div className="flex flex-wrap items-center gap-3 clay-card p-3.5">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Tìm theo tên hoặc email..."
                    className="pl-9 h-9"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "all", label: "Tất cả" },
                      { id: "admin", label: "Admin" },
                      { id: "teacher", label: "Giáo viên" },
                      { id: "student", label: "Học viên" },
                      { id: "suspended", label: "Đã khóa" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setUserRoleFilter(f.id)}
                      className={cn(
                        "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                        userRoleFilter === f.id
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Users Table */}
              <div className="overflow-hidden clay-card">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-muted/50 text-xs font-semibold text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">Tài khoản</th>
                        <th className="px-4 py-3">Vai trò</th>
                        <th className="px-4 py-3">XP / Linh vật</th>
                        <th className="px-4 py-3">Trạng thái</th>
                        <th className="px-4 py-3">Ngày tạo</th>
                        <th className="px-4 py-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredUsers.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-4 py-10 text-center text-xs text-muted-foreground"
                          >
                            Không tìm thấy tài khoản nào khớp bộ lọc.
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map((u) => {
                          const isSelf = u.id === currentAdminId;
                          const petMeta =
                            MASCOT_MAP[u.selected_pet_id as MascotId] ??
                            MASCOT_MAP.mochi;
                          return (
                            <tr
                              key={u.id}
                              className="hover:bg-muted/35 transition-colors"
                            >
                              <td className="px-4 py-3">
                                <p className="font-semibold text-foreground">
                                  {u.full_name || "Chưa đặt tên"}
                                  {isSelf && (
                                    <span className="ml-1.5 rounded bg-accent px-1.5 py-0.5 text-[10px] font-bold text-primary">
                                      Bạn
                                    </span>
                                  )}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {u.email}
                                </p>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap gap-1">
                                  {u.system_role === "admin" && (
                                    <Badge className="bg-indigo-600 text-white hover:bg-indigo-600 text-[11px]">
                                      Admin
                                    </Badge>
                                  )}
                                  {u.system_role === "teacher" && (
                                    <Badge
                                      variant="secondary"
                                      className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px]"
                                    >
                                      Giáo viên
                                    </Badge>
                                  )}
                                  {u.system_role === "student" && (
                                    <Badge
                                      variant="outline"
                                      className="text-[11px]"
                                    >
                                      Học viên
                                    </Badge>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-xs">
                                <p className="font-mono font-semibold text-foreground tabular-nums">
                                  {u.xp_total.toLocaleString("vi-VN")} XP
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  {petMeta.name}
                                </p>
                              </td>
                              <td className="px-4 py-3">
                                {u.is_suspended ? (
                                  <div>
                                    <Badge
                                      variant="destructive"
                                      className="text-[11px]"
                                    >
                                      Đã khóa
                                    </Badge>
                                    {u.suspended_reason && (
                                      <p className="mt-0.5 max-w-[160px] truncate text-[11px] text-muted-foreground">
                                        {u.suspended_reason}
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  <Badge
                                    variant="outline"
                                    className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px]"
                                  >
                                    Hoạt động
                                  </Badge>
                                )}
                              </td>
                              <td className="px-4 py-3 text-xs text-muted-foreground font-mono tabular-nums whitespace-nowrap">
                                {formatDate(u.created_at)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={isPending}
                                    onClick={() => setEditingUser(u)}
                                    className="h-8 text-xs gap-1"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                    Sửa
                                  </Button>
                                  <Button
                                    type="button"
                                    variant={
                                      u.is_suspended ? "secondary" : "outline"
                                    }
                                    size="sm"
                                    disabled={isPending || isSelf}
                                    onClick={() => {
                                      setSuspendDialogUser(u);
                                      setSuspendReason(u.suspended_reason ?? "");
                                    }}
                                    className={cn(
                                      "h-8 text-xs gap-1",
                                      !u.is_suspended &&
                                        "text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
                                    )}
                                  >
                                    {u.is_suspended ? (
                                      <>
                                        <Unlock className="h-3.5 w-3.5" />
                                        Mở
                                      </>
                                    ) : (
                                      <>
                                        <Ban className="h-3.5 w-3.5" />
                                        Khóa
                                      </>
                                    )}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    disabled={isPending || isSelf}
                                    onClick={() =>
                                      setDeleteTarget({ kind: "user", item: u })
                                    }
                                    className="h-8 w-8 text-muted-foreground hover:text-rose-500"
                                    title="Xóa hồ sơ tài khoản"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= MODULE 3: WORKSPACES, COURSES, CLASSROOMS ================= */}
          {activeSection === "academics" && (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl font-bold text-foreground">
                  Quản lý Workspace · Khóa học · Lớp học
                </h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Toàn cảnh tài nguyên giảng dạy trên hệ thống và công tắc mở /
                  tạm đóng lớp học.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 clay-card p-3.5">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      {
                        id: "classrooms",
                        label: `Lớp học (${classrooms.length})`,
                      },
                      {
                        id: "courses",
                        label: `Khóa học (${courses.length})`,
                      },
                      {
                        id: "workspaces",
                        label: `Workspaces (${workspaces.length})`,
                      },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setAcademicTab(t.id)}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                        academicTab === t.id
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-56">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={academicSearch}
                      onChange={(e) => setAcademicSearch(e.target.value)}
                      placeholder="Lọc nhanh..."
                      className="pl-9 h-9"
                    />
                  </div>
                  {academicTab === "classrooms" && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={courses.length === 0}
                      onClick={() => setClassroomModalState({ mode: "create" })}
                      className="h-9 gap-1.5 shrink-0"
                    >
                      <Plus className="h-4 w-4" />
                      Tạo Lớp học
                    </Button>
                  )}
                  {academicTab === "courses" && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={workspaces.length === 0}
                      onClick={() => setCourseModalState({ mode: "create" })}
                      className="h-9 gap-1.5 shrink-0"
                    >
                      <Plus className="h-4 w-4" />
                      Tạo Khóa học
                    </Button>
                  )}
                  {academicTab === "workspaces" && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setWsModalState({ mode: "create" })}
                      className="h-9 gap-1.5 shrink-0"
                    >
                      <Plus className="h-4 w-4" />
                      Tạo Workspace
                    </Button>
                  )}
                </div>
              </div>

              {/* Classrooms Table */}
              {academicTab === "classrooms" && (
                <div className="overflow-hidden clay-card">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-border bg-muted/50 text-xs font-semibold text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3">Lớp học</th>
                          <th className="px-4 py-3">Mã lớp</th>
                          <th className="px-4 py-3">Khóa học / Workspace</th>
                          <th className="px-4 py-3">Học viên</th>
                          <th className="px-4 py-3">Trạng thái</th>
                          <th className="px-4 py-3 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredClassrooms.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-4 py-10 text-center text-xs text-muted-foreground"
                            >
                              Chưa có lớp học nào.
                            </td>
                          </tr>
                        ) : (
                          filteredClassrooms.map((cls) => (
                            <tr
                              key={cls.id}
                              className="hover:bg-muted/35 transition-colors"
                            >
                              <td className="px-4 py-3 font-semibold text-foreground">
                                <span className="inline-flex items-center gap-2">
                                  <PixelFlag
                                    subject={cls.subject_type}
                                    size="sm"
                                  />
                                  {cls.name}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <code className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                                  {cls.invite_code}
                                </code>
                              </td>
                              <td className="px-4 py-3 text-xs">
                                <p className="font-medium text-foreground">
                                  {cls.course_title}
                                </p>
                                <p className="text-muted-foreground">
                                  {cls.workspace_name}
                                </p>
                              </td>
                              <td className="px-4 py-3 font-mono text-xs font-semibold tabular-nums text-foreground">
                                {cls.student_count}
                              </td>
                              <td className="px-4 py-3">
                                {cls.is_active ? (
                                  <Badge
                                    variant="outline"
                                    className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px]"
                                  >
                                    Đang mở
                                  </Badge>
                                ) : (
                                  <Badge
                                    variant="secondary"
                                    className="text-[11px]"
                                  >
                                    Tạm đóng
                                  </Badge>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={isPending}
                                    onClick={() =>
                                      setClassroomModalState({
                                        mode: "edit",
                                        item: cls,
                                      })
                                    }
                                    className="h-8 text-xs gap-1"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                    Sửa
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={isPending}
                                    onClick={() => handleToggleClassroom(cls)}
                                    className="h-8 text-xs gap-1"
                                  >
                                    {cls.is_active ? (
                                      <>
                                        <Lock className="h-3.5 w-3.5" />
                                        Đóng
                                      </>
                                    ) : (
                                      <>
                                        <Unlock className="h-3.5 w-3.5" />
                                        Mở
                                      </>
                                    )}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    disabled={isPending}
                                    onClick={() =>
                                      setDeleteTarget({
                                        kind: "classroom",
                                        item: cls,
                                      })
                                    }
                                    className="h-8 w-8 text-muted-foreground hover:text-rose-500"
                                    title="Xóa lớp học"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Courses Table */}
              {academicTab === "courses" && (
                <div className="overflow-hidden clay-card">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-border bg-muted/50 text-xs font-semibold text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3">Khóa học</th>
                          <th className="px-4 py-3">Ngôn ngữ</th>
                          <th className="px-4 py-3">Workspace</th>
                          <th className="px-4 py-3">Số lớp</th>
                          <th className="px-4 py-3">Ngày tạo</th>
                          <th className="px-4 py-3 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredCourses.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-4 py-10 text-center text-xs text-muted-foreground"
                            >
                              Chưa có khóa học nào.
                            </td>
                          </tr>
                        ) : (
                          filteredCourses.map((c) => (
                            <tr key={c.id} className="hover:bg-muted/35">
                              <td className="px-4 py-3">
                                <p className="font-semibold text-foreground">
                                  {c.title}
                                </p>
                                <div className="mt-0.5 flex items-center gap-1.5">
                                  {c.level_tag && (
                                    <Badge variant="outline" className="text-[10px]">
                                      {c.level_tag}
                                    </Badge>
                                  )}
                                  {c.is_archived && (
                                    <Badge variant="secondary" className="text-[10px]">
                                      Lưu trữ
                                    </Badge>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-xs">
                                <span className="inline-flex items-center gap-1.5 text-foreground">
                                  <PixelFlag subject={c.subject_type} size="sm" />
                                  {SUBJECT_LABELS[c.subject_type] ?? c.subject_type}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-xs text-muted-foreground">
                                {c.workspace_name}
                              </td>
                              <td className="px-4 py-3 font-mono text-xs font-semibold tabular-nums text-foreground">
                                {c.classroom_count}
                              </td>
                              <td className="px-4 py-3 font-mono text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                                {formatDate(c.created_at)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={isPending}
                                    onClick={() =>
                                      setCourseModalState({
                                        mode: "edit",
                                        item: c,
                                      })
                                    }
                                    className="h-8 text-xs gap-1"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                    Sửa
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    disabled={isPending}
                                    onClick={() =>
                                      setDeleteTarget({
                                        kind: "course",
                                        item: c,
                                      })
                                    }
                                    className="h-8 w-8 text-muted-foreground hover:text-rose-500"
                                    title="Xóa khóa học"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Workspaces Table */}
              {academicTab === "workspaces" && (
                <div className="overflow-hidden clay-card">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-border bg-muted/50 text-xs font-semibold text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3">Workspace</th>
                          <th className="px-4 py-3">Chủ sở hữu</th>
                          <th className="px-4 py-3">Bộ môn</th>
                          <th className="px-4 py-3">Khóa / Nhân sự</th>
                          <th className="px-4 py-3">Ngày tạo</th>
                          <th className="px-4 py-3 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredWorkspaces.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-4 py-10 text-center text-xs text-muted-foreground"
                            >
                              Chưa có Workspace nào.
                            </td>
                          </tr>
                        ) : (
                          filteredWorkspaces.map((w) => (
                            <tr key={w.id} className="hover:bg-muted/35">
                              <td className="px-4 py-3">
                                <p className="font-semibold text-foreground">
                                  {w.name}
                                </p>
                                <p className="font-mono text-xs text-muted-foreground">
                                  /{w.slug}
                                </p>
                              </td>
                              <td className="px-4 py-3 text-xs">
                                <p className="font-medium text-foreground">
                                  {w.owner_name}
                                </p>
                                <p className="text-muted-foreground">
                                  {w.owner_email}
                                </p>
                              </td>
                              <td className="px-4 py-3 text-xs">
                                <span className="inline-flex items-center gap-1.5 text-foreground">
                                  <PixelFlag
                                    subject={w.default_subject}
                                    size="sm"
                                  />
                                  {SUBJECT_LABELS[w.default_subject] ??
                                    w.default_subject}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-mono text-xs font-semibold tabular-nums text-foreground">
                                {w.course_count} khóa · {w.members.length} GV
                              </td>
                              <td className="px-4 py-3 font-mono text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                                {formatDate(w.created_at)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={isPending}
                                    onClick={() => setWsMembersTargetId(w.id)}
                                    className="h-8 text-xs gap-1"
                                  >
                                    <Users className="h-3.5 w-3.5" />
                                    Nhân sự
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={isPending}
                                    onClick={() =>
                                      setWsModalState({ mode: "edit", item: w })
                                    }
                                    className="h-8 text-xs gap-1"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                    Sửa
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    disabled={isPending}
                                    onClick={() =>
                                      setDeleteTarget({
                                        kind: "workspace",
                                        item: w,
                                      })
                                    }
                                    className="h-8 w-8 text-muted-foreground hover:text-rose-500"
                                    title="Xóa Workspace"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= MODULE 4: TEACHER REQUESTS & INVITE CODES ================= */}
          {activeSection === "teachers" && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-bold text-foreground">
                  Duyệt Đơn Giáo viên & Mã Mời
                </h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Xét duyệt nâng cấp tài khoản Giáo viên và phát hành mã mời mở
                  Workspace tức thì.
                </p>
              </div>

              {/* Teacher Upgrade Requests */}
              <div className="clay-card p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-foreground">
                    Đơn đăng ký mở Workspace ({requests.length})
                  </h2>
                  {pendingReqCount > 0 && (
                    <Badge className="bg-amber-500 text-foreground hover:bg-amber-500">
                      {pendingReqCount} đơn chờ duyệt
                    </Badge>
                  )}
                </div>

                {requests.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-6 text-center">
                    Chưa có đơn đăng ký làm Giáo viên nào.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {requests.map((req) => (
                      <div
                        key={req.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-border bg-muted/30 p-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-foreground">
                              {req.workspace_name}
                            </p>
                            <code className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-mono text-muted-foreground">
                              /{req.workspace_slug}
                            </code>
                            <Badge
                              variant={
                                req.status === "approved"
                                  ? "default"
                                  : req.status === "rejected"
                                    ? "destructive"
                                    : "secondary"
                              }
                              className="text-[11px]"
                            >
                              {req.status === "approved"
                                ? "Đã duyệt"
                                : req.status === "rejected"
                                  ? "Từ chối"
                                  : "Chờ duyệt"}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Người gửi:{" "}
                            <strong className="text-foreground">
                              {req.applicant_name}
                            </strong>{" "}
                            ({req.applicant_email}) ·{" "}
                            {SUBJECT_LABELS[req.default_subject] ??
                              req.default_subject}
                          </p>
                          {req.bio && (
                            <p className="text-xs text-muted-foreground italic">
                              “{req.bio}”
                            </p>
                          )}
                          <p className="text-[11px] font-mono text-muted-foreground tabular-nums">
                            Gửi lúc: {formatDate(req.created_at)}
                          </p>
                        </div>

                        {req.status === "pending" && (
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              type="button"
                              size="sm"
                              disabled={isPending}
                              onClick={() => {
                                setReviewingReq({ req, action: "approve" });
                                setAdminNote("");
                              }}
                              className="gap-1"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              Phê duyệt
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => {
                                setReviewingReq({ req, action: "reject" });
                                setAdminNote("");
                              }}
                              className="gap-1 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                            >
                              <XCircle className="h-4 w-4" />
                              Từ chối
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Invite Codes Generator + List */}
              <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
                <form
                  onSubmit={handleCreateCode}
                  className="clay-card p-5 shadow-xs space-y-4 h-fit"
                >
                  <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Plus className="h-4 w-4 text-primary" />
                    Tạo Mã Mời Giáo viên
                  </h2>
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-code-input" className="text-xs">
                      Mã tùy chỉnh (để trống để tự sinh)
                    </Label>
                    <Input
                      id="invite-code-input"
                      value={newCode}
                      onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                      placeholder="VD: GV-SPRING2026"
                      className="font-mono uppercase"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-uses-input" className="text-xs">
                      Số lượt dùng tối đa
                    </Label>
                    <Input
                      id="invite-uses-input"
                      type="number"
                      min={1}
                      max={100}
                      value={newMaxUses}
                      onChange={(e) => setNewMaxUses(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-note-input" className="text-xs">
                      Ghi chú (tùy chọn)
                    </Label>
                    <Input
                      id="invite-note-input"
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      placeholder="VD: Gửi nhóm GV Tiếng Nhật"
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={isPending}
                    className="w-full gap-1.5"
                  >
                    <KeyRound className="h-4 w-4" />
                    Phát hành Mã mời
                  </Button>
                </form>

                <div className="clay-card p-5 shadow-xs space-y-3">
                  <h2 className="text-sm font-bold text-foreground">
                    Danh sách Mã mời ({inviteCodes.length})
                  </h2>
                  {inviteCodes.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-6 text-center">
                      Chưa có mã mời nào được tạo.
                    </p>
                  ) : (
                    <div className="divide-y divide-border">
                      {inviteCodes.map((code) => (
                        <div
                          key={code.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <code className="rounded-md bg-muted px-2 py-0.5 font-mono text-sm font-bold text-foreground">
                                {code.code}
                              </code>
                              <Badge
                                variant={
                                  code.is_active ? "default" : "secondary"
                                }
                                className="text-[11px]"
                              >
                                {code.is_active ? "Đang bật" : "Đã tắt"}
                              </Badge>
                              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                                {code.used_count}/{code.max_uses} lượt
                              </span>
                            </div>
                            {code.note && (
                              <p className="text-xs text-muted-foreground">
                                {code.note}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleCopyCode(code.id, code.code)}
                              className="h-8 gap-1 text-xs"
                            >
                              {copiedId === code.id ? (
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              Copy
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => setEditingInviteCode(code)}
                              className="h-8 gap-1 text-xs"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Sửa
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => handleToggleInvite(code)}
                              className="h-8 text-xs"
                            >
                              {code.is_active ? "Tắt" : "Bật"}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={isPending}
                              onClick={() =>
                                setDeleteTarget({
                                  kind: "invite_code",
                                  item: code,
                                })
                              }
                              className="h-8 w-8 text-muted-foreground hover:text-rose-500"
                              title="Xóa mã mời"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================= MODULE 5: STUDY AUDIO PRESETS ================= */}
          {activeSection === "audio" && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold text-foreground">
                  Kênh Âm thanh Học tập (YouTube · Spotify · SoundCloud)
                </h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Tuyển chọn nhạc nền xuất hiện trực tiếp trong Không gian Học
                  tập của mọi học viên và giáo viên.
                </p>
              </div>

              {audioMigrationMissing && (
                <div className="rounded-xl border border-amber-400/50 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
                  Bảng{" "}
                  <code className="font-mono">study_audio_presets</code> chưa
                  tồn tại. Vui lòng chạy Migration 011 trong Supabase SQL Editor.
                </div>
              )}

              <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
                <form
                  onSubmit={handleAddAudio}
                  className="clay-card p-5 shadow-xs space-y-4 h-fit"
                >
                  <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Plus className="h-4 w-4 text-primary" />
                    Thêm Kênh Nhạc Mới
                  </h2>
                  <div className="space-y-1.5">
                    <Label htmlFor="audio-title" className="text-xs">
                      Tên hiển thị
                    </Label>
                    <Input
                      id="audio-title"
                      value={audioTitle}
                      onChange={(e) => setAudioTitle(e.target.value)}
                      placeholder="VD: Lofi Tokyo Rain Study"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="audio-url" className="text-xs">
                      Link YouTube / Spotify / SoundCloud
                    </Label>
                    <Input
                      id="audio-url"
                      value={audioUrl}
                      onChange={(e) => setAudioUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="audio-mood" className="text-xs">
                      Nhãn không khí
                    </Label>
                    <Input
                      id="audio-mood"
                      value={audioMood}
                      onChange={(e) => setAudioMood(e.target.value)}
                      placeholder="Lofi Chill / Piano / Ghibli"
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={isPending || audioMigrationMissing}
                    className="w-full gap-1.5"
                  >
                    <Music className="h-4 w-4" />
                    Thêm kênh nhạc
                  </Button>
                </form>

                <div className="clay-card p-5 shadow-xs space-y-3">
                  <h2 className="text-sm font-bold text-foreground">
                    Kênh nhạc đang lưu ({audioPresets.length})
                  </h2>
                  {audioPresets.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-8 text-center">
                      Chưa có kênh nhạc nào. Hãy thêm link YouTube/Spotify lofi
                      đầu tiên bên trái!
                    </p>
                  ) : (
                    <div className="divide-y divide-border">
                      {audioPresets.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-semibold text-foreground">
                                {item.title}
                              </p>
                              <Badge
                                variant="secondary"
                                className="text-[10px] uppercase"
                              >
                                {item.provider}
                              </Badge>
                              <Badge variant="outline" className="text-[10px]">
                                {item.mood_tag}
                              </Badge>
                            </div>
                            <p className="truncate text-xs text-muted-foreground">
                              {item.source_url}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => setEditingAudio(item)}
                              className="h-8 text-xs gap-1"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Sửa
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => handleToggleAudio(item)}
                              className="h-8 text-xs"
                            >
                              {item.is_active ? "Đang bật" : "Đang ẩn"}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={isPending}
                              onClick={() =>
                                setDeleteTarget({ kind: "audio", item })
                              }
                              className="h-8 w-8 text-muted-foreground hover:text-rose-500"
                              title="Xóa kênh nhạc"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================= MODULE 6: SYSTEM AUDIT LOG ================= */}
          {activeSection === "audit" && (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl font-bold text-foreground">
                  Nhật ký Hoạt động Hệ thống
                </h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Mọi thao tác phân quyền, khóa tài khoản và điều phối lớp học
                  đều được lưu vết bất biến.
                </p>
              </div>

              <div className="overflow-hidden clay-card">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-muted/50 text-xs font-semibold text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">Thời gian</th>
                        <th className="px-4 py-3">Quản trị viên</th>
                        <th className="px-4 py-3">Hành động</th>
                        <th className="px-4 py-3">Mô tả chi tiết</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {auditLogs.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="px-4 py-10 text-center text-xs text-muted-foreground"
                          >
                            Chưa có bản ghi nhật ký hệ thống nào.
                          </td>
                        </tr>
                      ) : (
                        auditLogs.map((log) => {
                          const meta = ACTION_LABELS[log.action] ?? {
                            label: log.action,
                            tone: "bg-muted text-foreground border-border",
                          };
                          return (
                            <tr key={log.id} className="hover:bg-muted/35">
                              <td className="px-4 py-3 font-mono text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                                {formatDate(log.created_at)}
                              </td>
                              <td className="px-4 py-3 text-xs">
                                <p className="font-semibold text-foreground">
                                  {log.actor_name}
                                </p>
                                <p className="text-muted-foreground">
                                  {log.actor_email}
                                </p>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={cn(
                                    "inline-block rounded-md border px-2 py-0.5 text-xs font-semibold",
                                    meta.tone
                                  )}
                                >
                                  {meta.label}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-xs text-foreground">
                                {log.summary}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Dialog: Suspend / Unsuspend User */}
      <Dialog
        open={Boolean(suspendDialogUser)}
        onOpenChange={(open) => !open && setSuspendDialogUser(null)}
      >
        <DialogContent className="sm:max-w-md bg-card text-card-foreground">
          <DialogHeader>
            <DialogTitle>
              {suspendDialogUser?.is_suspended
                ? "Mở khóa tài khoản?"
                : "Tạm khóa tài khoản?"}
            </DialogTitle>
            <DialogDescription>
              {suspendDialogUser?.is_suspended
                ? `Khôi phục quyền truy cập cho ${suspendDialogUser.full_name || suspendDialogUser.email}.`
                : `Người dùng ${suspendDialogUser?.full_name || suspendDialogUser?.email} sẽ không thể truy cập lớp học hoặc studio cho đến khi được mở khóa.`}
            </DialogDescription>
          </DialogHeader>

          {suspendDialogUser && !suspendDialogUser.is_suspended && (
            <div className="space-y-1.5">
              <Label htmlFor="suspend-reason" className="text-xs">
                Lý do tạm khóa (hiển thị cho người dùng)
              </Label>
              <Textarea
                id="suspend-reason"
                rows={3}
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="VD: Vi phạm quy tắc cộng đồng lớp học..."
              />
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSuspendDialogUser(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant={
                suspendDialogUser?.is_suspended ? "default" : "destructive"
              }
              disabled={isPending}
              onClick={handleConfirmSuspend}
            >
              {suspendDialogUser?.is_suspended
                ? "Xác nhận Mở khóa"
                : "Xác nhận Khóa tài khoản"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Approve / Reject Teacher Request */}
      <Dialog
        open={Boolean(reviewingReq)}
        onOpenChange={(open) => !open && setReviewingReq(null)}
      >
        <DialogContent className="sm:max-w-md bg-card text-card-foreground">
          <DialogHeader>
            <DialogTitle>
              {reviewingReq?.action === "approve"
                ? "Phê duyệt đơn làm Giáo viên"
                : "Từ chối đơn đăng ký"}
            </DialogTitle>
            <DialogDescription>
              Workspace:{" "}
              <strong>{reviewingReq?.req.workspace_name}</strong> (
              {reviewingReq?.req.applicant_name})
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1.5">
            <Label htmlFor="admin-review-note" className="text-xs">
              Ghi chú gửi người đăng ký (tùy chọn)
            </Label>
            <Textarea
              id="admin-review-note"
              rows={3}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="VD: Chào mừng thầy/cô đến với ManabiLMS!"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setReviewingReq(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant={
                reviewingReq?.action === "approve" ? "default" : "destructive"
              }
              disabled={isPending}
              onClick={handleReviewSubmit}
            >
              {reviewingReq?.action === "approve"
                ? "Xác nhận Phê duyệt"
                : "Xác nhận Từ chối"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Full CRUD Modals */}
      {editingUser && (
        <EditUserModal
          key={editingUser.id}
          user={editingUser}
          isSelf={editingUser.id === currentAdminId}
          onClose={() => setEditingUser(null)}
        />
      )}

      {wsModalState && (
        <WorkspaceCrudModal
          key={
            wsModalState.mode === "edit" ? wsModalState.item.id : "new-workspace"
          }
          workspace={wsModalState.mode === "edit" ? wsModalState.item : null}
          users={users}
          defaultOwnerId={currentAdminId}
          onClose={() => setWsModalState(null)}
        />
      )}

      {activeMembersWorkspace && (
        <WorkspaceMembersModal
          key={activeMembersWorkspace.id}
          workspace={activeMembersWorkspace}
          onClose={() => setWsMembersTargetId(null)}
        />
      )}

      {courseModalState && (
        <CourseCrudModal
          key={
            courseModalState.mode === "edit"
              ? courseModalState.item.id
              : "new-course"
          }
          course={courseModalState.mode === "edit" ? courseModalState.item : null}
          workspaces={workspaces}
          onClose={() => setCourseModalState(null)}
        />
      )}

      {classroomModalState && (
        <ClassroomCrudModal
          key={
            classroomModalState.mode === "edit"
              ? classroomModalState.item.id
              : "new-classroom"
          }
          classroom={
            classroomModalState.mode === "edit"
              ? classroomModalState.item
              : null
          }
          courses={courses}
          onClose={() => setClassroomModalState(null)}
        />
      )}

      {editingInviteCode && (
        <EditInviteCodeModal
          key={editingInviteCode.id}
          code={editingInviteCode}
          onClose={() => setEditingInviteCode(null)}
        />
      )}

      {editingAudio && (
        <EditStudyAudioModal
          key={editingAudio.id}
          audio={editingAudio}
          onClose={() => setEditingAudio(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          title={
            deleteTarget.kind === "user"
              ? "Xóa hồ sơ tài khoản?"
              : deleteTarget.kind === "workspace"
                ? "Xóa Workspace này?"
                : deleteTarget.kind === "course"
                  ? "Xóa Khóa học này?"
                  : deleteTarget.kind === "classroom"
                    ? "Xóa Lớp học này?"
                    : deleteTarget.kind === "invite_code"
                      ? "Xóa Mã mời Giáo viên?"
                      : "Xóa Kênh Nhạc?"
          }
          description={
            deleteTarget.kind === "user"
              ? `Hồ sơ "${deleteTarget.item.full_name || deleteTarget.item.email}" và dữ liệu liên quan sẽ bị xóa. Hành động này không thể hoàn tác.`
              : deleteTarget.kind === "workspace"
                ? `Toàn bộ khóa học, bài học và lớp học thuộc Workspace "${deleteTarget.item.name}" sẽ bị xóa vĩnh viễn.`
                : deleteTarget.kind === "course"
                  ? `Khóa học "${deleteTarget.item.title}" và các lớp học liên kết sẽ bị xóa vĩnh viễn.`
                  : deleteTarget.kind === "classroom"
                    ? `Lớp học "${deleteTarget.item.name}", danh sách ghi danh và điểm danh sẽ bị xóa vĩnh viễn.`
                    : deleteTarget.kind === "invite_code"
                      ? `Mã mời "${deleteTarget.item.code}" sẽ bị xóa khỏi hệ thống.`
                      : `Kênh nhạc "${deleteTarget.item.title}" sẽ bị xóa khỏi danh sách phát.`
          }
          pending={isPending}
          onConfirm={handleConfirmDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
