import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolveMediaUrl } from "@/lib/storage/server";
import {
  MistakesClient,
  type MistakeQuestionItem,
} from "@/components/learn/mistakes-client";
import { Skeleton } from "@/components/ui/skeleton";

async function MistakesLoader({
  searchParams,
}: {
  searchParams: Promise<{ classroomId?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?redirect=%2Flearn%2Fmistakes");

  const [enrollmentsRes, mistakesRes, masteredRowsRes, profileRes] =
    await Promise.all([
      supabase
        .from("enrollments")
        .select("classroom_id, classrooms ( id, name )")
        .eq("student_id", user.id)
        .eq("status", "active"),
      supabase.rpc("get_student_mistake_questions", {
        p_limit: 100,
      }),
      supabase
        .from("student_mistakes")
        .select("classroom_id")
        .eq("student_id", user.id)
        .eq("is_mastered", true),
      supabase
        .from("profiles")
        .select("current_streak, longest_streak")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

  const classrooms = (enrollmentsRes.data ?? [])
    .map((e) =>
      e.classrooms && !Array.isArray(e.classrooms)
        ? { id: e.classrooms.id, name: e.classrooms.name }
        : null
    )
    .filter((c): c is { id: string; name: string } => c !== null);

  const masteredByClassroom: Record<string, number> = {};
  for (const row of masteredRowsRes.data ?? []) {
    masteredByClassroom[row.classroom_id] =
      (masteredByClassroom[row.classroom_id] ?? 0) + 1;
  }

  const mistakes: MistakeQuestionItem[] = await Promise.all(
    (mistakesRes.data ?? []).map(async (m) => ({
      mistake_id: m.mistake_id,
      classroom_id: m.classroom_id,
      classroom_name: m.classroom_name,
      question_id: m.question_id,
      wrong_count: m.wrong_count,
      consecutive_correct: m.consecutive_correct,
      last_reviewed_at: m.last_reviewed_at ?? null,
      type: m.type,
      prompt: m.prompt,
      options_json: m.options_json,
      knowledge_tags: m.knowledge_tags ?? [],
      group_title: m.group_title ?? null,
      group_passage: m.group_passage ?? null,
      group_audio_url: m.group_audio_url
        ? await resolveMediaUrl("course-assets", m.group_audio_url)
        : null,
      group_image_url: m.group_image_url
        ? await resolveMediaUrl("course-assets", m.group_image_url)
        : null,
    }))
  );

  return (
    <MistakesClient
      classrooms={classrooms}
      initialClassroomId={params.classroomId || "all"}
      masteredCount={(masteredRowsRes.data ?? []).length}
      masteredByClassroom={masteredByClassroom}
      currentStreak={profileRes.data?.current_streak ?? 0}
      longestStreak={profileRes.data?.longest_streak ?? 0}
      mistakes={mistakes}
    />
  );
}

export default function LearnMistakesPage({
  searchParams,
}: {
  searchParams: Promise<{ classroomId?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto space-y-5">
          <Skeleton className="h-10 w-64" />
          <div className="grid grid-cols-3 gap-4">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
          <Skeleton className="h-64 rounded-xl" />
        </div>
      }
    >
      <MistakesLoader searchParams={searchParams} />
    </Suspense>
  );
}
