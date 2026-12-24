import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  ProgressMatrixClient,
  type MatrixAssignmentCol,
  type MatrixCellStatus,
  type MatrixStudentCell,
  type MatrixStudentRow,
} from "@/components/studio/progress-matrix-client";
import type { ClassReminderOption } from "@/components/studio/zalo-report-modal";
import { Skeleton } from "@/components/ui/skeleton";

function isPassed(iso: string | null | undefined): boolean {
  if (!iso) return false;
  return new Date(iso).getTime() <= Date.now();
}

async function ClassroomMatrixLoader({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  const { classroomId } = await params;
  const supabase = await createClient();

  const { data: classroom } = await supabase
    .from("classrooms")
    .select("id, name, course_id")
    .eq("id", classroomId)
    .maybeSingle();

  if (!classroom) notFound();

  const [
    enrollmentsRes,
    modulesRes,
    rulesRes,
    deadlinesRes,
    subsRes,
    progressRes,
    mistakesRes,
    sessionsRes,
  ] = await Promise.all([
    supabase
      .from("enrollments")
      .select("student_id, profiles ( full_name, email )")
      .eq("classroom_id", classroomId)
      .eq("status", "active"),
    supabase
      .from("modules")
      .select(
        "id, title, sort_order, lessons ( id, sort_order, assignments ( id, title, type, max_score, sort_order ) )"
      )
      .eq("course_id", classroom.course_id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("classroom_module_rules")
      .select("module_id, is_unlocked, unlock_at")
      .eq("classroom_id", classroomId),
    supabase
      .from("classroom_assignment_deadlines")
      .select("assignment_id, due_at")
      .eq("classroom_id", classroomId),
    supabase
      .from("submissions")
      .select("student_id, assignment_id, status, score, max_score, attempt_number")
      .eq("classroom_id", classroomId)
      .order("attempt_number", { ascending: false }),
    supabase
      .from("lesson_progress")
      .select("student_id, lesson_id")
      .eq("classroom_id", classroomId)
      .eq("is_completed", true),
    supabase
      .from("student_mistakes")
      .select("student_id, questions ( knowledge_tags )")
      .eq("classroom_id", classroomId)
      .eq("is_mastered", false),
    supabase
      .from("class_sessions")
      .select("attendance_json")
      .eq("classroom_id", classroomId),
  ]);

  const unlockedModIds = new Set(
    (rulesRes.data ?? [])
      .filter((r) => r.is_unlocked || isPassed(r.unlock_at))
      .map((r) => r.module_id)
  );

  const deadlineMap = new Map(
    (deadlinesRes.data ?? []).map((d) => [d.assignment_id, d.due_at])
  );

  const assignments: MatrixAssignmentCol[] = [];
  const unlockedLessonIds = new Set<string>();

  for (const mod of modulesRes.data ?? []) {
    if (!unlockedModIds.has(mod.id)) continue;
    const lessons = (Array.isArray(mod.lessons) ? mod.lessons : [])
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order);

    for (const les of lessons) {
      unlockedLessonIds.add(les.id);
      const asgs = (Array.isArray(les.assignments) ? les.assignments : [])
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order);

      for (const a of asgs) {
        const dueAt = deadlineMap.get(a.id) ?? null;
        assignments.push({
          id: a.id,
          module_id: mod.id,
          module_title: mod.title,
          lesson_id: les.id,
          title: a.title,
          type: a.type,
          max_score: Number(a.max_score),
          due_at: dueAt,
          is_overdue: isPassed(dueAt),
        });
      }
    }
  }

  // Latest submission per student:assignment
  const latestSubMap = new Map<
    string,
    { status: string; score: number | null; max_score: number | null }
  >();
  for (const s of subsRes.data ?? []) {
    const key = `${s.student_id}:${s.assignment_id}`;
    if (!latestSubMap.has(key)) {
      latestSubMap.set(key, {
        status: s.status,
        score: s.score !== null ? Number(s.score) : null,
        max_score: s.max_score !== null ? Number(s.max_score) : null,
      });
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

  const weakTagsByStudent = new Map<string, Map<string, number>>();
  for (const m of mistakesRes.data ?? []) {
    const q =
      m.questions && !Array.isArray(m.questions) ? m.questions : null;
    const tags = q?.knowledge_tags ?? [];
    const inner = weakTagsByStudent.get(m.student_id) ?? new Map<string, number>();
    for (const t of tags) {
      inner.set(t, (inner.get(t) ?? 0) + 1);
    }
    weakTagsByStudent.set(m.student_id, inner);
  }

  const attendanceByStudent = new Map<
    string,
    { present: number; late: number; absent_excused: number; absent: number }
  >();
  for (const sess of sessionsRes.data ?? []) {
    if (
      !sess.attendance_json ||
      typeof sess.attendance_json !== "object" ||
      Array.isArray(sess.attendance_json)
    ) {
      continue;
    }
    for (const [sid, rawVal] of Object.entries(
      sess.attendance_json as Record<string, { status?: string }>
    )) {
      const cur = attendanceByStudent.get(sid) ?? {
        present: 0,
        late: 0,
        absent_excused: 0,
        absent: 0,
      };
      if (rawVal?.status === "present") cur.present += 1;
      else if (rawVal?.status === "late") cur.late += 1;
      else if (rawVal?.status === "absent_excused") cur.absent_excused += 1;
      else if (rawVal?.status === "absent") cur.absent += 1;
      attendanceByStudent.set(sid, cur);
    }
  }

  const students: MatrixStudentRow[] = [];
  for (const e of enrollmentsRes.data ?? []) {
    const profile =
      e.profiles && !Array.isArray(e.profiles) ? e.profiles : null;
    const cells: Record<string, MatrixStudentCell> = {};
    const missingOrRedoTitles: string[] = [];
    let submittedCount = 0;
    let scoreSum = 0;
    let scoreCount = 0;

    for (const asg of assignments) {
      const sub = latestSubMap.get(`${e.student_id}:${asg.id}`);
      let status: MatrixCellStatus = "not_started";
      let score: number | null = null;
      let maxScore = asg.max_score;

      if (sub) {
        if (sub.status === "graded") {
          status = "graded";
          score = sub.score;
          maxScore = sub.max_score ?? asg.max_score;
          submittedCount += 1;
          if (score !== null && maxScore > 0) {
            scoreSum += (score / maxScore) * 10;
            scoreCount += 1;
          }
        } else if (sub.status === "submitted") {
          status = "submitted";
          submittedCount += 1;
        } else if (sub.status === "redo_requested") {
          status = "redo_requested";
          missingOrRedoTitles.push(`${asg.title} (Cần làm lại)`);
        } else {
          status = "in_progress";
          missingOrRedoTitles.push(`${asg.title} (Đang làm dở)`);
        }
      } else if (asg.is_overdue) {
        status = "overdue";
        missingOrRedoTitles.push(`${asg.title} (Quá hạn)`);
      } else {
        missingOrRedoTitles.push(asg.title);
      }

      cells[asg.id] = {
        assignment_id: asg.id,
        status,
        score,
        max_score: maxScore,
      };
    }

    const tagMap = weakTagsByStudent.get(e.student_id);
    const weakTags = tagMap
      ? [...tagMap.entries()]
          .map(([tag, count]) => ({ tag, count }))
          .sort((a, b) => b.count - a.count)
      : [];

    students.push({
      student_id: e.student_id,
      full_name: profile?.full_name ?? "",
      email: profile?.email ?? "",
      completed_lessons: completedByStudent.get(e.student_id) ?? 0,
      unlocked_lessons: unlockedLessonIds.size,
      avg_score:
        scoreCount > 0 ? Math.round((scoreSum / scoreCount) * 10) / 10 : null,
      submitted_count: submittedCount,
      missing_or_redo_titles: missingOrRedoTitles,
      weak_tags: weakTags,
      attendance_summary: attendanceByStudent.get(e.student_id) ?? {
        present: 0,
        late: 0,
        absent_excused: 0,
        absent: 0,
      },
      cells,
    });
  }

  const reminderOptions: ClassReminderOption[] = assignments.map((asg) => {
    const doneNames: string[] = [];
    const missingNames: string[] = [];
    for (const s of students) {
      const c = s.cells[asg.id];
      const displayName = s.full_name || s.email;
      if (c && (c.status === "graded" || c.status === "submitted")) {
        doneNames.push(displayName);
      } else {
        missingNames.push(displayName);
      }
    }
    return {
      assignmentId: asg.id,
      assignmentTitle: asg.title,
      dueAtFormatted: asg.due_at
        ? new Date(asg.due_at).toLocaleString("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh",
          })
        : null,
      doneNames,
      missingNames,
      directPath: asg.lesson_id
        ? `/learn/classrooms/${classroomId}/lessons/${asg.lesson_id}/assignments/${asg.id}`
        : `/learn/classrooms/${classroomId}`,
    };
  });

  return (
    <ProgressMatrixClient
      classroomId={classroomId}
      classroomName={classroom.name}
      assignments={assignments}
      students={students}
      reminderOptions={reminderOptions}
    />
  );
}

export default function ClassroomOverviewPage({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
      <ClassroomMatrixLoader params={params} />
    </Suspense>
  );
}
