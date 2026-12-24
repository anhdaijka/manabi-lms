import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  ClassroomScheduleClient,
  type ScheduleModuleItem,
} from "@/components/studio/classroom-schedule-client";
import { Skeleton } from "@/components/ui/skeleton";

async function ScheduleLoader({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  const { classroomId } = await params;
  const supabase = await createClient();

  const { data: classroom } = await supabase
    .from("classrooms")
    .select("id, course_id")
    .eq("id", classroomId)
    .maybeSingle();

  if (!classroom) notFound();

  const [modulesRes, rulesRes, deadlinesRes] = await Promise.all([
    supabase
      .from("modules")
      .select(
        "id, title, sort_order, lessons ( id, sort_order, assignments ( id, title, type, sort_order ) )"
      )
      .eq("course_id", classroom.course_id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("classroom_module_rules")
      .select("module_id, is_unlocked, unlock_at")
      .eq("classroom_id", classroomId),
    supabase
      .from("classroom_assignment_deadlines")
      .select("assignment_id, due_at, show_answers_after_due")
      .eq("classroom_id", classroomId),
  ]);

  const ruleMap = new Map((rulesRes.data ?? []).map((r) => [r.module_id, r]));
  const deadlineMap = new Map(
    (deadlinesRes.data ?? []).map((d) => [d.assignment_id, d])
  );

  const initialModules: ScheduleModuleItem[] = (modulesRes.data ?? []).map(
    (mod) => {
      const rule = ruleMap.get(mod.id);
      const lessons = (Array.isArray(mod.lessons) ? mod.lessons : [])
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order);
      const assignments = lessons.flatMap((l) =>
        (Array.isArray(l.assignments) ? l.assignments : [])
          .slice()
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((a) => {
            const dl = deadlineMap.get(a.id);
            return {
              id: a.id,
              title: a.title,
              type: a.type,
              due_at: dl?.due_at ?? null,
              show_answers_after_due: Boolean(dl?.show_answers_after_due),
            };
          })
      );

      return {
        id: mod.id,
        title: mod.title,
        is_unlocked: Boolean(rule?.is_unlocked),
        unlock_at: rule?.unlock_at ?? null,
        assignments,
      };
    }
  );

  return (
    <ClassroomScheduleClient
      classroomId={classroomId}
      initialModules={initialModules}
    />
  );
}

export default function ClassroomSchedulePage({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
      <ScheduleLoader params={params} />
    </Suspense>
  );
}
