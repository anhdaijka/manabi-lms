import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { LoginForm } from "@/components/auth/login-form";
import { JoinClassInput } from "@/components/learn/join-class-input";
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
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-8 px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-slate-900 font-semibold tracking-tight whitespace-nowrap shrink-0"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <BookOpen className="h-5 w-5" />
            </span>
            <span className="text-lg">
              Manabi<span className="text-emerald-600">LMS</span>
            </span>
          </Link>

          <Link
            href="/register"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "min-h-10 border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            )}
          >
            Tạo tài khoản
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-10 lg:gap-14 items-center">
            {/* Cột trái: Nhận diện gọn & Ô nhập mã lớp trực diện */}
            <div className="space-y-7">
              <div className="space-y-3">
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-[1.2] text-balance">
                  Không gian học tập gọn gàng,{" "}
                  <span className="text-emerald-600">rõ lộ trình từng buổi.</span>
                </h1>
                <p className="max-w-lg text-base text-slate-600 leading-relaxed">
                  Nhập mã lớp giáo viên gửi để tham gia ngay, hoặc đăng nhập để
                  tiếp tục bài giảng, Flashcard và bài tập của bạn.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="space-y-0.5">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Học sinh đã có mã lớp?
                  </h2>
                  <p className="text-xs text-slate-500">
                    Nhập mã mời (ví dụ: LAN-N4K05) để xem thông tin và xin vào lớp.
                  </p>
                </div>
                <JoinClassInput />
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                <span>Bài giảng có phiên âm</span>
                <span aria-hidden="true">·</span>
                <span>Flashcard lật thẻ</span>
                <span aria-hidden="true">·</span>
                <span>Bài tập 4 kỹ năng</span>
                <span aria-hidden="true">·</span>
                <span>Sổ tay lỗi sai</span>
              </div>
            </div>

            {/* Cột phải: Màn hình đăng nhập trực diện */}
            <div className="w-full flex justify-center lg:justify-end">
              <LoginForm />
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200/80 bg-white py-4 text-center text-xs text-slate-400">
        ManabiLMS
      </footer>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex flex-col">
          <div className="h-16 border-b border-slate-200 bg-white px-6 flex items-center justify-between">
            <Skeleton className="h-8 w-36" />
            <Skeleton className="h-9 w-28" />
          </div>
          <div className="flex-1 flex items-center justify-center px-4">
            <div className="mx-auto w-full max-w-5xl grid grid-cols-1 lg:grid-cols-[1fr_420px] gap-12 items-center">
              <div className="space-y-4">
                <Skeleton className="h-10 w-3/4" />
                <Skeleton className="h-5 w-full max-w-md" />
                <Skeleton className="h-28 w-full rounded-2xl" />
              </div>
              <Skeleton className="h-[440px] w-full rounded-2xl" />
            </div>
          </div>
        </div>
      }
    >
      <HomeGatewayLoader />
    </Suspense>
  );
}
