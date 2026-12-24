import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_JP } from "next/font/google";
import { RootProviders } from "@/components/atmosphere/root-providers";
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
    default: "ManabiLMS — Micro-LMS & Bài tập Tương tác Đa ngôn ngữ",
    template: "%s | ManabiLMS",
  },
  description:
    "Nền tảng quản lý giáo trình, lớp học và bài tập tương tác 4 kỹ năng cho Tiếng Nhật, Anh, Trung, Hàn và Đa môn.",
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
      suppressHydrationWarning
      className={`${inter.variable} ${notoSansJP.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-background font-sans text-foreground flex flex-col overflow-x-clip">
        <RootProviders>{children}</RootProviders>
      </body>
    </html>
  );
}
