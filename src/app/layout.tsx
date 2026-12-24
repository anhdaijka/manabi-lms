import type { Metadata, Viewport } from "next";
import {
  JetBrains_Mono,
  Noto_Sans_JP,
  Nunito,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { RootProviders } from "@/components/atmosphere/root-providers";
import "./globals.css";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700", "800", "900"],
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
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

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ManabiLMS — Micro-LMS & Bài tập Tương tác Đa ngôn ngữ",
    template: "%s | ManabiLMS",
  },
  description:
    "Nền tảng quản lý giáo trình, lớp học, trò chơi học tập 2D và bài tập tương tác 4 kỹ năng cho Tiếng Nhật, Anh, Trung, Hàn và Đa môn.",
  manifest: "/manifest.json",
  applicationName: "ManabiLMS",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F2FA" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1021" },
  ],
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
      className={`${nunito.variable} ${plusJakartaSans.variable} ${notoSansJP.variable} ${jetBrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-background font-sans text-foreground flex flex-col overflow-x-clip">
        <RootProviders>{children}</RootProviders>
      </body>
    </html>
  );
}
