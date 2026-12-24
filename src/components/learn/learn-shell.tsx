"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeftRight,
  Gamepad2,
  GraduationCap,
  LogOut,
  Presentation,
  ShieldCheck,
  User,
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

interface LearnShellProps {
  children: React.ReactNode;
  user: {
    email: string;
    fullName: string;
    avatarUrl: string | null;
  };
  hasWorkspace: boolean;
  isPlatformAdmin: boolean;
  hasPendingTeacherRequest: boolean;
}

const DESKTOP_NAV = [
  { href: "/learn", label: "Lớp học", icon: GraduationCap, exact: true },
  {
    href: "/learn/arcade",
    label: "Góc Game",
    icon: Gamepad2,
    exact: false,
  },
  {
    href: "/learn/mistakes",
    label: "Sổ lỗi sai",
    icon: AlertCircle,
    exact: false,
  },
];

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function LearnShell({
  children,
  user,
  hasWorkspace,
  isPlatformAdmin,
  hasPendingTeacherRequest,
}: LearnShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);

  const initials = getInitials(user.fullName, user.email);

  function isActive(href: string, exact: boolean) {
    if (href === "/learn" && pathname.startsWith("/learn/classrooms")) {
      return true;
    }
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="min-h-screen bg-transparent flex flex-col">
      {/* Desktop & Mobile Topbar (Playful Claymorphism Floating Header) */}
      <header className="sticky top-0 z-20 px-3 pt-2.5 sm:px-6">
        <div className="clay-panel mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-5 bg-card/92 backdrop-blur-md">
          <div className="flex items-center gap-6">
            <Link
              href="/learn"
              className="inline-flex items-center gap-2.5 text-foreground font-heading font-extrabold tracking-tight whitespace-nowrap shrink-0"
            >
              <PixelLogo size={34} />
              <span className="text-base sm:text-lg">
                Manabi<span className="text-primary">LMS</span>
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-1.5">
              {DESKTOP_NAV.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href, item.exact);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-2xl px-3.5 py-2 text-sm font-bold transition-all min-h-10 whitespace-nowrap shrink-0",
                      active
                        ? "bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <ThemeQuickToggle />
            {isPlatformAdmin && (
              <Link
                href="/admin"
                prefetch={true}
                className={cn(
                  buttonVariants({ variant: "secondary", size: "sm" }),
                  "inline-flex min-h-10 whitespace-nowrap shrink-0"
                )}
              >
                <ShieldCheck className="mr-1.5 h-4 w-4 text-primary" />
                <span>Quản trị</span>
              </Link>
            )}
            {hasWorkspace && (
              <Link
                href="/studio"
                prefetch={true}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "hidden sm:inline-flex min-h-10 whitespace-nowrap shrink-0"
                )}
              >
                <Presentation className="mr-1.5 h-4 w-4 text-primary" />
                Teacher Studio
                <ArrowLeftRight className="ml-1.5 h-3.5 w-3.5 opacity-70" />
              </Link>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    className="clay-btn-soft hidden md:inline-flex items-center gap-2 rounded-full p-1 pr-3 min-h-10 cursor-pointer"
                  />
                }
              >
                <Avatar className="h-8 w-8">
                  <AvatarImage
                    src={user.avatarUrl ?? undefined}
                    alt={user.fullName}
                  />
                  <AvatarFallback className="bg-accent text-accent-foreground text-xs font-semibold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="max-w-[120px] truncate text-sm font-medium text-foreground">
                  {user.fullName || "Học viên"}
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>
                    <p className="truncate font-semibold text-foreground">
                      {user.fullName || "Học viên"}
                    </p>
                    <p className="truncate text-xs font-normal text-muted-foreground">
                      {user.email}
                    </p>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                {hasWorkspace ? (
                  <DropdownMenuItem onClick={() => router.push("/studio")}>
                    <Presentation className="mr-2 h-4 w-4 text-indigo-600" />
                    Chuyển sang Teacher Studio
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    onClick={() => router.push("/learn/become-teacher")}
                    className="justify-between"
                  >
                    <span className="inline-flex items-center">
                      <Presentation className="mr-2 h-4 w-4 text-indigo-600" />
                      Đăng ký làm Giáo viên
                    </span>
                    {hasPendingTeacherRequest && (
                      <span className="text-[11px] font-medium text-amber-600">
                        Chờ duyệt
                      </span>
                    )}
                  </DropdownMenuItem>
                )}
                {isPlatformAdmin && (
                  <DropdownMenuItem onClick={() => router.push("/admin")}>
                    <ShieldCheck className="mr-2 h-4 w-4 text-primary" />
                    Quản trị hệ thống
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-rose-600 dark:text-rose-400 focus:text-rose-600 dark:focus:text-rose-300 focus:bg-rose-500/10"
                  onClick={() => {
                    void signOutAction();
                  }}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Đăng xuất
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Main Content — thêm padding-bottom trên mobile cho Bottom Tab Bar */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6 pb-24 sm:px-6 md:pb-8">
        {children}
      </main>

      {/* Mobile Bottom Tab Bar (4 mục: Lớp học, Góc Game, Sổ lỗi sai, Hồ sơ) */}
      <nav
        aria-label="Điều hướng chính học sinh"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border bg-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-16">
          <Link
            href="/learn"
            prefetch={true}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[11px] font-medium min-h-11",
              isActive("/learn", true)
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <GraduationCap className="h-5 w-5" />
            <span>Lớp học</span>
          </Link>

          <Link
            href="/learn/arcade"
            prefetch={true}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[11px] font-medium min-h-11",
              isActive("/learn/arcade", false)
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Gamepad2 className="h-5 w-5" />
            <span>Góc Game</span>
          </Link>

          <Link
            href="/learn/mistakes"
            prefetch={true}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[11px] font-medium min-h-11",
              isActive("/learn/mistakes", false)
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <AlertCircle className="h-5 w-5" />
            <span>Sổ lỗi sai</span>
          </Link>

          <Sheet open={profileOpen} onOpenChange={setProfileOpen}>
            <SheetTrigger
              render={
                <button
                  type="button"
                  className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground min-h-11"
                />
              }
            >
              <User className="h-5 w-5" />
              <span>Hồ sơ</span>
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-2xl bg-card text-card-foreground pb-8 px-5">
              <SheetHeader className="text-left">
                <SheetTitle>Tài khoản của bạn</SheetTitle>
              </SheetHeader>
              <div className="mt-4 space-y-4">
                <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3">
                  <Avatar className="h-11 w-11">
                    <AvatarImage
                      src={user.avatarUrl ?? undefined}
                      alt={user.fullName}
                    />
                    <AvatarFallback className="bg-accent text-accent-foreground font-semibold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-foreground">
                      {user.fullName || "Học viên"}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {user.email}
                    </p>
                  </div>
                </div>

                <Separator />

                {hasWorkspace ? (
                  <Link
                    href="/studio"
                    prefetch={true}
                    onClick={() => setProfileOpen(false)}
                    className={cn(
                      buttonVariants({ variant: "secondary" }),
                      "w-full justify-start min-h-11"
                    )}
                  >
                    <Presentation className="mr-2 h-4 w-4 text-primary" />
                    Chuyển sang Teacher Studio
                  </Link>
                ) : (
                  <Link
                    href="/learn/become-teacher"
                    onClick={() => setProfileOpen(false)}
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "w-full justify-between min-h-11"
                    )}
                  >
                    <span className="inline-flex items-center">
                      <Presentation className="mr-2 h-4 w-4 text-primary" />
                      Đăng ký làm Giáo viên
                    </span>
                    {hasPendingTeacherRequest && (
                      <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                        Chờ duyệt
                      </span>
                    )}
                  </Link>
                )}

                {isPlatformAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setProfileOpen(false)}
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "w-full justify-start min-h-11"
                    )}
                  >
                    <ShieldCheck className="mr-2 h-4 w-4 text-primary" />
                    Quản trị hệ thống
                  </Link>
                )}

                <form action={signOutAction}>
                  <Button
                    type="submit"
                    variant="destructive"
                    className="w-full justify-start min-h-11"
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    Đăng xuất
                  </Button>
                </form>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </div>
  );
}
