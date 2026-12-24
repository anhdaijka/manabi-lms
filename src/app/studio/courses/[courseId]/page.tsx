import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  CourseSettingsSchema,
  WorkspaceBrandingConfigSchema,
} from "@/lib/schemas/contracts";
import { SUBJECT_PRESETS } from "@/lib/constants/subjects";
import {
  CourseTreeBuilder,
  type TreeModuleItem,
} from "@/components/studio/course-tree-builder";
import { Skeleton } from "@/components/ui/skeleton";

async function CourseTreeLoader({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?redirect=${encodeURIComponent(`/studio/courses/${courseId}`)}`);
  }

  const { data: course } = await supabase
    .from("courses")
    .select(
      "id, workspace_id, title, description, subject_type, level_tag, settings_json, workspaces ( branding_config_json )"
    )
    .eq("id", courseId)
    .maybeSingle();

  if (!course) {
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
  if (!membershipRes.data && !isPlatformAdmin) {
    notFound();
  }
  const canEditCourse =
    isPlatformAdmin ||
    membershipRes.data?.role === "owner" ||
    membershipRes.data?.role === "co_teacher";

  const { data: modulesData } = await supabase
    .from("modules")
    .select(
      "id, course_id, title, description, sort_order, lessons ( id, module_id, title, skill_tag, summary, estimated_minutes, sort_order, lesson_blocks ( id ), flashcard_decks ( id, flashcards ( id ) ), assignments ( id ) )"
    )
    .eq("course_id", courseId)
    .order("sort_order", { ascending: true });

  const initialModules: TreeModuleItem[] = (modulesData ?? []).map((mod) => {
    const rawLessons = Array.isArray(mod.lessons) ? mod.lessons : [];
    const lessons = rawLessons
      .map((l) => {
        const blocks = Array.isArray(l.lesson_blocks) ? l.lesson_blocks : [];
        const decks = Array.isArray(l.flashcard_decks) ? l.flashcard_decks : [];
        const flashcardCount = decks.reduce(
          (sum, d) => sum + (Array.isArray(d.flashcards) ? d.flashcards.length : 0),
          0
        );
        const assignments = Array.isArray(l.assignments) ? l.assignments : [];

        return {
          id: l.id,
          module_id: l.module_id,
          title: l.title,
          skill_tag: l.skill_tag,
          summary: l.summary,
          estimated_minutes: l.estimated_minutes ?? 15,
          sort_order: l.sort_order,
          block_count: blocks.length,
          flashcard_count: flashcardCount,
          assignment_count: assignments.length,
        };
      })
      .sort((a, b) => a.sort_order - b.sort_order);

    return {
      id: mod.id,
      course_id: mod.course_id,
      title: mod.title,
      description: mod.description,
      sort_order: mod.sort_order,
      lessons,
    };
  });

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

  return (
    <CourseTreeBuilder
      course={{
        id: course.id,
        title: course.title,
        description: course.description,
        level_tag: course.level_tag,
        enable_furigana: parsedSettings.success
          ? parsedSettings.data.enable_furigana
          : course.subject_type === "japanese",
      }}
      skillTags={skillTags}
      canEdit={canEditCourse}
      initialModules={initialModules}
    />
  );
}

export default function CourseDetailPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
      }
    >
      <CourseTreeLoader params={params} />
    </Suspense>
  );
}
