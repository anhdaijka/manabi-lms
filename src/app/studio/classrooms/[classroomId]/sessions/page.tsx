import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AttendanceMapSchema } from "@/lib/schemas/contracts";
import {
  ClassroomSessionsClient,
  type AttendanceStatus,
  type ClassSessionItem,
  type SessionLinkOption,
  type SessionStudentItem,
} from "@/components/studio/classroom-sessions-client";
import { Skeleton } from "@/components/ui/skeleton";

async function ClassroomSessionsLoader({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  const { classroomId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: classroom } = await supabase
    .from("classrooms")
    .select("id, course_id")
    .eq("id", classroomId)
    .maybeSingle();

  if (!classroom) notFound();

  const [enrollmentsRes, modulesRes, sessionsRes] = await Promise.all([
    supabase
      .from("enrollments")
      .select("student_id, profiles ( full_name, email )")
      .eq("classroom_id", classroomId)
      .eq("status", "active"),
    supabase
      .from("modules")
      .select(
        "id, title, sort_order, lessons ( id, title, sort_order, assignments ( id, title, sort_order ) )"
      )
      .eq("course_id", classroom.course_id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("class_sessions")
      .select(
        "id, session_number, session_date, title, summary, linked_lesson_ids, linked_assignment_ids, attendance_json"
      )
      .eq("classroom_id", classroomId)
      .order("session_date", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  const students: SessionStudentItem[] = [];
  for (const row of enrollmentsRes.data ?? []) {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    students.push({
      id: row.student_id,
      fullName: profile?.full_name ?? "Học viên",
      email: profile?.email ?? "",
    });
  }
  students.sort((a, b) => a.fullName.localeCompare(b.fullName, "vi"));

  const lessons: SessionLinkOption[] = [];
  const assignments: SessionLinkOption[] = [];
  for (const mod of modulesRes.data ?? []) {
    const modLessons = (Array.isArray(mod.lessons) ? mod.lessons : [])
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order);
    for (const les of modLessons) {
      lessons.push({ id: les.id, title: les.title, subtitle: mod.title });
      const lesAsgs = (Array.isArray(les.assignments) ? les.assignments : [])
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order);
      for (const asg of lesAsgs) {
        assignments.push({ id: asg.id, title: asg.title, subtitle: les.title });
      }
    }
  }

  const sessions: ClassSessionItem[] = [];
  for (const s of sessionsRes.data ?? []) {
    const parsedAtt = AttendanceMapSchema.safeParse(s.attendance_json);
    const attendance: Record<string, { status: AttendanceStatus; note: string }> = {};
    if (parsedAtt.success) {
      for (const [studentId, val] of Object.entries(parsedAtt.data)) {
        attendance[studentId] = {
          status: val.status,
          note: val.note ?? "",
        };
      }
    }
    sessions.push({
      id: s.id,
      sessionNumber: s.session_number,
      sessionDate: s.session_date,
      title: s.title,
      summary: s.summary,
      linkedLessonIds: s.linked_lesson_ids ?? [],
      linkedAssignmentIds: s.linked_assignment_ids ?? [],
      attendance,
    });
  }

  return (
    <ClassroomSessionsClient
      classroomId={classroomId}
      students={students}
      lessons={lessons}
      assignments={assignments}
      sessions={sessions}
    />
  );
}

export default function ClassroomSessionsPage({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      }
    >
      <ClassroomSessionsLoader params={params} />
    </Suspense>
  );
}
