import { Suspense } from "react";
import Link from "next/link";
import { BookOpen, SearchX } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { JoinClassroomClient } from "@/components/learn/join-classroom-client";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

async function JoinLoader({
  params,
}: {
  params: Promise<{ inviteCode: string }>;
}) {
  const { inviteCode } = await params;
  const decoded = decodeURIComponent(inviteCode).trim();
  const supabase = await createClient();

  const { data: lookup } = await supabase.rpc("lookup_classroom_by_invite_code", {
    p_invite_code: decoded,
  });

  if (!lookup || lookup.length === 0) {
    return (
      <Card className="w-full max-w-md bg-card border-border text-center">
        <CardContent className="py-12 space-y-4">
          <SearchX className="h-10 w-10 mx-auto text-muted-foreground/80" />
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-foreground">
              Không tìm thấy lớp học
            </h1>
            <p className="text-sm text-muted-foreground">
              Mã mời <strong className="font-mono">{decoded}</strong> không tồn
              tại hoặc lớp học đã đóng.
            </p>
          </div>
          <Link
            href="/learn"
            className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
          >
            Về Cổng Học sinh
          </Link>
        </CardContent>
      </Card>
    );
  }

  const cls = lookup[0];
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let existingStatus: "pending" | "active" | "archived" | null = null;
  if (user) {
    const { data: enrollment } = await supabase
      .from("enrollments")
      .select("status")
      .eq("classroom_id", cls.classroom_id)
      .eq("student_id", user.id)
      .maybeSingle();
    existingStatus = enrollment?.status ?? null;
  }

  return (
    <JoinClassroomClient
      inviteCode={decoded}
      classroom={cls}
      isAuthenticated={Boolean(user)}
      existingStatus={existingStatus}
    />
  );
}

export default function JoinClassroomPage({
  params,
}: {
  params: Promise<{ inviteCode: string }>;
}) {
  return (
    <div className="min-h-screen bg-muted/50 flex flex-col">
      <header className="w-full px-4 sm:px-6 h-16 flex items-center justify-between border-b border-border bg-card">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-foreground font-semibold"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <BookOpen className="h-5 w-5" />
          </span>
          <span className="text-lg">
            Manabi<span className="text-emerald-600">LMS</span>
          </span>
        </Link>
      </header>
      <main className="flex-1 flex items-center justify-center p-4">
        <Suspense fallback={<Skeleton className="h-72 w-full max-w-md rounded-xl" />}>
          <JoinLoader params={params} />
        </Suspense>
      </main>
    </div>
  );
}
