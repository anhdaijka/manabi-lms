import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ClassroomSubnav } from "@/components/studio/classroom-subnav";
import { ClassroomSettingsDialog } from "@/components/studio/classroom-settings-dialog";
import { Skeleton } from "@/components/ui/skeleton";

async function ClassroomLayoutLoader({
  params,
  children,
}: {
  params: Promise<{ classroomId: string }>;
  children: React.ReactNode;
}) {
  const { classroomId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      `/login?redirect=${encodeURIComponent(`/studio/classrooms/${classroomId}`)}`
    );
  }

  const { data: classroom } = await supabase
    .from("classrooms")
    .select(
      "id, workspace_id, name, description, invite_code, require_approval, is_active, start_date, end_date, courses ( title, subject_type ), enrollments ( status )"
    )
    .eq("id", classroomId)
    .maybeSingle();

  if (!classroom) notFound();

  const [membershipRes, adminRes] = await Promise.all([
    supabase
      .from("workspace_members")
      .select("role")
      .eq("workspace_id", classroom.workspace_id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.rpc("is_platform_admin"),
  ]);

  const isPlatformAdmin = !adminRes.error && adminRes.data === true;
  if (!membershipRes.data && !isPlatformAdmin) notFound();

  const canDeleteClassroom =
    isPlatformAdmin || membershipRes.data?.role === "owner";

  const courseTitle =
    classroom.courses && !Array.isArray(classroom.courses)
      ? classroom.courses.title
      : "";
  const pendingCount = Array.isArray(classroom.enrollments)
    ? classroom.enrollments.filter((e) => e.status === "pending").length
    : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/studio/classrooms"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Danh sách lớp học
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {classroom.name}
            </h1>
            {!classroom.is_active && (
              <span className="rounded-lg bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                Đang tạm đóng
              </span>
            )}
          </div>
          {courseTitle && (
            <p className="text-sm text-muted-foreground">Giáo trình: {courseTitle}</p>
          )}
        </div>

        <ClassroomSettingsDialog
          classroom={{
            id: classroom.id,
            name: classroom.name,
            description: classroom.description ?? "",
            inviteCode: classroom.invite_code,
            requireApproval: classroom.require_approval,
            isActive: classroom.is_active,
            startDate: classroom.start_date ?? "",
            endDate: classroom.end_date ?? "",
          }}
          canDelete={canDeleteClassroom}
        />
      </div>

      <ClassroomSubnav
        classroomId={classroom.id}
        inviteCode={classroom.invite_code}
        pendingCount={pendingCount}
      />

      {children}
    </div>
  );
}

export default function ClassroomLayout({
  params,
  children,
}: {
  params: Promise<{ classroomId: string }>;
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <ClassroomLayoutLoader params={params}>{children}</ClassroomLayoutLoader>
    </Suspense>
  );
}
