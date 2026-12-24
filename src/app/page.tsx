import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Layers,
  Presentation,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { JoinClassInput } from "@/components/learn/join-class-input";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

async function HomeHeaderActions() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const [membershipRes, adminRes] = await Promise.all([
      supabase
        .from("workspace_members")
        .select("workspace_id", { count: "exact", head: true })
        .eq("user_id", user.id),
      supabase.rpc("is_platform_admin"),
    ]);

    const hasWorkspace = (membershipRes.count ?? 0) > 0;
    const isPlatformAdmin = !adminRes.error && adminRes.data === true;

    return (
      <>
        <Link
          href="/learn"
          className={cn(
            buttonVariants({
              variant: hasWorkspace ? "outline" : "default",
              size: "sm",
            }),
            hasWorkspace
              ? "min-h-10"
              : "min-h-10 bg-emerald-600 text-white hover:bg-emerald-700"
          )}
        >
          {hasWorkspace ? "Học sinh" : "Vào lớp học"}
        </Link>
        {hasWorkspace && (
          <Link
            href="/studio"
            className={cn(
              buttonVariants({ size: "sm" }),
              "min-h-10 bg-indigo-600 text-white hover:bg-indigo-700"
            )}
          >
            Teacher Studio
          </Link>
        )}
        {isPlatformAdmin && (
          <Link
            href="/admin"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "min-h-10 border-slate-300 text-slate-700"
            )}
          >
            Quản trị
          </Link>
        )}
      </>
    );
  }

  return (
    <>
      <Link
        href="/login"
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "min-h-10"
        )}
      >
        Đăng nhập
      </Link>
      <Link
        href="/register"
        className={cn(
          buttonVariants({ size: "sm" }),
          "min-h-10 bg-emerald-600 text-white hover:bg-emerald-700"
        )}
      >
        Bắt đầu miễn phí
      </Link>
    </>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-slate-900 font-semibold tracking-tight"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <BookOpen className="h-5 w-5" />
            </span>
            <span className="text-lg">
              Manabi<span className="text-emerald-600">LMS</span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Suspense
              fallback={
                <>
                  <Link
                    href="/login"
                    className={cn(
                      buttonVariants({ variant: "ghost", size: "sm" }),
                      "min-h-10"
                    )}
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    href="/register"
                    className={cn(
                      buttonVariants({ size: "sm" }),
                      "min-h-10 bg-emerald-600 text-white hover:bg-emerald-700"
                    )}
                  >
                    Bắt đầu miễn phí
                  </Link>
                </>
              }
            >
              <HomeHeaderActions />
            </Suspense>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-18 text-center space-y-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-medium text-emerald-700">
            <Sparkles className="h-3.5 w-3.5" />
            Micro-LMS &amp; Bài tập tương tác 4 kỹ năng
          </span>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-tight">
            Dạy có lộ trình bài bản.
            <br />
            <span className="text-emerald-600">Chấm bài nhanh gấp 5 lần.</span>
          </h1>

          <p className="mx-auto max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed">
            Nền tảng dành riêng cho giáo viên độc lập &amp; gia sư — tối ưu chuyên
            sâu cho Tiếng Nhật JLPT với Furigana, Slide nhúng trực tiếp, bài tập
            Nghe – Nói – Đọc – Viết và Sổ tay lỗi sai thông minh.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              href="/register"
              className={cn(
                buttonVariants({ size: "lg" }),
                "w-full sm:w-auto min-h-12 px-6 bg-emerald-600 text-white hover:bg-emerald-700 text-base"
              )}
            >
              <GraduationCap className="mr-2 h-5 w-5" />
              Bắt đầu học miễn phí
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "w-full sm:w-auto min-h-12 px-6 border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-base"
              )}
            >
              Đăng nhập
            </Link>
          </div>

          {/* Quick Join Box for Students */}
          <div className="mx-auto max-w-lg rounded-2xl border border-emerald-200 bg-white p-4 sm:p-5 shadow-xs space-y-2.5 text-left">
            <p className="text-sm font-semibold text-slate-900">
              Học sinh đã có mã lớp?
            </p>
            <JoinClassInput />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 shadow-xs">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Layers className="h-5 w-5" />
              </span>
              <h2 className="font-semibold text-slate-900">
                Soạn 1 lần, dạy nhiều lớp
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Nhúng Slide Canva/Google Slides, PDF, Audio, Flashcard và Quiz 6
                dạng. Mở khóa từng tuần riêng biệt cho mỗi lớp học.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 shadow-xs">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <h2 className="font-semibold text-slate-900">
                Đủ 4 kỹ năng &amp; Sổ lỗi sai
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Học sinh làm bài Đọc/Nghe hiểu Split-view trên PC, nộp ghi âm
                Kaiwa hoặc ảnh chụp vở nén WebP trực tiếp từ điện thoại.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 shadow-xs">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Presentation className="h-5 w-5" />
              </span>
              <h2 className="font-semibold text-slate-900">
                Bám sát lớp &amp; Báo cáo Zalo
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Ma trận tiến độ 5 màu, hàng đợi chấm bài siêu tốc và nút copy
                báo cáo chuẩn format gửi phụ huynh chỉ trong 3 giây.
              </p>
            </div>
          </div>
        </section>

        {/* Quick-Start Guide (T-047) */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-1">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                Bắt đầu trong 3 bước đơn giản
              </h2>
              <p className="text-sm text-slate-500">
                Không cần cài đặt phức tạp — dùng mượt trên cả máy tính và điện thoại.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-5 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                  Dành cho Giáo viên
                </p>
                <ol className="space-y-2.5 text-sm text-slate-700">
                  <li className="flex gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                      1
                    </span>
                    <span>
                      Đăng ký tài khoản, sau đó gửi yêu cầu làm Giáo viên hoặc
                      nhập Mã mời giáo viên.
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                      2
                    </span>
                    <span>
                      Soạn giáo trình hoặc bấm{" "}
                      <strong className="font-semibold text-slate-900">
                        Nạp khóa mẫu JLPT N4
                      </strong>{" "}
                      để trải nghiệm đủ 6 dạng câu hỏi ngay lập tức.
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                      3
                    </span>
                    <span>
                      Mở lớp, gửi mã mời qua Zalo &amp; theo dõi Ma trận tiến độ 5 màu.
                    </span>
                  </li>
                </ol>
              </div>

              <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-5 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Dành cho Học sinh
                </p>
                <ol className="space-y-2.5 text-sm text-slate-700">
                  <li className="flex gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                      1
                    </span>
                    <span>Nhập mã lớp giáo viên gửi ở khung phía trên để xin vào lớp.</span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                      2
                    </span>
                    <span>
                      Học theo lộ trình từng tuần, lật Flashcard, làm Quiz &amp; nộp ghi âm Kaiwa.
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                      3
                    </span>
                    <span>
                      Ôn lại các câu sai trong Sổ lỗi sai cho đến khi làm chủ 2/2.
                    </span>
                  </li>
                </ol>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        ManabiLMS — Built for independent teachers &amp; learners.
      </footer>
    </div>
  );
}
