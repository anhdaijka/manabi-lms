import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Clock,
  MessageSquare,
  UserCheck,
  UserX,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { AttendanceStatusSchema } from "@/lib/schemas/contracts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const STATUS_BADGE = {
  present: {
    label: "Có mặt",
    className: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30",
    Icon: UserCheck,
  },
  late: {
    label: "Đi muộn",
    className: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
    Icon: Clock,
  },
  absent_excused: {
    label: "Vắng có phép",
    className: "bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/30",
    Icon: Clock,
  },
  absent: {
    label: "Vắng",
    className: "bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/30",
    Icon: UserX,
  },
} as const;

function formatDateVN(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

async function StudentSessionsLoader({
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

  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("id, status")
    .eq("classroom_id", classroomId)
    .eq("student_id", user.id)
    .maybeSingle();

  if (!enrollment || enrollment.status !== "active") {
    redirect("/learn");
  }

  const { data: classroom } = await supabase
    .from("classrooms")
    .select("id, name, course_id, courses ( title )")
    .eq("id", classroomId)
    .maybeSingle();

  if (!classroom) notFound();

  const courseRecord = Array.isArray(classroom.courses)
    ? classroom.courses[0]
    : classroom.courses;

  const [modulesRes, sessionsRes] = await Promise.all([
    supabase
      .from("modules")
      .select(
        "id, lessons ( id, title, assignments ( id, title, lesson_id ) )"
      )
      .eq("course_id", classroom.course_id),
    supabase.rpc("get_student_class_sessions", {
      p_classroom_id: classroomId,
    }),
  ]);

  const lessonTitleMap = new Map<string, string>();
  const assignmentMap = new Map<string, { title: string; lessonId: string }>();
  for (const mod of modulesRes.data ?? []) {
    const lessons = Array.isArray(mod.lessons) ? mod.lessons : [];
    for (const les of lessons) {
      lessonTitleMap.set(les.id, les.title);
      const asgs = Array.isArray(les.assignments) ? les.assignments : [];
      for (const asg of asgs) {
        assignmentMap.set(asg.id, {
          title: asg.title,
          lessonId: asg.lesson_id ?? les.id,
        });
      }
    }
  }

  const sessions = sessionsRes.data ?? [];

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Header & Sub-tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/learn"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold text-foreground">
              {classroom.name}
            </h1>
            <p className="truncate text-xs text-muted-foreground">
              {courseRecord?.title ?? "Khóa học"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <Link
            href={`/learn/classrooms/${classroomId}`}
            className="rounded-lg border border-border bg-card px-3 py-2 text-xs sm:text-sm font-medium text-foreground/90 hover:bg-muted/70 min-h-10 inline-flex items-center"
          >
            Lộ trình học
          </Link>
          <Link
            href={`/learn/classrooms/${classroomId}/sessions`}
            className="rounded-lg bg-emerald-600 px-3 py-2 text-xs sm:text-sm font-medium text-white min-h-10 inline-flex items-center"
          >
            Buổi học
          </Link>
          <Link
            href={`/learn/mistakes?classroomId=${classroomId}`}
            className="rounded-lg border border-border bg-card px-3 py-2 text-xs sm:text-sm font-medium text-foreground/90 hover:bg-muted/70 min-h-10 inline-flex items-center"
          >
            Sổ lỗi sai lớp này
          </Link>
        </div>
      </div>

      {/* Sessions Timeline */}
      {sessions.length === 0 ? (
        <Card className="border-dashed border-border bg-card">
          <CardContent className="py-12 text-center space-y-2">
            <CalendarDays className="mx-auto h-10 w-10 text-slate-300" />
            <p className="font-semibold text-foreground">
              Chưa có nhật ký buổi học nào
            </p>
            <p className="text-sm text-muted-foreground">
              Giáo viên sẽ cập nhật tóm tắt và điểm danh sau mỗi buổi học.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {sessions.map((session) => {
            const rawMyAtt =
              session.my_attendance &&
              typeof session.my_attendance === "object" &&
              !Array.isArray(session.my_attendance)
                ? (session.my_attendance as { status?: unknown; note?: unknown })
                : null;
            const parsedStatus = rawMyAtt
              ? AttendanceStatusSchema.safeParse(rawMyAtt.status)
              : null;
            const myAtt =
              parsedStatus && parsedStatus.success
                ? {
                    status: parsedStatus.data,
                    note:
                      typeof rawMyAtt?.note === "string" ? rawMyAtt.note : "",
                  }
                : undefined;
            const statusMeta = myAtt ? STATUS_BADGE[myAtt.status] : null;
            const linkedLessons = (session.linked_lesson_ids ?? []).filter((lid) =>
              lessonTitleMap.has(lid)
            );
            const linkedAssignments = (session.linked_assignment_ids ?? []).filter(
              (aid) => assignmentMap.has(aid)
            );

            return (
              <Card key={session.id} className="bg-card border-border">
                <CardContent className="p-5 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {session.session_number && (
                          <Badge className="bg-slate-900 text-white">
                            Buổi #{session.session_number}
                          </Badge>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {formatDateVN(session.session_date)}
                        </span>
                      </div>
                      <h2 className="text-base sm:text-lg font-bold text-foreground">
                        {session.title}
                      </h2>
                    </div>

                    {statusMeta && (
                      <Badge
                        className={cn(
                          "border px-3 py-1 text-xs sm:text-sm shrink-0 w-fit",
                          statusMeta.className
                        )}
                      >
                        <statusMeta.Icon className="mr-1.5 h-3.5 w-3.5" />
                        {statusMeta.label}
                      </Badge>
                    )}
                  </div>

                  {myAtt?.note && (
                    <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-sm text-foreground/90">
                      <MessageSquare className="h-4 w-4 shrink-0 mt-0.5 text-muted-foreground/80" />
                      <span>Ghi chú giáo viên: {myAtt.note}</span>
                    </div>
                  )}

                  {session.summary && (
                    <p className="text-sm text-muted-foreground whitespace-pre-line leading-relaxed">
                      {session.summary}
                    </p>
                  )}

                  {(linkedLessons.length > 0 || linkedAssignments.length > 0) && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-border/70">
                      {linkedLessons.map((lid) => (
                        <Link
                          key={lid}
                          href={`/learn/classrooms/${classroomId}/lessons/${lid}`}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 text-sm font-medium text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/20"
                        >
                          <BookOpen className="h-4 w-4" />
                          {lessonTitleMap.get(lid)}
                        </Link>
                      ))}
                      {linkedAssignments.map((aid) => {
                        const asg = assignmentMap.get(aid)!;
                        return (
                          <Link
                            key={aid}
                            href={`/learn/classrooms/${classroomId}/lessons/${asg.lessonId}/assignments/${aid}`}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 text-sm font-medium text-sky-800 dark:text-sky-300 hover:bg-sky-500/20"
                          >
                            <ClipboardList className="h-4 w-4" />
                            {asg.title}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function StudentClassroomSessionsPage({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto space-y-4">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      }
    >
      <StudentSessionsLoader params={params} />
    </Suspense>
  );
}
