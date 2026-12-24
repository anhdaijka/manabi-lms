import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";
import { createCacheClient, getClaimsUser } from "@/lib/supabase/server";
import { resolveUserAccess } from "@/lib/auth/rbac";
import {
  getActiveWorkspaceCookie,
  resolveStudioWorkspaceContext,
} from "@/lib/auth/active-workspace";
import {
  ClassroomsClient,
  type ClassroomListItem,
} from "@/components/studio/classrooms-client";
import { Skeleton } from "@/components/ui/skeleton";

type StudioClassroomsData =
  | { status: "unauthenticated" }
  | { status: "no_workspace" }
  | {
      status: "ok";
      workspaceId: string;
      canEdit: boolean;
      courses: Array<{ id: string; title: string }>;
      classrooms: ClassroomListItem[];
    };

async function getStudioClassroomsData(
  preferredWorkspaceId: string | null
): Promise<StudioClassroomsData> {
  "use cache: private";
  cacheLife({ stale: 60 });

  const supabase = await createCacheClient();
  const user = await getClaimsUser(supabase);
  if (!user) return { status: "unauthenticated" };

  const access = await resolveUserAccess(supabase, user.id);
  const wsContext = await resolveStudioWorkspaceContext(
    supabase,
    user.id,
    access.systemRole,
    preferredWorkspaceId
  );

  const workspace = wsContext.activeWorkspace;
  if (!workspace) return { status: "no_workspace" };

  const [coursesRes, classroomsRes] = await Promise.all([
    supabase
      .from("courses")
      .select("id, title")
      .eq("workspace_id", workspace.id)
      .eq("is_archived", false)
      .order("title", { ascending: true }),
    supabase
      .from("classrooms")
      .select(
        "id, name, description, course_id, invite_code, require_approval, is_active, courses ( title ), enrollments ( status )"
      )
      .eq("workspace_id", workspace.id)
      .order("created_at", { ascending: false }),
  ]);

  const classrooms: ClassroomListItem[] = (classroomsRes.data ?? []).map((c) => {
    const courseTitle =
      c.courses && !Array.isArray(c.courses) ? c.courses.title : "—";
    const enrollments = Array.isArray(c.enrollments) ? c.enrollments : [];
    return {
      id: c.id,
      name: c.name,
      description: c.description ?? null,
      course_id: c.course_id,
      course_title: courseTitle,
      invite_code: c.invite_code,
      require_approval: c.require_approval,
      is_active: c.is_active,
      active_students: enrollments.filter((e) => e.status === "active").length,
      pending_students: enrollments.filter((e) => e.status === "pending").length,
    };
  });

  return {
    status: "ok",
    workspaceId: workspace.id,
    canEdit:
      access.isPlatformAdmin ||
      workspace.role === "owner" ||
      workspace.role === "co_teacher",
    courses: coursesRes.data ?? [],
    classrooms,
  };
}

async function StudioClassroomsLoader() {
  const preferredWorkspaceId = await getActiveWorkspaceCookie();
  const data = await getStudioClassroomsData(preferredWorkspaceId);
  if (data.status === "unauthenticated") {
    redirect("/login?redirect=%2Fstudio%2Fclassrooms");
  }
  if (data.status === "no_workspace") {
    return null;
  }

  return (
    <ClassroomsClient
      workspaceId={data.workspaceId}
      canEdit={data.canEdit}
      courses={data.courses}
      classrooms={data.classrooms}
    />
  );
}

export default function StudioClassroomsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="flex justify-between">
            <Skeleton className="h-8 w-52" />
            <Skeleton className="h-11 w-40" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <Skeleton className="h-48 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <StudioClassroomsLoader />
    </Suspense>
  );
}
