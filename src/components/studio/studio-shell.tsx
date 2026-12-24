"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  BookMarked,
  CheckSquare,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { signOutAction } from "@/lib/actions/auth";
import { cn } from "@/lib/utils";
import { ThemeQuickToggle } from "@/components/atmosphere/theme-quick-toggle";
import { PixelLogo } from "@/components/shared/pixel-logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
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
  role: "owner" | "ta";
}

interface StudioShellProps {
  children: React.ReactNode;
  user: {
    email: string;
    fullName: string;
    avatarUrl: string | null;
  };
  workspaces: StudioWorkspaceItem[];
  activeWorkspace: StudioWorkspaceItem;
  isPlatformAdmin: boolean;
}

const NAV_ITEMS = [
  { href: "/studio", label: "Tổng quan", icon: LayoutDashboard, exact: true },
  { href: "/studio/courses", label: "Giáo trình", icon: BookMarked, exact: false },
  { href: "/studio/classrooms", label: "Lớp học", icon: Users, exact: false },
  { href: "/studio/grading", label: "Chấm bài", icon: CheckSquare, exact: false },
  { href: "/studio/settings", label: "Cài đặt", icon: Settings, exact: false },
];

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

  const initials = getInitials(user.fullName, user.email);

  function isActive(href: string, exact: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function renderSidebarContent(onNavigate?: () => void) {
    return (
      <div className="flex h-full flex-col">
        {/* Workspace Header */}
        <div className="p-4">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  className="clay-card-interactive w-full flex items-center gap-3 p-2.5 text-left min-h-11"
                />
              }
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent border-2 border-primary/25 shadow-(--clay-shadow-sm)">
                <PixelLogo size={24} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-foreground">
                  {activeWorkspace.name}
                </p>
                <p className="truncate text-xs font-semibold text-primary">
                  Teacher Studio
                </p>
              </div>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-60">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  Không gian làm việc của bạn
                </DropdownMenuLabel>
                {workspaces.map((ws) => (
                  <DropdownMenuItem key={ws.id} className="justify-between">
                    <span className="truncate font-medium">{ws.name}</span>
                    {ws.id === activeWorkspace.id && (
                      <span className="text-xs font-semibold text-primary">Đang mở</span>
                    )}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
              {isPlatformAdmin && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      onNavigate?.();
                      router.push("/admin");
                    }}
                  >
                    <ShieldCheck className="mr-2 h-4 w-4 text-primary" />
                    Quản trị hệ thống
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
                    : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"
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
          <Link
            href="/learn"
            prefetch={true}
            onClick={onNavigate}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "w-full justify-start min-h-11 border-emerald-400/50 dark:border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
            )}
          >
            <GraduationCap className="mr-2 h-4 w-4" />
            Sang Cổng Học sinh
            <ArrowLeftRight className="ml-auto h-3.5 w-3.5 opacity-75" />
          </Link>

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
                {activeWorkspace.name}
              </p>
              <p className="text-[11px] text-primary font-semibold leading-none">
                Teacher Studio
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <ThemeQuickToggle className="h-9 w-9" />
            {isPlatformAdmin && (
              <Link
                href="/admin"
                prefetch={true}
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "min-h-9 shrink-0"
                )}
              >
                <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                Admin
              </Link>
            )}
            <Link
              href="/learn"
              prefetch={true}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "min-h-9 shrink-0 border-emerald-400/50 dark:border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
              )}
            >
              Học sinh
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
