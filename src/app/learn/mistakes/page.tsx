import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";
import { createCacheClient, getClaimsUser } from "@/lib/supabase/server";
import { isStoragePath } from "@/lib/storage/paths";
import {
  MistakesClient,
  type MistakeQuestionItem,
} from "@/components/learn/mistakes-client";
import { Skeleton } from "@/components/ui/skeleton";

type LearnMistakesData =
  | { status: "unauthenticated" }
  | {
      status: "ok";
      classrooms: Array<{ id: string; name: string }>;
      masteredCount: number;
      masteredByClassroom: Record<string, number>;
      currentStreak: number;
      longestStreak: number;
      mistakes: MistakeQuestionItem[];
    };

async function signCourseAsset(
  supabase: Awaited<ReturnType<typeof createCacheClient>>,
  pathOrUrl: string | null | undefined
): Promise<string | null> {
  if (!pathOrUrl) return null;
  if (!isStoragePath(pathOrUrl)) return pathOrUrl;
  const { data, error } = await supabase.storage
    .from("course-assets")
    .createSignedUrl(pathOrUrl, 3600);
  if (error || !data) return null;
  return data.signedUrl;
}

async function getLearnMistakesData(): Promise<LearnMistakesData> {
  "use cache: private";
  cacheLife({ stale: 45 });

  const supabase = await createCacheClient();
  const user = await getClaimsUser(supabase);
  if (!user) return { status: "unauthenticated" };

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
      group_audio_url: await signCourseAsset(supabase, m.group_audio_url),
      group_image_url: await signCourseAsset(supabase, m.group_image_url),
    }))
  );

  return {
    status: "ok",
    classrooms,
    masteredCount: (masteredRowsRes.data ?? []).length,
    masteredByClassroom,
    currentStreak: profileRes.data?.current_streak ?? 0,
    longestStreak: profileRes.data?.longest_streak ?? 0,
    mistakes,
  };
}

async function MistakesLoader({
  searchParams,
}: {
  searchParams: Promise<{ classroomId?: string }>;
}) {
  const params = await searchParams;
  const data = await getLearnMistakesData();
  if (data.status === "unauthenticated") {
    redirect("/login?redirect=%2Flearn%2Fmistakes");
  }

  return (
    <MistakesClient
      classrooms={data.classrooms}
      initialClassroomId={params.classroomId || "all"}
      masteredCount={data.masteredCount}
      masteredByClassroom={data.masteredByClassroom}
      currentStreak={data.currentStreak}
      longestStreak={data.longestStreak}
      mistakes={data.mistakes}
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
