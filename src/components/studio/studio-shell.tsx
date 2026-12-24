"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  BookMarked,
  Building2,
  Check,
  CheckSquare,
  ChevronsUpDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { signOutAction } from "@/lib/actions/auth";
import {
  createWorkspaceAction,
  switchActiveWorkspaceAction,
} from "@/lib/actions/workspaces";
import type { SubjectType, WorkspaceRole } from "@/lib/schemas/contracts";
import { cn } from "@/lib/utils";
import { ThemeQuickToggle } from "@/components/atmosphere/theme-quick-toggle";
import { PixelLogo } from "@/components/shared/pixel-logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface StudioWorkspaceItem {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
}

interface StudioShellProps {
  children: React.ReactNode;
  user: {
    email: string;
    fullName: string;
    avatarUrl: string | null;
  };
  workspaces: StudioWorkspaceItem[];
  activeWorkspace: StudioWorkspaceItem | null;
  isPlatformAdmin: boolean;
}

const NAV_ITEMS = [
  { href: "/studio", label: "Tổng quan", icon: LayoutDashboard, exact: true },
  { href: "/studio/courses", label: "Giáo trình", icon: BookMarked, exact: false },
  { href: "/studio/classrooms", label: "Lớp học", icon: Users, exact: false },
  { href: "/studio/grading", label: "Chấm bài", icon: CheckSquare, exact: false },
  { href: "/studio/settings", label: "Cài đặt", icon: Settings, exact: false },
];

const WORKSPACE_ROLE_LABELS: Record<WorkspaceRole, string> = {
  owner: "Chủ sở hữu",
  co_teacher: "Đồng giảng",
  ta: "Trợ giảng",
};

const SUBJECT_OPTIONS: Array<{ value: SubjectType; label: string }> = [
  { value: "japanese", label: "Tiếng Nhật" },
  { value: "english", label: "Tiếng Anh" },
  { value: "chinese", label: "Tiếng Trung" },
  { value: "korean", label: "Tiếng Hàn" },
  { value: "general", label: "Tổng quát" },
];

function slugifyWorkspace(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function StudioShell({
  children,
  user,
  workspaces,
  activeWorkspace,
  isPlatformAdmin,
}: StudioShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [wsName, setWsName] = useState("");
  const [wsSlug, setWsSlug] = useState("");
  const [wsSubject, setWsSubject] = useState<SubjectType>("japanese");
  const [wsBio, setWsBio] = useState("");
  const [isPending, startTransition] = useTransition();

  const initials = getInitials(user.fullName, user.email);

  function isActive(href: string, exact: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function handleSwitchWorkspace(ws: StudioWorkspaceItem, onNavigate?: () => void) {
    if (activeWorkspace?.id === ws.id) return;
    startTransition(async () => {
      const res = await switchActiveWorkspaceAction(ws.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã chuyển sang "${ws.name}"`);
      onNavigate?.();
      router.push("/studio");
      router.refresh();
    });
  }

  function handleCreateWorkspace(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const finalSlug = wsSlug.trim() || slugifyWorkspace(wsName);
      const res = await createWorkspaceAction({
        name: wsName,
        slug: finalSlug,
        default_subject: wsSubject,
        bio: wsBio,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Đã tạo Workspace mới!");
      setCreateOpen(false);
      setWsName("");
      setWsSlug("");
      setWsBio("");
      router.push("/studio");
      router.refresh();
    });
  }

  function renderSidebarContent(onNavigate?: () => void) {
    return (
      <div className="flex h-full flex-col">
        {/* Workspace Switcher */}
        <div className="p-4">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  disabled={isPending}
                  className="clay-card-interactive w-full flex items-center gap-3 p-2.5 text-left min-h-11"
                />
              }
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent border-2 border-primary/25 shadow-(--clay-shadow-sm)">
                <PixelLogo size={24} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-foreground">
                  {activeWorkspace?.name ?? "Chưa có Workspace"}
                </p>
                <p className="truncate text-xs font-semibold text-primary">
                  {isPlatformAdmin
                    ? `Admin · ${workspaces.length} Workspace`
                    : activeWorkspace
                      ? WORKSPACE_ROLE_LABELS[activeWorkspace.role]
                      : "Teacher Studio"}
                </p>
              </div>
              <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
            </DropdownMenuTrigger>

            <DropdownMenuContent align="start" className="w-68">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="text-xs text-muted-foreground flex items-center justify-between">
                  <span>Không gian làm việc</span>
                  <span className="font-mono text-[10px]">
                    {isPlatformAdmin ? "Không giới hạn" : `${workspaces.length}/1`}
                  </span>
                </DropdownMenuLabel>

                <div className="max-h-60 overflow-y-auto">
                  {workspaces.map((ws) => {
                    const selected = ws.id === activeWorkspace?.id;
                    return (
                      <DropdownMenuItem
                        key={ws.id}
                        onClick={() => handleSwitchWorkspace(ws, onNavigate)}
                        className={cn(
                          "justify-between gap-2 cursor-pointer",
                          selected && "bg-primary/10 text-primary font-bold"
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm">{ws.name}</p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            /{ws.slug} · {WORKSPACE_ROLE_LABELS[ws.role]}
                          </p>
                        </div>
                        {selected && <Check className="h-4 w-4 shrink-0 text-primary" />}
                      </DropdownMenuItem>
                    );
                  })}
                </div>
              </DropdownMenuGroup>

              {isPlatformAdmin && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      onNavigate?.();
                      setCreateOpen(true);
                    }}
                    className="font-semibold text-primary cursor-pointer"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Tạo Workspace mới
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      onNavigate?.();
                      router.push("/admin");
                    }}
                    className="cursor-pointer"
                  >
                    <ShieldCheck className="mr-2 h-4 w-4 text-primary" />
                    Cổng Quản trị (/admin)
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 space-y-1.5 px-3 py-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition-all min-h-11",
                  active
                    ? "bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                    : "text-muted-foreground hover:bg-muted/80 hover:text-foreground",
                  !activeWorkspace && "pointer-events-none opacity-50"
                )}
              >
                <Icon
                  className={cn(
                    "h-4.5 w-4.5 shrink-0",
                    active ? "text-primary-foreground" : "text-muted-foreground"
                  )}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 space-y-2 border-t border-(--clay-border-tint)">
          {isPlatformAdmin && (
            <Link
              href="/admin"
              prefetch={true}
              onClick={onNavigate}
              className={cn(
                buttonVariants({ variant: "default" }),
                "w-full justify-start min-h-11"
              )}
            >
              <ShieldCheck className="mr-2 h-4 w-4" />
              Quản trị hệ thống
              <ArrowLeftRight className="ml-auto h-3.5 w-3.5 opacity-80" />
            </Link>
          )}

          <Separator />

          <div className="flex items-center gap-2 px-1 py-1">
            <Avatar className="h-9 w-9 border-2 border-primary/25 shadow-(--clay-shadow-sm)">
              <AvatarImage src={user.avatarUrl ?? undefined} alt={user.fullName} />
              <AvatarFallback className="bg-accent text-primary text-xs font-extrabold">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-foreground">
                {user.fullName || "Giáo viên"}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
            </div>
            <ThemeQuickToggle className="h-9 w-9" />
            <form action={signOutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                title="Đăng xuất"
                className="h-9 w-9 text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10"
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
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-3 lg:left-3 rounded-3xl border-2 border-(--clay-border-tint) bg-sidebar/95 backdrop-blur-md shadow-(--clay-shadow) z-30 overflow-hidden">
        {renderSidebarContent()}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-[17.5rem] min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-2 z-20 mx-3 mt-2 flex h-14 items-center justify-between rounded-2xl border-2 border-(--clay-border-tint) bg-card/92 backdrop-blur-md shadow-(--clay-shadow-sm) px-3">
          <div className="flex items-center gap-2 min-w-0">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={
                  <button
                    type="button"
                    aria-label="Mở menu"
                    className={cn(
                      buttonVariants({ variant: "ghost", size: "icon" }),
                      "min-h-11 min-w-11 shrink-0"
                    )}
                  />
                }
              >
                <Menu className="h-5 w-5" />
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0 bg-sidebar text-sidebar-foreground">
                <SheetHeader className="sr-only">
                  <SheetTitle>Menu Teacher Studio</SheetTitle>
                </SheetHeader>
                {renderSidebarContent(() => setMobileOpen(false))}
              </SheetContent>
            </Sheet>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-foreground">
                {activeWorkspace?.name ?? "Teacher Studio"}
              </p>
              <p className="text-[11px] text-primary font-semibold leading-none">
                {isPlatformAdmin ? "Admin Studio" : "Teacher Studio"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <ThemeQuickToggle className="h-9 w-9" />
            {isPlatformAdmin && (
              <Link
                href="/admin"
                prefetch={true}
                className={cn(buttonVariants({ size: "sm" }), "min-h-9 shrink-0")}
              >
                <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                Admin
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {!activeWorkspace && isPlatformAdmin ? (
            <div className="clay-card max-w-lg mx-auto mt-10 p-8 text-center space-y-4">
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary mx-auto">
                <Building2 className="h-7 w-7" />
              </span>
              <div className="space-y-1.5">
                <h1 className="font-heading text-2xl font-black text-foreground">
                  Tạo Workspace đầu tiên
                </h1>
                <p className="text-sm text-muted-foreground">
                  Tài khoản Admin được phép tạo không giới hạn Workspace và chuyển đổi trực tiếp ngay tại đây.
                </p>
              </div>
              <Button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="min-h-11 px-6"
              >
                <Plus className="mr-2 h-4 w-4" />
                Tạo Workspace mới
              </Button>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Dialog Tạo Workspace mới dành cho Admin */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tạo Workspace mới</DialogTitle>
            <DialogDescription>
              Admin có thể tạo không giới hạn Workspace giảng dạy và chuyển đổi ngay trên thanh bên.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateWorkspace} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="studio-new-ws-name">Tên Workspace</Label>
              <Input
                id="studio-new-ws-name"
                value={wsName}
                onChange={(e) => {
                  const val = e.target.value;
                  setWsName(val);
                  if (!wsSlug) {
                    setWsSlug(slugifyWorkspace(val));
                  }
                }}
                placeholder="VD: Lớp Tiếng Nhật Sensei Minh"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="studio-new-ws-slug">Đường dẫn (Slug)</Label>
              <Input
                id="studio-new-ws-slug"
                value={wsSlug}
                onChange={(e) => setWsSlug(slugifyWorkspace(e.target.value))}
                placeholder="sensei-minh-n4"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="studio-new-ws-subject">Ngôn ngữ mặc định</Label>
              <select
                id="studio-new-ws-subject"
                value={wsSubject}
                onChange={(e) => setWsSubject(e.target.value as SubjectType)}
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
              >
                {SUBJECT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="studio-new-ws-bio">Giới thiệu ngắn (tùy chọn)</Label>
              <Textarea
                id="studio-new-ws-bio"
                rows={2}
                value={wsBio}
                onChange={(e) => setWsBio(e.target.value)}
                placeholder="Mô tả ngắn về trung tâm hoặc nhóm lớp..."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Đang tạo..." : "Tạo & Mở ngay"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
