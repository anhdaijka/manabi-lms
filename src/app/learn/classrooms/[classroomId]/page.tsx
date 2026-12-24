import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  ClassroomRoadmap,
  type RoadmapAssignmentBadge,
  type RoadmapModuleItem,
} from "@/components/learn/classroom-roadmap";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function isPassed(iso: string | null | undefined): boolean {
  if (!iso) return false;
  return new Date(iso).getTime() <= Date.now();
}

async function ClassroomRoadmapLoader({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  const { classroomId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      `/login?redirect=${encodeURIComponent(`/learn/classrooms/${classroomId}`)}`
    );
  }

  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("status")
    .eq("classroom_id", classroomId)
    .eq("student_id", user.id)
    .maybeSingle();

  if (!enrollment || enrollment.status !== "active") {
    return (
      <Card className="max-w-lg mx-auto mt-8 bg-card">
        <CardContent className="py-12 text-center space-y-3">
          <Lock className="h-8 w-8 mx-auto text-amber-600" />
          <p className="font-semibold text-foreground">
            Bạn chưa được duyệt vào lớp học này
          </p>
          <Link href="/learn" className={cn(buttonVariants({ variant: "outline" }))}>
            Về trang Lớp học
          </Link>
        </CardContent>
      </Card>
    );
  }

  const { data: classroom } = await supabase
    .from("classrooms")
    .select("id, name, course_id, courses ( title )")
    .eq("id", classroomId)
    .maybeSingle();

  if (!classroom) notFound();

  const [modulesRes, rulesRes, progressRes, subsRes, deadlinesRes] =
    await Promise.all([
      supabase
        .from("modules")
        .select(
          "id, title, description, sort_order, lessons ( id, title, skill_tag, estimated_minutes, sort_order, flashcard_decks ( id, flashcards ( id ) ), assignments ( id, title, max_score ) )"
        )
        .eq("course_id", classroom.course_id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("classroom_module_rules")
        .select("module_id, is_unlocked, unlock_at")
        .eq("classroom_id", classroomId),
      supabase
        .from("lesson_progress")
        .select("lesson_id, is_completed, last_accessed_at")
        .eq("classroom_id", classroomId)
        .eq("student_id", user.id),
      supabase
        .from("submissions")
        .select("assignment_id, status, score, max_score, attempt_number")
        .eq("classroom_id", classroomId)
        .eq("student_id", user.id)
        .order("attempt_number", { ascending: false }),
      supabase
        .from("classroom_assignment_deadlines")
        .select("assignment_id, due_at")
        .eq("classroom_id", classroomId),
    ]);

  const ruleMap = new Map((rulesRes.data ?? []).map((r) => [r.module_id, r]));
  const progressMap = new Map(
    (progressRes.data ?? []).map((p) => [p.lesson_id, p])
  );
  const deadlineMap = new Map(
    (deadlinesRes.data ?? []).map((d) => [d.assignment_id, d.due_at])
  );

  // Giữ bài nộp mới nhất theo assignment_id
  const latestSubByAsg = new Map<
    string,
    { status: string; score: number | null; max_score: number | null }
  >();
  (subsRes.data ?? []).forEach((s) => {
    if (!latestSubByAsg.has(s.assignment_id)) {
      latestSubByAsg.set(s.assignment_id, {
        status: s.status,
        score: s.score !== null ? Number(s.score) : null,
        max_score: s.max_score !== null ? Number(s.max_score) : null,
      });
    }
  });

  let totalUnlockedLessons = 0;
  let completedLessons = 0;
  let resumeLesson: { id: string; title: string; moduleTitle: string } | null =
    null;
  let latestAccessMs = -1;
  let firstIncomplete: { id: string; title: string; moduleTitle: string } | null =
    null;

  const roadmapModules: RoadmapModuleItem[] = [];

  for (const mod of modulesRes.data ?? []) {
    const rule = ruleMap.get(mod.id);
    const isUnlocked = Boolean(rule?.is_unlocked || isPassed(rule?.unlock_at));
    const rawLessons = (Array.isArray(mod.lessons) ? mod.lessons : [])
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order);

    const lessons = [];
    for (const l of rawLessons) {
      const prog = progressMap.get(l.id);
      const isCompleted = Boolean(prog?.is_completed);
      const isStarted = Boolean(prog);

      if (isUnlocked) {
        totalUnlockedLessons += 1;
        if (isCompleted) {
          completedLessons += 1;
        } else {
          if (!firstIncomplete) {
            firstIncomplete = {
              id: l.id,
              title: l.title,
              moduleTitle: mod.title,
            };
          }
          if (prog?.last_accessed_at) {
            const ms = new Date(prog.last_accessed_at).getTime();
            if (ms > latestAccessMs) {
              latestAccessMs = ms;
              resumeLesson = {
                id: l.id,
                title: l.title,
                moduleTitle: mod.title,
              };
            }
          }
        }
      }

      const decks = Array.isArray(l.flashcard_decks) ? l.flashcard_decks : [];
      const flashcardCount = decks.reduce(
        (sum, d) => sum + (Array.isArray(d.flashcards) ? d.flashcards.length : 0),
        0
      );

      const asgs = Array.isArray(l.assignments) ? l.assignments : [];
      const assignmentBadges: RoadmapAssignmentBadge[] = asgs.map((a) => {
        const sub = latestSubByAsg.get(a.id);
        const dueAt = deadlineMap.get(a.id);
        if (sub?.status === "graded") {
          return {
            id: a.id,
            label: `${sub.score ?? 0}/${sub.max_score ?? Number(a.max_score)}`,
            tone: "emerald",
          };
        }
        if (sub?.status === "submitted") {
          return { id: a.id, label: "Chờ chấm", tone: "sky" };
        }
        if (sub?.status === "redo_requested") {
          return { id: a.id, label: "Cần làm lại", tone: "amber" };
        }
        if (dueAt) {
          return {
            id: a.id,
            label: `Hạn ${new Date(dueAt).toLocaleDateString("vi-VN")}`,
            tone: "slate",
          };
        }
        return { id: a.id, label: "Chưa nộp", tone: "slate" };
      });

      lessons.push({
        id: l.id,
        title: l.title,
        skill_tag: l.skill_tag,
        estimated_minutes: l.estimated_minutes ?? 15,
        flashcard_count: flashcardCount,
        is_completed: isCompleted,
        is_started: isStarted,
        assignment_badges: assignmentBadges,
      });
    }

    roadmapModules.push({
      id: mod.id,
      title: mod.title,
      description: mod.description,
      is_unlocked: isUnlocked,
      unlock_at: rule?.unlock_at ?? null,
      lessons,
    });
  }

  const courseTitle =
    classroom.courses && !Array.isArray(classroom.courses)
      ? classroom.courses.title
      : "";

  return (
    <ClassroomRoadmap
      classroomId={classroom.id}
      classroomName={classroom.name}
      courseTitle={courseTitle}
      totalUnlockedLessons={totalUnlockedLessons}
      completedLessons={completedLessons}
      resumeLesson={resumeLesson ?? firstIncomplete}
      modules={roadmapModules}
    />
  );
}

export default function StudentClassroomPage({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto space-y-5">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      }
    >
      <ClassroomRoadmapLoader params={params} />
    </Suspense>
  );
}
