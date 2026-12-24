import Link from "next/link";
import { PixelLogo } from "@/components/shared/pixel-logo";
import { ThemeQuickToggle } from "@/components/atmosphere/theme-quick-toggle";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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
          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeQuickToggle />
            <Link
              href="/"
              className="clay-btn-soft inline-flex min-h-9 items-center px-3.5 text-sm font-semibold text-foreground whitespace-nowrap shrink-0"
            >
              Trang chủ
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        {children}
      </main>
    </div>
  );
}
