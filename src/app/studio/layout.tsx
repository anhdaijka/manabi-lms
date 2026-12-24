import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  StudioShell,
  type StudioWorkspaceItem,
} from "@/components/studio/studio-shell";
import { Skeleton } from "@/components/ui/skeleton";

async function StudioShellLoader({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=%2Fstudio");
  }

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

  if (workspaces.length === 0) {
    redirect("/onboarding");
  }

  const activeWorkspace = workspaces[0];

  return (
    <StudioShell
      user={{
        email: profileRes.data?.email ?? user.email ?? "",
        fullName: profileRes.data?.full_name ?? "",
        avatarUrl: profileRes.data?.avatar_url ?? null,
      }}
      workspaces={workspaces}
      activeWorkspace={activeWorkspace}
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
        <div className="min-h-screen bg-slate-50 flex">
          <div className="hidden lg:block w-64 border-r border-slate-200 bg-white p-4 space-y-3">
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
