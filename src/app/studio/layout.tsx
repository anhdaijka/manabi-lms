import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolveUserAccess } from "@/lib/auth/rbac";
import {
  getActiveWorkspaceCookie,
  resolveStudioWorkspaceContext,
} from "@/lib/auth/active-workspace";
import {
  StudioShell,
  type StudioWorkspaceItem,
} from "@/components/studio/studio-shell";
import { SuspendedAccountScreen } from "@/components/shared/suspended-account-screen";
import { Skeleton } from "@/components/ui/skeleton";

async function StudioShellLoader({
  children,
}: {
  children: React.ReactNode;
}) {
  const [supabase, preferredWorkspaceId] = await Promise.all([
    createClient(),
    getActiveWorkspaceCookie(),
  ]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=%2Fstudio");
  }

  const access = await resolveUserAccess(supabase, user.id);

  if (access.isSuspended) {
    return (
      <SuspendedAccountScreen
        email={access.email || user.email || ""}
        reason={access.suspendedReason}
      />
    );
  }

  // Học sinh không được vào Teacher Studio
  if (access.systemRole === "student") {
    redirect("/learn");
  }

  const wsContext = await resolveStudioWorkspaceContext(
    supabase,
    user.id,
    access.systemRole,
    preferredWorkspaceId
  );

  // Giáo viên thường nhưng chưa có Workspace nào -> về trang chờ / liên hệ Admin
  if (!wsContext.activeWorkspace && !access.isPlatformAdmin) {
    redirect("/login");
  }

  const workspaces: StudioWorkspaceItem[] = wsContext.workspaces.map((w) => ({
    id: w.id,
    name: w.name,
    slug: w.slug,
    role: w.role,
  }));

  const activeWorkspace: StudioWorkspaceItem | null = wsContext.activeWorkspace
    ? {
        id: wsContext.activeWorkspace.id,
        name: wsContext.activeWorkspace.name,
        slug: wsContext.activeWorkspace.slug,
        role: wsContext.activeWorkspace.role,
      }
    : null;

  return (
    <StudioShell
      user={{
        email: access.email || user.email || "",
        fullName: access.fullName,
        avatarUrl: access.avatarUrl,
      }}
      workspaces={workspaces}
      activeWorkspace={activeWorkspace}
      isPlatformAdmin={access.isPlatformAdmin}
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
