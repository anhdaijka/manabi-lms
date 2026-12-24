import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen, GraduationCap, LogOut, Presentation, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { signOutAction } from "@/lib/actions/auth";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeQuickToggle } from "@/components/atmosphere/theme-quick-toggle";
import { cn } from "@/lib/utils";

async function AdminLayoutGuard({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=%2Fadmin");
  }

  const [adminRes, membershipRes, profileRes] = await Promise.all([
    supabase.rpc("is_platform_admin"),
    supabase
      .from("workspace_members")
      .select("workspace_id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("profiles")
      .select("full_name, email")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  if (adminRes.error || adminRes.data !== true) {
    redirect("/learn");
  }

  const hasWorkspace = (membershipRes.count ?? 0) > 0;
  const adminLabel =
    profileRes.data?.full_name || profileRes.data?.email || user.email || "Admin";

  return (
    <div className="min-h-screen bg-transparent flex flex-col">
      <header className="sticky top-0 z-20 border-b border-border bg-card/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 text-foreground font-semibold tracking-tight shrink-0"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <span className="text-sm sm:text-base">ManabiLMS</span>
            </Link>
            <span className="text-border" aria-hidden="true">
              /
            </span>
            <span className="truncate text-sm font-medium text-muted-foreground">
              Quản trị hệ thống
            </span>
          </div>

          <nav className="flex items-center gap-2">
            <ThemeQuickToggle />
            <Link
              href="/learn"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "min-h-9 text-muted-foreground hover:text-foreground"
              )}
            >
              <GraduationCap className="mr-1.5 h-4 w-4" />
              <span className="hidden sm:inline">Cổng học sinh</span>
            </Link>
            {hasWorkspace && (
              <Link
                href="/studio"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "min-h-9 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950"
                )}
              >
                <Presentation className="mr-1.5 h-4 w-4" />
                <span className="hidden sm:inline">Teacher Studio</span>
              </Link>
            )}
            <span className="hidden md:inline text-xs text-muted-foreground px-1">
              {adminLabel}
            </span>
            <form action={signOutAction}>
              <button
                type="submit"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "min-h-9 border-border text-foreground hover:bg-muted"
                )}
                aria-label="Đăng xuất"
              >
                <LogOut className="h-4 w-4 sm:mr-1.5" />
                <span className="hidden sm:inline">Đăng xuất</span>
              </button>
            </form>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50">
          <div className="h-14 border-b border-slate-200 bg-white px-4 sm:px-6 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-slate-400" />
              <Skeleton className="h-5 w-40" />
            </div>
            <Skeleton className="h-8 w-28" />
          </div>
          <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
            <Skeleton className="h-8 w-56" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
            </div>
            <Skeleton className="h-72 rounded-xl" />
          </div>
        </div>
      }
    >
      <AdminLayoutGuard>{children}</AdminLayoutGuard>
    </Suspense>
  );
}
