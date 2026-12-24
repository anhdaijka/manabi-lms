import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  ClassroomsClient,
  type ClassroomListItem,
} from "@/components/studio/classrooms-client";
import { Skeleton } from "@/components/ui/skeleton";

async function StudioClassroomsLoader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?redirect=%2Fstudio%2Fclassrooms");

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("role, workspace_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership) redirect("/onboarding");

  const [coursesRes, classroomsRes] = await Promise.all([
    supabase
      .from("courses")
      .select("id, title")
      .eq("workspace_id", membership.workspace_id)
      .eq("is_archived", false)
      .order("title", { ascending: true }),
    supabase
      .from("classrooms")
      .select(
        "id, name, description, course_id, invite_code, require_approval, is_active, courses ( title ), enrollments ( status )"
      )
      .eq("workspace_id", membership.workspace_id)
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

  return (
    <ClassroomsClient
      workspaceId={membership.workspace_id}
      canEdit={membership.role === "owner"}
      courses={coursesRes.data ?? []}
      classrooms={classrooms}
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
