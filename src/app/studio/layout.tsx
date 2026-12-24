import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";
import {
  createCacheClient,
  createClient,
  getClaimsUser,
} from "@/lib/supabase/server";
import {
  StudioShell,
  type StudioWorkspaceItem,
} from "@/components/studio/studio-shell";
import { SuspendedAccountScreen } from "@/components/shared/suspended-account-screen";
import { Skeleton } from "@/components/ui/skeleton";

type StudioShellData =
  | { status: "unauthenticated" }
  | { status: "no_workspace" }
  | {
      status: "ok";
      userId: string;
      user: {
        email: string;
        fullName: string;
        avatarUrl: string | null;
      };
      workspaces: StudioWorkspaceItem[];
      activeWorkspace: StudioWorkspaceItem;
    };

async function getStudioShellData(): Promise<StudioShellData> {
  "use cache: private";
  cacheLife({ stale: 60 });

  const supabase = await createCacheClient();
  const user = await getClaimsUser(supabase);
  if (!user) return { status: "unauthenticated" };

  const [profileRes, membershipsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, avatar_url, email")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("workspace_members")
      .select("role, workspaces ( id, name, slug )")
      .eq("user_id", user.id),
  ]);

  const workspaces: StudioWorkspaceItem[] = (membershipsRes.data ?? [])
    .map((row) => {
      const ws = row.workspaces;
      if (!ws || Array.isArray(ws)) return null;
      return {
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        role: row.role,
      };
    })
    .filter((item): item is StudioWorkspaceItem => item !== null);

  if (workspaces.length === 0) return { status: "no_workspace" };

  return {
    status: "ok",
    userId: user.id,
    user: {
      email: profileRes.data?.email ?? user.email,
      fullName: profileRes.data?.full_name ?? "",
      avatarUrl: profileRes.data?.avatar_url ?? null,
    },
    workspaces,
    activeWorkspace: workspaces[0],
  };
}

async function StudioShellLoader({
  children,
}: {
  children: React.ReactNode;
}) {
  const [data, liveSupabase] = await Promise.all([
    getStudioShellData(),
    createClient(),
  ]);

  if (data.status === "unauthenticated") {
    redirect("/login?redirect=%2Fstudio");
  }
  if (data.status === "no_workspace") {
    redirect("/learn/become-teacher");
  }

  // Đọc quyền Admin & trạng thái tạm khóa trực tiếp (không cache 60s).
  const [adminRes, suspendRes] = await Promise.all([
    liveSupabase.rpc("is_platform_admin"),
    liveSupabase
      .from("profiles")
      .select("is_suspended, suspended_reason")
      .eq("id", data.userId)
      .maybeSingle(),
  ]);

  if (!suspendRes.error && suspendRes.data?.is_suspended === true) {
    return (
      <SuspendedAccountScreen
        email={data.user.email}
        reason={suspendRes.data.suspended_reason}
      />
    );
  }

  const isPlatformAdmin = !adminRes.error && adminRes.data === true;

  return (
    <StudioShell
      user={data.user}
      workspaces={data.workspaces}
      activeWorkspace={data.activeWorkspace}
      isPlatformAdmin={isPlatformAdmin}
    >
      {children}
    </StudioShell>
  );
}

export default function StudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex">
          <div className="hidden lg:block w-64 border-r border-border bg-card p-4 space-y-3">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
          <div className="flex-1 p-6 space-y-4">
            <Skeleton className="h-8 w-56" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
          </div>
        </div>
      }
    >
      <StudioShellLoader>{children}</StudioShellLoader>
    </Suspense>
  );
}
