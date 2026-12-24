"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Copy, Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface ClassroomSubnavProps {
  classroomId: string;
  inviteCode: string;
  pendingCount: number;
}

export function ClassroomSubnav({
  classroomId,
  inviteCode,
  pendingCount,
}: ClassroomSubnavProps) {
  const pathname = usePathname();
  const [copied, setCopied] = useState(false);

  const base = `/studio/classrooms/${classroomId}`;
  const tabs = [
    { href: base, label: "Tổng quan / Ma trận", exact: true },
    {
      href: `${base}/students`,
      label: pendingCount > 0 ? `Học sinh (${pendingCount} chờ)` : "Học sinh",
      exact: false,
    },
    { href: `${base}/schedule`, label: "Lộ trình & Hạn", exact: false },
    { href: `${base}/analytics`, label: "Phân tích lỗi", exact: false },
    { href: `${base}/sessions`, label: "Buổi học", exact: false },
  ];

  async function copyInvite() {
    const url = `${window.location.origin}/join/${inviteCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Đã copy link mời lớp!");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.info(url);
    }
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
      <nav className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
        {tabs.map((tab) => {
          const active = tab.exact
            ? pathname === tab.href
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors min-h-10 inline-flex items-center",
                active
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={() => void copyInvite()}
        className="inline-flex items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 shrink-0 min-h-10"
      >
        <span className="font-mono">{inviteCode}</span>
        {copied ? (
          <Check className="h-3.5 w-3.5" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
      </button>
    </div>
  );
}
