"use client";

import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface RouteErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
  homeHref?: string;
  title?: string;
}

export function RouteError({
  error,
  reset,
  homeHref = "/",
  title = "Đã xảy ra lỗi khi tải trang",
}: RouteErrorProps) {
  return (
    <div className="flex min-h-[50vh] w-full items-center justify-center p-4">
      <Card className="w-full max-w-md border-border bg-card shadow-sm">
        <CardContent className="p-6 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-foreground">{title}</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Có sự cố tạm thời khi kết nối dữ liệu. Vui lòng thử tải lại hoặc
              quay về trang chính.
            </p>
            {error.digest && (
              <p className="text-[11px] font-mono text-muted-foreground/80">
                Mã tham chiếu: {error.digest}
              </p>
            )}
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <Button
              type="button"
              onClick={reset}
              className="w-full sm:w-auto min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Thử lại
            </Button>
            <Link
              href={homeHref}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "w-full sm:w-auto min-h-11"
              )}
            >
              <Home className="mr-2 h-4 w-4" />
              Về trang chủ
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
