import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getHomePortalForRole, resolveUserAccess } from "@/lib/auth/rbac";
import { LearnShell } from "@/components/learn/learn-shell";
import { SuspendedAccountScreen } from "@/components/shared/suspended-account-screen";
import { Skeleton } from "@/components/ui/skeleton";

async function LearnShellLoader({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=%2Flearn");
  }

  const [access, pendingReqRes] = await Promise.all([
    resolveUserAccess(supabase, user.id),
    supabase
      .from("teacher_requests")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "pending"),
  ]);

  if (access.isSuspended) {
    return (
      <SuspendedAccountScreen
        email={access.email || user.email || ""}
        reason={access.suspendedReason}
      />
    );
  }

  // Cách ly cổng nghiêm ngặt: Teacher & Admin không sử dụng Cổng Học sinh (/learn)
  if (access.systemRole !== "student") {
    redirect(getHomePortalForRole(access.systemRole));
  }

  const hasPendingTeacherRequest =
    !pendingReqRes.error && (pendingReqRes.count ?? 0) > 0;

  return (
    <LearnShell
      user={{
        email: access.email || user.email || "",
        fullName: access.fullName,
        avatarUrl: access.avatarUrl,
      }}
      hasPendingTeacherRequest={hasPendingTeacherRequest}
    >
      {children}
    </LearnShell>
  );
}

export default function LearnLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex flex-col">
          <div className="h-16 border-b border-border bg-card px-6 flex items-center justify-between">
            <Skeleton className="h-8 w-36" />
            <Skeleton className="h-9 w-28 rounded-full" />
          </div>
          <div className="mx-auto w-full max-w-6xl px-4 py-6 space-y-4">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-56 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <LearnShellLoader>{children}</LearnShellLoader>
    </Suspense>
  );
}
