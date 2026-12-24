import { ShieldAlert, LogOut } from "lucide-react";
import { signOutAction } from "@/lib/actions/auth";
import { PixelLogo } from "@/components/shared/pixel-logo";
import { Button } from "@/components/ui/button";

interface SuspendedAccountScreenProps {
  email: string;
  reason?: string | null;
}

export function SuspendedAccountScreen({
  email,
  reason,
}: SuspendedAccountScreenProps) {
  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      <div className="w-full max-w-md clay-card p-6 sm:p-8 shadow-lg text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400">
          <ShieldAlert className="h-7 w-7" />
        </div>

        <div className="space-y-1.5">
          <div className="inline-flex items-center justify-center gap-2 text-xs font-semibold text-muted-foreground">
            <PixelLogo size={18} />
            ManabiLMS
          </div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Tài khoản đang tạm khóa
          </h1>
          <p className="text-sm text-muted-foreground">
            Tài khoản <span className="font-medium text-foreground">{email}</span>{" "}
            hiện đã bị Quản trị viên tạm ngưng quyền truy cập.
          </p>
        </div>

        {reason && (
          <div className="rounded-xl border border-border bg-muted/50 p-3.5 text-left text-xs">
            <p className="font-semibold text-foreground mb-1">
              Lý do từ Quản trị viên:
            </p>
            <p className="text-muted-foreground leading-relaxed">{reason}</p>
          </div>
        )}

        <form action={signOutAction}>
          <Button type="submit" variant="outline" className="w-full min-h-11 gap-2">
            <LogOut className="h-4 w-4" />
            Đăng xuất khỏi tài khoản
          </Button>
        </form>
      </div>
    </div>
  );
}
