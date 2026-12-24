import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { resolveMediaUrl } from "@/lib/storage/server";
import { CourseSettingsSchema } from "@/lib/schemas/contracts";
import { SUBJECT_PRESETS } from "@/lib/constants/subjects";
import {
  FlashcardViewer,
  type StudentFlashcardItem,
} from "@/components/learn/flashcard-viewer";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function isUnlockPassed(unlockAt: string | null | undefined): boolean {
  if (!unlockAt) return false;
  return new Date(unlockAt).getTime() <= Date.now();
}

async function FlashcardsLoader({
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
        `/learn/classrooms/${classroomId}/lessons/${lessonId}/flashcards`
      )}`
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
            Bạn chưa có quyền truy cập lớp học này
          </p>
          <Link
            href="/learn"
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            Về trang Lớp học
          </Link>
        </CardContent>
      </Card>
    );
  }

  const { data: lesson } = await supabase
    .from("lessons")
    .select(
      "id, title, module_id, modules ( id, title, courses ( id, subject_type, settings_json ) )"
    )
    .eq("id", lessonId)
    .maybeSingle();

  if (!lesson) notFound();

  const mod =
    lesson.modules && !Array.isArray(lesson.modules) ? lesson.modules : null;
  const course =
    mod?.courses && !Array.isArray(mod.courses) ? mod.courses : null;
  if (!mod || !course) notFound();

  const { data: rule } = await supabase
    .from("classroom_module_rules")
    .select("is_unlocked, unlock_at")
    .eq("classroom_id", classroomId)
    .eq("module_id", mod.id)
    .maybeSingle();

  if (!rule?.is_unlocked && !isUnlockPassed(rule?.unlock_at)) {
    return (
      <Card className="max-w-lg mx-auto mt-8 bg-card">
        <CardContent className="py-12 text-center space-y-3">
          <Lock className="h-8 w-8 mx-auto text-muted-foreground" />
          <p className="font-semibold text-foreground">
            Module này chưa được mở khóa
          </p>
          <Link
            href={`/learn/classrooms/${classroomId}`}
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            Về lộ trình lớp học
          </Link>
        </CardContent>
      </Card>
    );
  }

  const { data: deck } = await supabase
    .from("flashcard_decks")
    .select(
      "id, flashcards ( id, front_text, reading_text, han_viet, back_meaning, example_sentence, example_translation, audio_url, sort_order )"
    )
    .eq("lesson_id", lessonId)
    .limit(1)
    .maybeSingle();

  const rawCards =
    deck && Array.isArray(deck.flashcards)
      ? deck.flashcards.slice().sort((a, b) => a.sort_order - b.sort_order)
      : [];

  const cardIds = rawCards.map((c) => c.id);
  const progressMap = new Map<string, "learning" | "known">();
  if (cardIds.length > 0) {
    const { data: progressRows } = await supabase
      .from("flashcard_progress")
      .select("flashcard_id, status")
      .eq("student_id", user.id)
      .in("flashcard_id", cardIds);

    (progressRows ?? []).forEach((r) => {
      progressMap.set(r.flashcard_id, r.status);
    });
  }

  const initialCards: StudentFlashcardItem[] = await Promise.all(
    rawCards.map(async (c) => ({
      id: c.id,
      front_text: c.front_text,
      reading_text: c.reading_text,
      han_viet: c.han_viet,
      back_meaning: c.back_meaning,
      example_sentence: c.example_sentence,
      example_translation: c.example_translation,
      audio_url: c.audio_url
        ? await resolveMediaUrl("course-assets", c.audio_url)
        : null,
      status: progressMap.get(c.id) ?? "learning",
    }))
  );

  const parsedSettings = CourseSettingsSchema.safeParse(course.settings_json);
  const preset = SUBJECT_PRESETS[course.subject_type] ?? SUBJECT_PRESETS.japanese;

  return (
    <FlashcardViewer
      backHref={`/learn/classrooms/${classroomId}/lessons/${lessonId}`}
      lessonTitle={lesson.title}
      subjectType={course.subject_type}
      enableFurigana={
        parsedSettings.success
          ? parsedSettings.data.enable_furigana
          : preset.enableFuriganaDefault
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
      initialCards={initialCards}
    />
  );
}

export default function StudentFlashcardsPage({
  params,
}: {
  params: Promise<{ classroomId: string; lessonId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="max-w-2xl mx-auto space-y-5">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <FlashcardsLoader params={params} />
    </Suspense>
  );
}
