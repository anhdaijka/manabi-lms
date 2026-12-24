import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  ClassroomStudentsClient,
  type StudentEnrollmentRow,
} from "@/components/studio/classroom-students-client";
import { Skeleton } from "@/components/ui/skeleton";

function isPassed(iso: string | null | undefined): boolean {
  if (!iso) return false;
  return new Date(iso).getTime() <= Date.now();
}

async function StudentsLoader({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  const { classroomId } = await params;
  const supabase = await createClient();

  const { data: classroom } = await supabase
    .from("classrooms")
    .select("id, course_id, invite_code, require_approval")
    .eq("id", classroomId)
    .maybeSingle();

  if (!classroom) notFound();

  const [enrollmentsRes, rulesRes, lessonsRes, progressRes] = await Promise.all([
    supabase
      .from("enrollments")
      .select(
        "id, student_id, status, teacher_note, joined_at, profiles ( full_name, email )"
      )
      .eq("classroom_id", classroomId)
      .order("joined_at", { ascending: false }),
    supabase
      .from("classroom_module_rules")
      .select("module_id, is_unlocked, unlock_at")
      .eq("classroom_id", classroomId),
    supabase
      .from("modules")
      .select("id, lessons ( id )")
      .eq("course_id", classroom.course_id),
    supabase
      .from("lesson_progress")
      .select("student_id, lesson_id, is_completed")
      .eq("classroom_id", classroomId)
      .eq("is_completed", true),
  ]);

  const unlockedModuleIds = new Set(
    (rulesRes.data ?? [])
      .filter((r) => r.is_unlocked || isPassed(r.unlock_at))
      .map((r) => r.module_id)
  );

  const unlockedLessonIds = new Set<string>();
  (lessonsRes.data ?? []).forEach((m) => {
    if (unlockedModuleIds.has(m.id) && Array.isArray(m.lessons)) {
      m.lessons.forEach((l) => unlockedLessonIds.add(l.id));
    }
  });

  const completedByStudent = new Map<string, number>();
  (progressRes.data ?? []).forEach((p) => {
    if (unlockedLessonIds.has(p.lesson_id)) {
      completedByStudent.set(
        p.student_id,
        (completedByStudent.get(p.student_id) ?? 0) + 1
      );
    }
  });

  const totalUnlocked = unlockedLessonIds.size;

  const rows: StudentEnrollmentRow[] = (enrollmentsRes.data ?? []).map((e) => {
    const profile =
      e.profiles && !Array.isArray(e.profiles) ? e.profiles : null;
    const completed = completedByStudent.get(e.student_id) ?? 0;
    const percent =
      totalUnlocked > 0 ? Math.round((completed / totalUnlocked) * 100) : 0;

    return {
      id: e.id,
      student_id: e.student_id,
      full_name: profile?.full_name ?? "",
      email: profile?.email ?? "",
      status: e.status,
      teacher_note: e.teacher_note ?? "",
      joined_at: e.joined_at,
      progress_percent: percent,
      completed_lessons: completed,
      total_unlocked_lessons: totalUnlocked,
    };
  });

  return (
    <ClassroomStudentsClient
      classroomId={classroom.id}
      inviteCode={classroom.invite_code}
      requireApproval={classroom.require_approval}
      enrollments={rows}
    />
  );
}

export default function ClassroomStudentsPage({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
      <StudentsLoader params={params} />
    </Suspense>
  );
}
