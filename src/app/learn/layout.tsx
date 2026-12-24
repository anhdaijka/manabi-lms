import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";
import { createCacheClient, getClaimsUser } from "@/lib/supabase/server";
import { LearnShell } from "@/components/learn/learn-shell";
import { Skeleton } from "@/components/ui/skeleton";

type LearnShellData =
  | { status: "unauthenticated" }
  | {
      status: "ok";
      user: {
        email: string;
        fullName: string;
        avatarUrl: string | null;
      };
      hasWorkspace: boolean;
      isPlatformAdmin: boolean;
      hasPendingTeacherRequest: boolean;
    };

async function getLearnShellData(): Promise<LearnShellData> {
  "use cache: private";
  cacheLife({ stale: 60 });

  const supabase = await createCacheClient();
  const user = await getClaimsUser(supabase);
  if (!user) return { status: "unauthenticated" };

  const [profileRes, membershipRes, adminRes, pendingReqRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, avatar_url, email")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("workspace_members")
      .select("workspace_id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase.rpc("is_platform_admin"),
    supabase
      .from("teacher_requests")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "pending"),
  ]);

  return {
    status: "ok",
    user: {
      email: profileRes.data?.email ?? user.email,
      fullName: profileRes.data?.full_name ?? "",
      avatarUrl: profileRes.data?.avatar_url ?? null,
    },
    hasWorkspace: (membershipRes.count ?? 0) > 0,
    isPlatformAdmin: !adminRes.error && Boolean(adminRes.data),
    hasPendingTeacherRequest:
      !pendingReqRes.error && (pendingReqRes.count ?? 0) > 0,
  };
}

async function LearnShellLoader({ children }: { children: React.ReactNode }) {
  const data = await getLearnShellData();
  if (data.status === "unauthenticated") {
    redirect("/login?redirect=%2Flearn");
  }

  return (
    <LearnShell
      user={data.user}
      hasWorkspace={data.hasWorkspace}
      isPlatformAdmin={data.isPlatformAdmin}
      hasPendingTeacherRequest={data.hasPendingTeacherRequest}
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
        <div className="min-h-screen bg-slate-50 flex flex-col">
          <div className="h-16 border-b border-slate-200 bg-white px-6 flex items-center justify-between">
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
