import Link from "next/link";
import { BookOpen, GraduationCap, Home, Presentation } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/50 p-4">
      <Card className="w-full max-w-lg border-border bg-card shadow-sm">
        <CardContent className="p-8 text-center space-y-5">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
            <BookOpen className="h-6 w-6" />
          </span>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
              Lỗi 404
            </p>
            <h1 className="text-2xl font-bold text-foreground">
              Không tìm thấy trang này
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Đường dẫn có thể đã thay đổi, bạn chưa được cấp quyền truy cập,
              hoặc bài học đang tạm khóa.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <Link
              href="/"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "w-full sm:w-auto min-h-11"
              )}
            >
              <Home className="mr-2 h-4 w-4" />
              Trang chủ
            </Link>
            <Link
              href="/studio"
              className={cn(
                buttonVariants(),
                "w-full sm:w-auto min-h-11 bg-indigo-600 text-white hover:bg-indigo-700"
              )}
            >
              <Presentation className="mr-2 h-4 w-4" />
              Teacher Studio
            </Link>
            <Link
              href="/learn"
              className={cn(
                buttonVariants(),
                "w-full sm:w-auto min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
              )}
            >
              <GraduationCap className="mr-2 h-4 w-4" />
              Trang học sinh
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
