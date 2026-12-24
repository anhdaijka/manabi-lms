import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  ClassroomDiscussionsClient,
  type TeacherDiscussionLessonOption,
} from "@/components/studio/classroom-discussions-client";
import { Skeleton } from "@/components/ui/skeleton";

async function ClassroomDiscussionsLoader({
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

  const { data: modules } = await supabase
    .from("modules")
    .select("id, title, sort_order, lessons ( id, title, sort_order )")
    .eq("course_id", classroom.course_id)
    .order("sort_order", { ascending: true });

  const lessons: TeacherDiscussionLessonOption[] = [];
  for (const mod of modules ?? []) {
    const modLessons = (Array.isArray(mod.lessons) ? mod.lessons : [])
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order);
    for (const les of modLessons) {
      lessons.push({
        lessonId: les.id,
        lessonTitle: les.title,
        moduleTitle: mod.title,
      });
    }
  }

  return (
    <ClassroomDiscussionsClient classroomId={classroomId} lessons={lessons} />
  );
}

export default function ClassroomDiscussionsPage({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-2xl" />}>
      <ClassroomDiscussionsLoader params={params} />
    </Suspense>
  );
}
