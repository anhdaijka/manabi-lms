import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { resolveMediaUrl } from "@/lib/storage/server";
import { CourseSettingsSchema } from "@/lib/schemas/contracts";
import { SUBJECT_PRESETS } from "@/lib/constants/subjects";
import {
  LessonViewerContent,
  type ResolvedLessonBlock,
  type ViewerAssignmentItem,
} from "@/components/learn/lesson-viewer-content";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function checkUnlockTimePassed(unlockAt: string | null | undefined): boolean {
  if (!unlockAt) return false;
  return new Date(unlockAt).getTime() <= Date.now();
}

async function StudentLessonLoader({
  params,
}: {
  params: Promise<{ classroomId: string; lessonId: string }>;
}) {
  const { classroomId, lessonId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      `/login?redirect=${encodeURIComponent(
        `/learn/classrooms/${classroomId}/lessons/${lessonId}`
      )}`
    );
  }

  // Kiểm tra học sinh đang active trong lớp học
  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("status")
    .eq("classroom_id", classroomId)
    .eq("student_id", user.id)
    .maybeSingle();

  if (!enrollment || enrollment.status !== "active") {
    return (
      <Card className="max-w-lg mx-auto border-border bg-card mt-8">
        <CardContent className="py-12 text-center space-y-4">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600">
            <Lock className="h-6 w-6" />
          </span>
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-foreground">
              Bạn chưa có quyền truy cập lớp học này
            </h1>
            <p className="text-sm text-muted-foreground">
              Vui lòng đợi giáo viên duyệt yêu cầu tham gia lớp trước khi mở bài học.
            </p>
          </div>
          <Link
            href="/learn"
            className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
          >
            Quay lại Lớp học của tôi
          </Link>
        </CardContent>
      </Card>
    );
  }

  const { data: lesson } = await supabase
    .from("lessons")
    .select(
      "id, module_id, title, skill_tag, summary, sort_order, modules ( id, title, course_id, courses ( id, subject_type, settings_json ) )"
    )
    .eq("id", lessonId)
    .maybeSingle();

  if (!lesson) notFound();

  const mod =
    lesson.modules && !Array.isArray(lesson.modules) ? lesson.modules : null;
  const course =
    mod?.courses && !Array.isArray(mod.courses) ? mod.courses : null;
  if (!mod || !course) notFound();

  // Kiểm tra trạng thái mở khóa Module của riêng lớp học này
  const { data: moduleRule } = await supabase
    .from("classroom_module_rules")
    .select("is_unlocked, unlock_at")
    .eq("classroom_id", classroomId)
    .eq("module_id", mod.id)
    .maybeSingle();

  const isUnlockedByTime = checkUnlockTimePassed(moduleRule?.unlock_at);
  const isModuleUnlocked = Boolean(moduleRule?.is_unlocked || isUnlockedByTime);

  if (!isModuleUnlocked) {
    return (
      <Card className="max-w-lg mx-auto border-border bg-card mt-8">
        <CardContent className="py-12 text-center space-y-4">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <Lock className="h-6 w-6" />
          </span>
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-foreground">
              Module này chưa được mở khóa
            </h1>
            <p className="text-sm text-muted-foreground">
              Giáo viên chưa mở khóa <strong>{mod.title}</strong> cho lớp học
              của bạn.
            </p>
          </div>
          <Link
            href="/learn"
            className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
          >
            Quay lại Lớp học của tôi
          </Link>
        </CardContent>
      </Card>
    );
  }

  // Ghi nhận thời điểm truy cập bài học (cho Resume Card)
  await supabase.from("lesson_progress").upsert(
    {
      classroom_id: classroomId,
      lesson_id: lessonId,
      student_id: user.id,
      last_accessed_at: new Date().toISOString(),
    },
    { onConflict: "classroom_id,lesson_id,student_id" }
  );

  const [
    blocksRes,
    decksRes,
    assignmentsRes,
    progressRes,
    noteRes,
    courseModulesRes,
    moduleRulesRes,
  ] = await Promise.all([
    supabase
      .from("lesson_blocks")
      .select("id, type, title, content_json, sort_order")
      .eq("lesson_id", lessonId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("flashcard_decks")
      .select("id, flashcards ( id )")
      .eq("lesson_id", lessonId),
    supabase
      .from("assignments")
      .select("id, title, type, max_score")
      .eq("lesson_id", lessonId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("lesson_progress")
      .select("is_completed")
      .eq("classroom_id", classroomId)
      .eq("lesson_id", lessonId)
      .eq("student_id", user.id)
      .maybeSingle(),
    supabase
      .from("lesson_notes")
      .select("content")
      .eq("classroom_id", classroomId)
      .eq("lesson_id", lessonId)
      .eq("student_id", user.id)
      .maybeSingle(),
    supabase
      .from("modules")
      .select("id, sort_order, lessons ( id, title, sort_order )")
      .eq("course_id", course.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("classroom_module_rules")
      .select("module_id, is_unlocked, unlock_at")
      .eq("classroom_id", classroomId),
  ]);

  const resolvedBlocks: ResolvedLessonBlock[] = await Promise.all(
    (blocksRes.data ?? []).map(async (b) => {
      const content =
        b.content_json &&
        typeof b.content_json === "object" &&
        !Array.isArray(b.content_json)
          ? (b.content_json as Record<string, unknown>)
          : {};
      let resolvedUrl: string | null = null;
      if (b.type === "pdf" && typeof content.file_url === "string") {
        resolvedUrl = await resolveMediaUrl("course-assets", content.file_url);
      } else if (b.type === "audio" && typeof content.audio_url === "string") {
        resolvedUrl = await resolveMediaUrl("course-assets", content.audio_url);
      }
      return {
        id: b.id,
        type: b.type,
        title: b.title,
        content,
        resolvedUrl,
      };
    })
  );

  const flashcardCount = (decksRes.data ?? []).reduce(
    (sum, d) => sum + (Array.isArray(d.flashcards) ? d.flashcards.length : 0),
    0
  );

  const assignments: ViewerAssignmentItem[] = (assignmentsRes.data ?? []).map(
    (a) => ({
      id: a.id,
      title: a.title,
      type: a.type,
      max_score: Number(a.max_score),
    })
  );

  const ruleMap = new Map(
    (moduleRulesRes.data ?? []).map((r) => [r.module_id, r])
  );
  const unlockedLessonsOrdered = (courseModulesRes.data ?? [])
    .filter((m) => {
      if (m.id === mod.id) return true;
      const r = ruleMap.get(m.id);
      return Boolean(r?.is_unlocked || checkUnlockTimePassed(r?.unlock_at));
    })
    .flatMap((m) =>
      (Array.isArray(m.lessons) ? m.lessons : [])
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order)
    );
  const currentIdx = unlockedLessonsOrdered.findIndex((l) => l.id === lessonId);
  const prevSibling = currentIdx > 0 ? unlockedLessonsOrdered[currentIdx - 1] : null;
  const nextSibling =
    currentIdx >= 0 && currentIdx < unlockedLessonsOrdered.length - 1
      ? unlockedLessonsOrdered[currentIdx + 1]
      : null;

  const parsedSettings = CourseSettingsSchema.safeParse(course.settings_json);
  const preset = SUBJECT_PRESETS[course.subject_type] ?? SUBJECT_PRESETS.japanese;

  return (
    <LessonViewerContent
      mode="student"
      subjectType={course.subject_type}
      enableFurigana={
        parsedSettings.success
          ? parsedSettings.data.enable_furigana
          : preset.enableFuriganaDefault
      }
      enableTts={
        parsedSettings.success ? parsedSettings.data.enable_tts : true
      }
      ttsLang={
        parsedSettings.success
          ? parsedSettings.data.tts_lang
          : preset.ttsLangDefault
      }
      enableToneColors={
        parsedSettings.success
          ? parsedSettings.data.enable_tone_colors
          : course.subject_type === "chinese"
      }
      backHref={`/learn/classrooms/${classroomId}`}
      backLabel="Quay lại lộ trình lớp"
      classroomId={classroomId}
      lesson={{
        id: lesson.id,
        title: lesson.title,
        skill_tag: lesson.skill_tag,
        summary: lesson.summary,
        module_title: mod.title,
      }}
      blocks={resolvedBlocks}
      flashcardCount={flashcardCount}
      assignments={assignments}
      initialCompleted={Boolean(progressRes.data?.is_completed)}
      initialNote={noteRes.data?.content ?? ""}
      prevLesson={
        prevSibling
          ? {
              id: prevSibling.id,
              title: prevSibling.title,
              href: `/learn/classrooms/${classroomId}/lessons/${prevSibling.id}`,
            }
          : null
      }
      nextLesson={
        nextSibling
          ? {
              id: nextSibling.id,
              title: nextSibling.title,
              href: `/learn/classrooms/${classroomId}/lessons/${nextSibling.id}`,
            }
          : null
      }
    />
  );
}

export default function StudentLessonPage({
  params,
}: {
  params: Promise<{ classroomId: string; lessonId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-5 max-w-4xl mx-auto">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-11 w-72 rounded-lg" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <StudentLessonLoader params={params} />
    </Suspense>
  );
}
