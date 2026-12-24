import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_JP } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const notoSansJP = Noto_Sans_JP({
  variable: "--font-noto-sans-jp",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ManabiLMS — Micro-LMS & Bài tập Tương tác 4 Kỹ năng",
    template: "%s | ManabiLMS",
  },
  description:
    "Nền tảng quản lý giáo trình, lớp học và bài tập tương tác 4 kỹ năng tối ưu cho Giáo viên độc lập & Tiếng Nhật JLPT.",
  manifest: "/manifest.json",
  applicationName: "ManabiLMS",
};

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${inter.variable} ${notoSansJP.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-slate-50 font-sans text-slate-900 flex flex-col overflow-x-clip">
        {children}
        <Toaster theme="light" richColors position="top-right" />
      </body>
    </html>
  );
}
