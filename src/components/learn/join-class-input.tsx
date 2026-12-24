"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function JoinClassInput() {
  const router = useRouter();
  const [code, setCode] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (cleaned.length < 4) {
      toast.error("Vui lòng nhập mã lớp hợp lệ (tối thiểu 4 ký tự).");
      return;
    }
    router.push(`/join/${encodeURIComponent(cleaned)}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col sm:flex-row gap-2.5 w-full max-w-md"
    >
      <div className="relative flex-1">
        <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Nhập mã lớp (VD: LAN-N4K05)"
          className="min-h-11 pl-9 font-mono uppercase tracking-wider bg-white"
          maxLength={24}
        />
      </div>
      <Button
        type="submit"
        className="min-h-11 bg-emerald-600 text-white hover:bg-emerald-700 shrink-0"
      >
        Tham gia lớp
        <ArrowRight className="ml-2 h-4 w-4" />
      </Button>
    </form>
  );
}
