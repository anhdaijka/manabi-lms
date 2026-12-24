import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  AttendanceMapSchema,
  ReportSkillRatingSchema,
  type ReportSkillRating,
  type SubjectType,
} from "@/lib/schemas/contracts";
import {
  ClassroomReportsClient,
  type ReportHistoryItem,
  type ReportStudentOption,
} from "@/components/studio/classroom-reports-client";
import { Skeleton } from "@/components/ui/skeleton";

function isPassed(iso: string | null | undefined): boolean {
  if (!iso) return false;
  return new Date(iso).getTime() <= Date.now();
}

async function ReportsLoader({
  params,
  searchParams,
}: {
  params: Promise<{ classroomId: string }>;
  searchParams: Promise<{ studentId?: string }>;
}) {
  const [{ classroomId }, resolvedSearch] = await Promise.all([
    params,
    searchParams,
  ]);

  const supabase = await createClient();
  const { data: classroom } = await supabase
    .from("classrooms")
    .select("id, course_id, name, courses ( title, subject_type )")
    .eq("id", classroomId)
    .maybeSingle();

  if (!classroom) notFound();

  const course =
    classroom.courses && !Array.isArray(classroom.courses)
      ? classroom.courses
      : null;

  const [
    enrollmentsRes,
    crmRes,
    sessionsRes,
    rulesRes,
    lessonsRes,
    progressRes,
    reportsRes,
  ] = await Promise.all([
    supabase
      .from("enrollments")
      .select("id, student_id, status, profiles ( full_name, email )")
      .eq("classroom_id", classroomId)
      .eq("status", "active")
      .order("joined_at", { ascending: true }),
    supabase
      .from("classroom_student_profiles")
      .select(
        "student_id, student_alias, parent_name, parent_phone, behavior_tags"
      )
      .eq("classroom_id", classroomId),
    supabase
      .from("class_sessions")
      .select("id, attendance_json")
      .eq("classroom_id", classroomId),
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
      .select("student_id, lesson_id")
      .eq("classroom_id", classroomId)
      .eq("is_completed", true),
    supabase
      .from("student_progress_reports")
      .select(
        "id, student_id, enrollment_id, period_label, report_date, overall_rating, attendance_summary, skill_ratings_json, strengths, improvements, parent_message, status, sent_via, sent_at, created_at"
      )
      .eq("classroom_id", classroomId)
      .order("report_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const migration013Missing = Boolean(
    (reportsRes.error &&
      (reportsRes.error.code === "42P01" ||
        reportsRes.error.message?.includes("student_progress_reports"))) ||
      (crmRes.error &&
        (crmRes.error.code === "42P01" ||
          crmRes.error.message?.includes("classroom_student_profiles")))
  );

  // Build CRM map
  const crmMap = new Map<
    string,
    {
      student_alias: string;
      parent_name: string;
      parent_phone: string;
      behavior_tags: string[];
    }
  >();
  if (!crmRes.error) {
    for (const c of crmRes.data ?? []) {
      crmMap.set(c.student_id, {
        student_alias: c.student_alias ?? "",
        parent_name: c.parent_name ?? "",
        parent_phone: c.parent_phone ?? "",
        behavior_tags: Array.isArray(c.behavior_tags) ? c.behavior_tags : [],
      });
    }
  }

  // Compute attendance counts per student
  const totalSessions = (sessionsRes.data ?? []).length;
  const attendedByStudent = new Map<string, number>();
  const lateByStudent = new Map<string, number>();
  for (const s of sessionsRes.data ?? []) {
    const parsedAtt = AttendanceMapSchema.safeParse(s.attendance_json);
    if (!parsedAtt.success) continue;
    for (const [stuId, rec] of Object.entries(parsedAtt.data)) {
      if (rec.status === "present" || rec.status === "late") {
        attendedByStudent.set(stuId, (attendedByStudent.get(stuId) ?? 0) + 1);
      }
      if (rec.status === "late") {
        lateByStudent.set(stuId, (lateByStudent.get(stuId) ?? 0) + 1);
      }
    }
  }

  // Compute unlocked lessons completion per student
  const unlockedModuleIds = new Set(
    (rulesRes.data ?? [])
      .filter((r) => r.is_unlocked || isPassed(r.unlock_at))
      .map((r) => r.module_id)
  );
  const unlockedLessonIds = new Set<string>();
  for (const m of lessonsRes.data ?? []) {
    if (unlockedModuleIds.has(m.id) && Array.isArray(m.lessons)) {
      for (const l of m.lessons) unlockedLessonIds.add(l.id);
    }
  }
  const completedByStudent = new Map<string, number>();
  for (const p of progressRes.data ?? []) {
    if (unlockedLessonIds.has(p.lesson_id)) {
      completedByStudent.set(
        p.student_id,
        (completedByStudent.get(p.student_id) ?? 0) + 1
      );
    }
  }
  const totalUnlockedLessons = unlockedLessonIds.size;

  const students: ReportStudentOption[] = (enrollmentsRes.data ?? []).map(
    (e) => {
      const profile =
        e.profiles && !Array.isArray(e.profiles) ? e.profiles : null;
      const crm = crmMap.get(e.student_id);
      const attended = attendedByStudent.get(e.student_id) ?? 0;
      const late = lateByStudent.get(e.student_id) ?? 0;
      const completed = completedByStudent.get(e.student_id) ?? 0;

      const attParts: string[] = [];
      if (totalSessions > 0) {
        const pct = Math.round((attended / totalSessions) * 100);
        attParts.push(
          `Đi học ${attended}/${totalSessions} buổi (${pct}%)${late > 0 ? `, đi muộn ${late} buổi` : ""}`
        );
      }
      if (totalUnlockedLessons > 0) {
        const pct = Math.round((completed / totalUnlockedLessons) * 100);
        attParts.push(
          `Hoàn thành ${completed}/${totalUnlockedLessons} bài học (${pct}%)`
        );
      }

      return {
        enrollment_id: e.id,
        student_id: e.student_id,
        full_name: profile?.full_name ?? "",
        email: profile?.email ?? "",
        student_alias: crm?.student_alias ?? "",
        parent_name: crm?.parent_name ?? "",
        parent_phone: crm?.parent_phone ?? "",
        behavior_tags: crm?.behavior_tags ?? [],
        auto_summary: attParts.join(" · "),
      };
    }
  );

  const reports: ReportHistoryItem[] = (reportsRes.data ?? []).map((r) => {
    const rawSkills = Array.isArray(r.skill_ratings_json)
      ? r.skill_ratings_json
      : [];
    const skill_ratings: ReportSkillRating[] = [];
    for (const item of rawSkills) {
      const parsedItem = ReportSkillRatingSchema.safeParse(item);
      if (parsedItem.success) skill_ratings.push(parsedItem.data);
    }
    return {
      id: r.id,
      student_id: r.student_id,
      enrollment_id: r.enrollment_id,
      period_label: r.period_label,
      report_date: r.report_date,
      overall_rating: r.overall_rating,
      attendance_summary: r.attendance_summary ?? "",
      skill_ratings,
      strengths: r.strengths ?? "",
      improvements: r.improvements ?? "",
      parent_message: r.parent_message ?? "",
      status:
        r.status === "sent" || r.status === "finalized" ? r.status : "draft",
      sent_via: r.sent_via ?? null,
      sent_at: r.sent_at ?? null,
      created_at: r.created_at,
    };
  });

  return (
    <ClassroomReportsClient
      classroomId={classroom.id}
      classroomName={classroom.name}
      courseTitle={course?.title ?? ""}
      subjectType={(course?.subject_type as SubjectType) ?? "japanese"}
      students={students}
      initialStudentId={resolvedSearch.studentId ?? students[0]?.student_id ?? ""}
      reports={reports}
      migration013Missing={migration013Missing}
    />
  );
}

export default function ClassroomReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ classroomId: string }>;
  searchParams: Promise<{ studentId?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-[520px] rounded-2xl" />
          <Skeleton className="h-[520px] rounded-2xl" />
        </div>
      }
    >
      <ReportsLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
