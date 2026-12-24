import Link from "next/link";
import { BookOpen } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="w-full px-4 sm:px-6 h-16 flex items-center justify-between border-b border-slate-200 bg-white/80 backdrop-blur-sm">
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
        <Link
          href="/"
          className="text-sm text-slate-600 hover:text-slate-900 transition-colors"
        >
          Trang chủ
        </Link>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        {children}
      </main>
    </div>
  );
}
