import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LoginForm } from "@/components/auth/login-form";
import { JoinClassInput } from "@/components/learn/join-class-input";
import { PixelLogo } from "@/components/shared/pixel-logo";
import { ThemeQuickToggle } from "@/components/atmosphere/theme-quick-toggle";
import { HomeMascotWelcome } from "@/components/home/home-mascot-welcome";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

async function HomeGatewayLoader(): Promise<React.ReactNode> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const [profileRes, membershipRes, enrollmentRes, adminRes] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("default_portal")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("workspace_members")
          .select("workspace_id", { count: "exact", head: true })
          .eq("user_id", user.id),
        supabase
          .from("enrollments")
          .select("id", { count: "exact", head: true })
          .eq("student_id", user.id),
        supabase.rpc("is_platform_admin"),
      ]);

    const hasWorkspace = (membershipRes.count ?? 0) > 0;
    const hasEnrollment = (enrollmentRes.count ?? 0) > 0;
    const isPlatformAdmin = !adminRes.error && adminRes.data === true;

    if (!hasWorkspace && !hasEnrollment) {
      return redirect(isPlatformAdmin ? "/admin" : "/learn");
    }
    if (hasWorkspace && !hasEnrollment) {
      return redirect("/studio");
    }
    if (!hasWorkspace && hasEnrollment) {
      return redirect("/learn");
    }
    return redirect(
      profileRes.data?.default_portal === "studio" ? "/studio" : "/learn"
    );
  }

  return (
    <div className="min-h-screen bg-transparent flex flex-col">
      <header className="sticky top-0 z-20 px-4 pt-3 sm:px-6">
        <div className="clay-panel mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-5 bg-card/90 backdrop-blur-md">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-foreground font-heading font-extrabold tracking-tight whitespace-nowrap shrink-0"
          >
            <PixelLogo size={36} />
            <span className="text-lg">
              Manabi<span className="text-primary">LMS</span>
            </span>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeQuickToggle />
            <Link
              href="/register"
              className={cn(
                buttonVariants({ variant: "default", size: "sm" }),
                "min-h-10 px-4 whitespace-nowrap shrink-0"
              )}
            >
              Tạo tài khoản
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-8 lg:gap-10 items-center">
            <div className="space-y-6">
              <div className="space-y-2.5">
                <h1 className="font-heading text-3xl sm:text-5xl font-black tracking-tight text-foreground leading-[1.15] text-balance">
                  Học ngoại ngữ sống động,{" "}
                  <span className="text-primary">rõ lộ trình từng buổi.</span>
                </h1>
                <p className="max-w-md text-sm sm:text-base text-muted-foreground">
                  Vào lớp bằng mã mời hoặc đăng nhập để bắt đầu ngay.
                </p>
              </div>

              <HomeMascotWelcome />

              <div className="clay-card p-5 space-y-3">
                <h2 className="font-heading text-sm font-extrabold text-foreground">
                  Vào lớp bằng mã mời
                </h2>
                <JoinClassInput />
              </div>
            </div>

            {/* Cột phải: Màn hình đăng nhập Claymorphism trực diện */}
            <div className="w-full flex justify-center lg:justify-end">
              <LoginForm />
            </div>
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs font-medium text-muted-foreground">
        ManabiLMS
      </footer>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex flex-col">
          <div className="px-4 pt-3 sm:px-6">
            <div className="mx-auto h-16 max-w-5xl rounded-2xl bg-card px-6 flex items-center justify-between shadow-(--clay-shadow-sm)">
              <Skeleton className="h-8 w-36 rounded-xl" />
              <Skeleton className="h-9 w-28 rounded-xl" />
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center px-4">
            <div className="mx-auto w-full max-w-5xl grid grid-cols-1 lg:grid-cols-[1fr_420px] gap-10 items-center">
              <div className="space-y-4">
                <Skeleton className="h-12 w-3/4 rounded-2xl" />
                <Skeleton className="h-44 w-full rounded-[1.75rem]" />
                <Skeleton className="h-28 w-full rounded-[1.75rem]" />
              </div>
              <Skeleton className="h-[440px] w-full rounded-[1.75rem]" />
            </div>
          </div>
        </div>
      }
    >
      <HomeGatewayLoader />
    </Suspense>
  );
}
