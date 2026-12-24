"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Dices,
  Loader2,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  adminCreateClassroomAction,
  adminCreateCourseAction,
  adminCreateWorkspaceAction,
  adminRemoveWorkspaceMemberAction,
  adminUpdateClassroomAction,
  adminUpdateCourseAction,
  adminUpdateUserProfileAction,
  adminUpdateWorkspaceAction,
  adminUpsertWorkspaceMemberAction,
} from "@/lib/actions/admin-management";
import { updateTeacherInviteCodeAction } from "@/lib/actions/teacher-access";
import { updateStudyAudioPresetAction } from "@/lib/actions/study-audio";
import { MASCOT_ROSTER } from "@/lib/constants/mascots";
import type {
  SubjectType,
  SystemRole,
  WorkspaceRole,
} from "@/lib/schemas/contracts";
import { Button } from "@/components/ui/button";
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
import { cn } from "@/lib/utils";
import type {
  AdminClassroomItem,
  AdminCourseItem,
  AdminInviteCodeItem,
  AdminStudyAudioItem,
  AdminUserItem,
  AdminWorkspaceItem,
} from "@/components/admin/admin-console-client";

const SUBJECT_OPTIONS: { value: SubjectType; label: string }[] = [
  { value: "japanese", label: "Tiếng Nhật" },
  { value: "english", label: "Tiếng Anh" },
  { value: "chinese", label: "Tiếng Trung" },
  { value: "korean", label: "Tiếng Hàn" },
  { value: "general", label: "Tổng quát" },
];

const SYSTEM_ROLE_OPTIONS: {
  value: SystemRole;
  label: string;
  desc: string;
}[] = [
  { value: "student", label: "Học viên", desc: "Chỉ vào /learn" },
  { value: "teacher", label: "Giáo viên", desc: "Chỉ vào /studio (1 WS)" },
  { value: "admin", label: "Admin", desc: "/admin & /studio (∞ WS)" },
];

const WORKSPACE_ROLE_OPTIONS: { value: WorkspaceRole; label: string }[] = [
  { value: "co_teacher", label: "Đồng giảng dạy (Co-Teacher)" },
  { value: "ta", label: "Trợ giảng (TA)" },
  { value: "owner", label: "Chủ sở hữu (Owner)" },
];

function slugifyName(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function randomInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "CLS-";
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

// ============================================================
// 1. EDIT USER MODAL
// ============================================================

export function EditUserModal({
  user,
  isSelf,
  onClose,
}: {
  user: AdminUserItem;
  isSelf: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [fullName, setFullName] = useState(user.full_name);
  const [systemRole, setSystemRole] = useState<SystemRole>(user.system_role);
  const [xpTotal, setXpTotal] = useState(String(user.xp_total));
  const [selectedPetId, setSelectedPetId] = useState(
    user.selected_pet_id || "mochi"
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await adminUpdateUserProfileAction({
        targetUserId: user.id,
        fullName,
        systemRole,
        xpTotal: Number(xpTotal) || 0,
        selectedPetId,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã cập nhật hồ sơ của ${fullName || user.email}`);
      router.refresh();
      onClose();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg bg-card text-card-foreground">
        <DialogHeader>
          <DialogTitle>Chỉnh sửa tài khoản</DialogTitle>
          <DialogDescription>{user.email}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-user-name" className="text-xs font-semibold">
              Họ và tên
            </Label>
            <Input
              id="edit-user-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">
              Vai trò Hệ thống (Layer 1 RBAC)
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {SYSTEM_ROLE_OPTIONS.map((opt) => {
                const active = systemRole === opt.value;
                const locked = isSelf && opt.value !== "admin";
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={locked}
                    onClick={() => setSystemRole(opt.value)}
                    className={cn(
                      "rounded-xl border-2 px-3 py-2 text-left transition-all",
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-border bg-muted/40 text-foreground hover:border-primary/50",
                      locked && "opacity-45 cursor-not-allowed"
                    )}
                  >
                    <p className="text-xs font-bold">{opt.label}</p>
                    <p
                      className={cn(
                        "text-[10px] mt-0.5",
                        active
                          ? "text-primary-foreground/85"
                          : "text-muted-foreground"
                      )}
                    >
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
            {isSelf && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">
                Bạn không thể tự hạ quyền Admin của chính mình.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-user-xp" className="text-xs font-semibold">
                Điểm XP
              </Label>
              <Input
                id="edit-user-xp"
                type="number"
                min={0}
                max={1000000}
                value={xpTotal}
                onChange={(e) => setXpTotal(e.target.value)}
                className="font-mono tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-user-pet" className="text-xs font-semibold">
                Linh vật đồng hành
              </Label>
              <select
                id="edit-user-pet"
                value={selectedPetId}
                onChange={(e) => setSelectedPetId(e.target.value)}
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
              >
                {MASCOT_ROSTER.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Lưu thay đổi
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================
// 2. WORKSPACE CREATE / EDIT MODAL
// ============================================================

export function WorkspaceCrudModal({
  workspace,
  users,
  defaultOwnerId,
  onClose,
}: {
  workspace: AdminWorkspaceItem | null;
  users: AdminUserItem[];
  defaultOwnerId: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const isEdit = Boolean(workspace);

  const [name, setName] = useState(workspace?.name ?? "");
  const [slug, setSlug] = useState(workspace?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(workspace));
  const [defaultSubject, setDefaultSubject] = useState<SubjectType>(
    workspace?.default_subject ?? "japanese"
  );
  const [ownerId, setOwnerId] = useState(workspace?.owner_id ?? defaultOwnerId);
  const [bio, setBio] = useState(workspace?.bio ?? "");

  function handleNameChange(val: string) {
    setName(val);
    if (!slugTouched) {
      setSlug(slugifyName(val));
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = workspace
        ? await adminUpdateWorkspaceAction({
            workspaceId: workspace.id,
            ownerId,
            name,
            slug,
            defaultSubject,
            bio,
          })
        : await adminCreateWorkspaceAction({
            ownerId,
            name,
            slug,
            defaultSubject,
            bio,
          });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        isEdit
          ? `Đã cập nhật Workspace "${name}"`
          : `Đã tạo Workspace "${name}"`
      );
      router.refresh();
      onClose();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg bg-card text-card-foreground">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Chỉnh sửa Workspace" : "Tạo Workspace mới"}
          </DialogTitle>
          <DialogDescription>
            Admin có thể tạo không giới hạn Workspace; mỗi Giáo viên sở hữu tối đa 1 Workspace.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ws-name" className="text-xs font-semibold">
              Tên Workspace
            </Label>
            <Input
              id="ws-name"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="VD: Trung tâm Nhật ngữ Sakura"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ws-slug" className="text-xs font-semibold">
                Đường dẫn (Slug)
              </Label>
              <Input
                id="ws-slug"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                }}
                placeholder="sakura-nihongo"
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ws-subject" className="text-xs font-semibold">
                Bộ môn mặc định
              </Label>
              <select
                id="ws-subject"
                value={defaultSubject}
                onChange={(e) => setDefaultSubject(e.target.value as SubjectType)}
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
              >
                {SUBJECT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ws-owner" className="text-xs font-semibold">
              Chủ sở hữu (Owner)
            </Label>
            <select
              id="ws-owner"
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name || u.email} ({u.email}) —{" "}
                  {u.system_role === "admin"
                    ? "Admin"
                    : u.system_role === "teacher"
                      ? "GV"
                      : "HV"}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ws-bio" className="text-xs font-semibold">
              Giới thiệu ngắn (tùy chọn)
            </Label>
            <Textarea
              id="ws-bio"
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Mô tả không gian giảng dạy..."
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {isEdit ? "Lưu Workspace" : "Tạo Workspace"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================
// 3. WORKSPACE MEMBERS MODAL (Layer 2 RBAC)
// ============================================================

export function WorkspaceMembersModal({
  workspace,
  onClose,
}: {
  workspace: AdminWorkspaceItem;
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<WorkspaceRole>("co_teacher");

  function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    startTransition(async () => {
      const res = await adminUpsertWorkspaceMemberAction({
        workspaceId: workspace.id,
        userEmail: email.trim(),
        role,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã thêm / cập nhật thành viên ${email.trim()}`);
      setEmail("");
      router.refresh();
    });
  }

  function handleRemoveMember(userId: string, label: string) {
    startTransition(async () => {
      const res = await adminRemoveWorkspaceMemberAction({
        workspaceId: workspace.id,
        userId,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã gỡ ${label} khỏi Workspace.`);
      router.refresh();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg bg-card text-card-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            Nhân sự Workspace: {workspace.name}
          </DialogTitle>
          <DialogDescription>
            Phân quyền Layer 2 (Owner / Co-Teacher / TA) trong Workspace này.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleAddMember} className="space-y-3 rounded-2xl border border-border bg-muted/30 p-3.5">
          <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
            <UserPlus className="h-3.5 w-3.5 text-primary" />
            Thêm hoặc đổi vai trò thành viên
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px] gap-2">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@manabilms.edu"
              required
              className="h-9"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as WorkspaceRole)}
              className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs font-medium text-foreground"
            >
              {WORKSPACE_ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" size="sm" disabled={isPending} className="w-full">
            {isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            Lưu thành viên
          </Button>
        </form>

        <div className="max-h-60 overflow-y-auto divide-y divide-border rounded-2xl border border-border">
          {workspace.members.length === 0 ? (
            <p className="p-4 text-center text-xs text-muted-foreground">
              Chưa có thành viên nào.
            </p>
          ) : (
            workspace.members.map((m) => {
              const isOwner = m.user_id === workspace.owner_id || m.role === "owner";
              return (
                <div
                  key={m.user_id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {m.full_name || m.email}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {m.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant={
                        m.role === "owner"
                          ? "default"
                          : m.role === "co_teacher"
                            ? "secondary"
                            : "outline"
                      }
                      className="text-[10px] uppercase"
                    >
                      {m.role === "owner"
                        ? "Owner"
                        : m.role === "co_teacher"
                          ? "Co-Teacher"
                          : "TA"}
                    </Badge>
                    {!isOwner && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={isPending}
                        onClick={() =>
                          handleRemoveMember(m.user_id, m.full_name || m.email)
                        }
                        className="h-7 w-7 text-muted-foreground hover:text-rose-500"
                        title="Gỡ khỏi Workspace"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================
// 4. COURSE CREATE / EDIT MODAL
// ============================================================

export function CourseCrudModal({
  course,
  workspaces,
  onClose,
}: {
  course: AdminCourseItem | null;
  workspaces: AdminWorkspaceItem[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const isEdit = Boolean(course);

  const [workspaceId, setWorkspaceId] = useState(
    course?.workspace_id ?? workspaces[0]?.id ?? ""
  );
  const [title, setTitle] = useState(course?.title ?? "");
  const [subjectType, setSubjectType] = useState<SubjectType>(
    course?.subject_type ?? "japanese"
  );
  const [levelTag, setLevelTag] = useState(course?.level_tag ?? "");
  const [description, setDescription] = useState(course?.description ?? "");
  const [isArchived, setIsArchived] = useState(course?.is_archived ?? false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = course
        ? await adminUpdateCourseAction({
            courseId: course.id,
            workspaceId,
            title,
            subjectType,
            levelTag,
            description,
            isArchived,
          })
        : await adminCreateCourseAction({
            workspaceId,
            title,
            subjectType,
            levelTag,
            description,
          });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        isEdit ? `Đã cập nhật khóa học "${title}"` : `Đã tạo khóa học "${title}"`
      );
      router.refresh();
      onClose();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg bg-card text-card-foreground">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Chỉnh sửa Khóa học" : "Tạo Khóa học mới"}
          </DialogTitle>
          <DialogDescription>
            Khóa học thuộc về một Workspace cụ thể và chứa giáo trình bài học.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="course-ws" className="text-xs font-semibold">
              Thuộc Workspace
            </Label>
            <select
              id="course-ws"
              value={workspaceId}
              onChange={(e) => setWorkspaceId(e.target.value)}
              required
              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
            >
              {workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} (/{w.slug})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="course-title" className="text-xs font-semibold">
              Tên khóa học
            </Label>
            <Input
              id="course-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Tiếng Nhật N5 Cấp tốc"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="course-subj" className="text-xs font-semibold">
                Ngôn ngữ / Bộ môn
              </Label>
              <select
                id="course-subj"
                value={subjectType}
                onChange={(e) => setSubjectType(e.target.value as SubjectType)}
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
              >
                {SUBJECT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="course-level" className="text-xs font-semibold">
                Trình độ (tùy chọn)
              </Label>
              <Input
                id="course-level"
                value={levelTag}
                onChange={(e) => setLevelTag(e.target.value)}
                placeholder="VD: N5, IELTS 6.5"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="course-desc" className="text-xs font-semibold">
              Mô tả (tùy chọn)
            </Label>
            <Textarea
              id="course-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mục tiêu khóa học..."
            />
          </div>

          {isEdit && (
            <label className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/35 px-3 py-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={isArchived}
                onChange={(e) => setIsArchived(e.target.checked)}
                className="h-4 w-4 rounded accent-primary"
              />
              Lưu trữ (ẩn khỏi danh sách khóa đang dạy)
            </label>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={isPending || !workspaceId}>
              {isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {isEdit ? "Lưu Khóa học" : "Tạo Khóa học"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================
// 5. CLASSROOM CREATE / EDIT MODAL
// ============================================================

export function ClassroomCrudModal({
  classroom,
  courses,
  onClose,
}: {
  classroom: AdminClassroomItem | null;
  courses: AdminCourseItem[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const isEdit = Boolean(classroom);

  const [courseId, setCourseId] = useState(
    classroom?.course_id ?? courses[0]?.id ?? ""
  );
  const [name, setName] = useState(classroom?.name ?? "");
  const [inviteCode, setInviteCode] = useState(
    classroom?.invite_code ?? randomInviteCode()
  );
  const [requireApproval, setRequireApproval] = useState(
    classroom?.require_approval ?? true
  );
  const [isActive, setIsActive] = useState(classroom?.is_active ?? true);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = classroom
        ? await adminUpdateClassroomAction({
            classroomId: classroom.id,
            name,
            inviteCode,
            requireApproval,
            isActive,
          })
        : await adminCreateClassroomAction({
            courseId,
            name,
            inviteCode,
            requireApproval,
            isActive,
          });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        isEdit ? `Đã cập nhật lớp "${name}"` : `Đã tạo lớp học "${name}"`
      );
      router.refresh();
      onClose();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg bg-card text-card-foreground">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Chỉnh sửa Lớp học" : "Tạo Lớp học mới"}
          </DialogTitle>
          <DialogDescription>
            Thiết lập tên lớp, mã mời tham gia và chế độ xét duyệt học viên.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isEdit && (
            <div className="space-y-1.5">
              <Label htmlFor="cls-course" className="text-xs font-semibold">
                Thuộc Khóa học
              </Label>
              <select
                id="cls-course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                required
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} — {c.workspace_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="cls-name" className="text-xs font-semibold">
              Tên lớp học
            </Label>
            <Input
              id="cls-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Lớp N5 Tối 2-4-6"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cls-code" className="text-xs font-semibold">
              Mã mời lớp học
            </Label>
            <div className="flex gap-2">
              <Input
                id="cls-code"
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
                onClick={() => setInviteCode(randomInviteCode())}
                title="Sinh mã ngẫu nhiên"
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
              Cần giáo viên duyệt vào lớp
            </label>
            <label className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/35 px-3 py-2.5 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded accent-primary"
              />
              Đang mở hoạt động
            </label>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={isPending || (!isEdit && !courseId)}>
              {isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {isEdit ? "Lưu Lớp học" : "Tạo Lớp học"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================
// 6. EDIT INVITE CODE MODAL
// ============================================================

export function EditInviteCodeModal({
  code,
  onClose,
}: {
  code: AdminInviteCodeItem;
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [note, setNote] = useState(code.note ?? "");
  const [maxUses, setMaxUses] = useState(String(code.max_uses));
  const [expiresAt, setExpiresAt] = useState(
    code.expires_at ? code.expires_at.slice(0, 16) : ""
  );
  const [isActive, setIsActive] = useState(code.is_active);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateTeacherInviteCodeAction({
        id: code.id,
        note,
        max_uses: Number(maxUses) || 1,
        expires_at: expiresAt || undefined,
        is_active: isActive,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã cập nhật mã mời ${code.code}`);
      router.refresh();
      onClose();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md bg-card text-card-foreground">
        <DialogHeader>
          <DialogTitle>Sửa mã mời Giáo viên</DialogTitle>
          <DialogDescription>
            Mã: <strong className="font-mono">{code.code}</strong> (Đã dùng{" "}
            {code.used_count} lượt)
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-code-note" className="text-xs font-semibold">
              Ghi chú
            </Label>
            <Input
              id="edit-code-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Gửi nhóm GV Tiếng Nhật"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-code-max" className="text-xs font-semibold">
                Số lượt dùng tối đa
              </Label>
              <Input
                id="edit-code-max"
                type="number"
                min={Math.max(1, code.used_count)}
                max={100}
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-code-exp" className="text-xs font-semibold">
                Hết hạn (tùy chọn)
              </Label>
              <Input
                id="edit-code-exp"
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/35 px-3 py-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded accent-primary"
            />
            Đang kích hoạt cho phép sử dụng
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Lưu mã mời
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================
// 7. EDIT STUDY AUDIO MODAL
// ============================================================

export function EditStudyAudioModal({
  audio,
  onClose,
}: {
  audio: AdminStudyAudioItem;
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [title, setTitle] = useState(audio.title);
  const [sourceUrl, setSourceUrl] = useState(audio.source_url);
  const [moodTag, setMoodTag] = useState(audio.mood_tag);
  const [sortOrder, setSortOrder] = useState(String(audio.sort_order));
  const [isActive, setIsActive] = useState(audio.is_active);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateStudyAudioPresetAction({
        id: audio.id,
        title,
        source_url: sourceUrl,
        mood_tag: moodTag,
        sort_order: Number(sortOrder) || 0,
        is_active: isActive,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã cập nhật kênh "${title}"`);
      router.refresh();
      onClose();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md bg-card text-card-foreground">
        <DialogHeader>
          <DialogTitle>Chỉnh sửa Kênh Nhạc</DialogTitle>
          <DialogDescription>
            Hỗ trợ link YouTube, Spotify hoặc SoundCloud.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-audio-title" className="text-xs font-semibold">
              Tên hiển thị
            </Label>
            <Input
              id="edit-audio-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-audio-url" className="text-xs font-semibold">
              Link nguồn
            </Label>
            <Input
              id="edit-audio-url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-audio-mood" className="text-xs font-semibold">
                Nhãn không khí
              </Label>
              <Input
                id="edit-audio-mood"
                value={moodTag}
                onChange={(e) => setMoodTag(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-audio-order" className="text-xs font-semibold">
                Thứ tự hiển thị
              </Label>
              <Input
                id="edit-audio-order"
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/35 px-3 py-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded accent-primary"
            />
            Hiển thị trong trình phát nhạc
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Lưu kênh nhạc
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================
// 8. REUSABLE CONFIRM DELETE MODAL
// ============================================================

export function ConfirmDeleteModal({
  title,
  description,
  confirmLabel = "Xóa vĩnh viễn",
  pending,
  onConfirm,
  onClose,
}: {
  title: string;
  description: string;
  confirmLabel?: string;
  pending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md bg-card text-card-foreground">
        <DialogHeader>
          <DialogTitle className="text-rose-600 dark:text-rose-400">
            {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={onConfirm}
          >
            {pending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
