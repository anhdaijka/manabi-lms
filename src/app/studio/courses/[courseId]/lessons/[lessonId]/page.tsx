import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolveMediaUrl } from "@/lib/storage/server";
import {
  AssignmentConfigSchema,
  CourseSettingsSchema,
  WorkspaceBrandingConfigSchema,
} from "@/lib/schemas/contracts";
import { SUBJECT_PRESETS } from "@/lib/constants/subjects";
import { LessonStudioClient } from "@/components/studio/lesson-studio-client";
import type { ResolvedLessonBlock } from "@/components/learn/lesson-viewer-content";
import type { StudioFlashcardItem } from "@/components/studio/flashcard-deck-editor";
import type { StudioAssignmentItem } from "@/components/studio/assignments-editor";
import { Skeleton } from "@/components/ui/skeleton";

async function LessonStudioLoader({
  params,
}: {
  params: Promise<{ courseId: string; lessonId: string }>;
}) {
  const { courseId, lessonId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      `/login?redirect=${encodeURIComponent(
        `/studio/courses/${courseId}/lessons/${lessonId}`
      )}`
    );
  }

  const { data: lesson } = await supabase
    .from("lessons")
    .select(
      "id, module_id, title, skill_tag, summary, estimated_minutes, modules ( id, title, course_id, courses ( id, workspace_id, title, subject_type, settings_json, workspaces ( branding_config_json ) ) )"
    )
    .eq("id", lessonId)
    .maybeSingle();

  if (!lesson) notFound();

  const mod =
    lesson.modules && !Array.isArray(lesson.modules) ? lesson.modules : null;
  const course =
    mod?.courses && !Array.isArray(mod.courses) ? mod.courses : null;

  if (!mod || !course || course.id !== courseId) {
    notFound();
  }

  const [membershipRes, adminRes] = await Promise.all([
    supabase
      .from("workspace_members")
      .select("role")
      .eq("workspace_id", course.workspace_id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.rpc("is_platform_admin"),
  ]);

  const isPlatformAdmin = !adminRes.error && adminRes.data === true;
  if (!membershipRes.data && !isPlatformAdmin) notFound();
  const canEditLesson =
    isPlatformAdmin ||
    membershipRes.data?.role === "owner" ||
    membershipRes.data?.role === "co_teacher";

  const [blocksRes, deckRes, assignmentsRes] = await Promise.all([
    supabase
      .from("lesson_blocks")
      .select("id, type, title, content_json, sort_order")
      .eq("lesson_id", lessonId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("flashcard_decks")
      .select(
        "id, flashcards ( id, deck_id, front_text, reading_text, han_viet, back_meaning, example_sentence, example_translation, audio_url, sort_order )"
      )
      .eq("lesson_id", lessonId)
      .limit(1)
      .maybeSingle(),
    supabase
      .from("assignments")
      .select(
        "id, title, instructions, type, quiz_mode, max_score, config_json, sort_order, question_groups ( id, assignment_id, title, passage_text, audio_url, audio_transcript, image_url, sort_order ), questions ( id, assignment_id, group_id, type, prompt, options_json, correct_answer_json, explanation, points, knowledge_tags, sort_order )"
      )
      .eq("lesson_id", lessonId)
      .order("sort_order", { ascending: true }),
  ]);

  const initialBlocks: ResolvedLessonBlock[] = await Promise.all(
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

  const initialFlashcards: StudioFlashcardItem[] = (
    deckRes.data && Array.isArray(deckRes.data.flashcards)
      ? deckRes.data.flashcards
      : []
  )
    .map((c) => ({
      id: c.id,
      deck_id: c.deck_id,
      front_text: c.front_text,
      reading_text: c.reading_text,
      han_viet: c.han_viet,
      back_meaning: c.back_meaning,
      example_sentence: c.example_sentence,
      example_translation: c.example_translation,
      audio_url: c.audio_url,
      sort_order: c.sort_order,
    }))
    .sort((a, b) => a.sort_order - b.sort_order);

  const assignments: StudioAssignmentItem[] = (assignmentsRes.data ?? []).map(
    (a) => {
      const parsedCfg = AssignmentConfigSchema.safeParse(a.config_json ?? {});
      const groups = (Array.isArray(a.question_groups) ? a.question_groups : [])
        .slice()
        .sort((x, y) => x.sort_order - y.sort_order);
      const questions = (Array.isArray(a.questions) ? a.questions : [])
        .map((q) => ({
          id: q.id,
          assignment_id: q.assignment_id,
          group_id: q.group_id,
          type: q.type,
          prompt: q.prompt,
          options_json: q.options_json,
          correct_answer_json: q.correct_answer_json,
          explanation: q.explanation,
          points: Number(q.points),
          knowledge_tags: q.knowledge_tags ?? [],
          sort_order: q.sort_order,
        }))
        .sort((x, y) => x.sort_order - y.sort_order);

      return {
        id: a.id,
        title: a.title,
        instructions: a.instructions,
        type: a.type,
        quiz_mode: a.quiz_mode,
        max_score: Number(a.max_score),
        config: parsedCfg.success
          ? parsedCfg.data
          : {
              shuffle_questions: false,
              shuffle_options: false,
              time_limit_minutes: 0,
              max_attempts: 0,
              max_practice_checks: 3,
              allowed_submission_types: [
                "text",
                "video_url",
                "audio_record",
                "image_upload",
              ],
            },
        sort_order: a.sort_order,
        question_groups: groups,
        questions,
      };
    }
  );

  const parsedSettings = CourseSettingsSchema.safeParse(course.settings_json);
  const ws =
    course.workspaces && !Array.isArray(course.workspaces)
      ? course.workspaces
      : null;
  const parsedBranding = WorkspaceBrandingConfigSchema.safeParse(
    ws?.branding_config_json ?? {}
  );
  const skillTags =
    parsedSettings.success && parsedSettings.data.skill_tags?.length
      ? parsedSettings.data.skill_tags
      : parsedBranding.success
        ? parsedBranding.data.skill_tags
        : SUBJECT_PRESETS[course.subject_type].skillTags;

  const preset = SUBJECT_PRESETS[course.subject_type] ?? SUBJECT_PRESETS.japanese;

  return (
    <LessonStudioClient
      workspaceId={course.workspace_id}
      courseId={course.id}
      courseTitle={course.title}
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
      moduleTitle={mod.title}
      skillTags={skillTags}
      canEdit={canEditLesson}
      lesson={{
        id: lesson.id,
        title: lesson.title,
        skill_tag: lesson.skill_tag,
        summary: lesson.summary,
        estimated_minutes: lesson.estimated_minutes ?? 15,
      }}
      initialBlocks={initialBlocks}
      initialDeckId={deckRes.data?.id ?? null}
      initialFlashcards={initialFlashcards}
      assignments={assignments}
    />
  );
}

export default function LessonStudioPage({
  params,
}: {
  params: Promise<{ courseId: string; lessonId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-10 w-80" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <LessonStudioLoader params={params} />
    </Suspense>
  );
}
