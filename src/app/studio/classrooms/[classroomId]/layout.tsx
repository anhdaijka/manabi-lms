import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ClassroomSubnav } from "@/components/studio/classroom-subnav";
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
      "id, workspace_id, name, invite_code, courses ( title ), enrollments ( status )"
    )
    .eq("id", classroomId)
    .maybeSingle();

  if (!classroom) notFound();

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", classroom.workspace_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) notFound();

  const courseTitle =
    classroom.courses && !Array.isArray(classroom.courses)
      ? classroom.courses.title
      : "";
  const pendingCount = Array.isArray(classroom.enrollments)
    ? classroom.enrollments.filter((e) => e.status === "pending").length
    : 0;

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <Link
          href="/studio/classrooms"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Danh sách lớp học
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {classroom.name}
        </h1>
        {courseTitle && (
          <p className="text-sm text-muted-foreground">Giáo trình: {courseTitle}</p>
        )}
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
