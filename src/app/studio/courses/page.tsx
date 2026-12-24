import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CourseSettingsSchema } from "@/lib/schemas/contracts";
import {
  CoursesClient,
  type CourseListItem,
} from "@/components/studio/courses-client";
import { Skeleton } from "@/components/ui/skeleton";

async function StudioCoursesLoader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=%2Fstudio%2Fcourses");
  }

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("role, workspace_id, workspaces ( id, default_subject )")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  const workspace =
    membership?.workspaces && !Array.isArray(membership.workspaces)
      ? membership.workspaces
      : null;

  if (!workspace) {
    redirect("/onboarding");
  }

  const { data: coursesData } = await supabase
    .from("courses")
    .select(
      "id, title, description, subject_type, level_tag, settings_json, is_archived, updated_at, modules ( id, lessons ( id ) ), classrooms ( id )"
    )
    .eq("workspace_id", workspace.id)
    .order("updated_at", { ascending: false });

  const courses: CourseListItem[] = (coursesData ?? []).map((row) => {
    const parsedSettings = CourseSettingsSchema.safeParse(row.settings_json);
    const modules = Array.isArray(row.modules) ? row.modules : [];
    const lessonCount = modules.reduce(
      (sum, m) => sum + (Array.isArray(m.lessons) ? m.lessons.length : 0),
      0
    );
    const classrooms = Array.isArray(row.classrooms) ? row.classrooms : [];

    return {
      id: row.id,
      title: row.title,
      description: row.description,
      subject_type: row.subject_type,
      level_tag: row.level_tag,
      settings: parsedSettings.success
        ? parsedSettings.data
        : {
            enable_furigana: row.subject_type === "japanese",
            enable_tts: true,
            tts_lang: row.subject_type === "japanese" ? "ja-JP" : "vi-VN",
          },
      is_archived: row.is_archived,
      module_count: modules.length,
      lesson_count: lessonCount,
      classroom_count: classrooms.length,
      updated_at: row.updated_at,
    };
  });

  return (
    <CoursesClient
      workspaceId={workspace.id}
      defaultSubject={workspace.default_subject}
      canEdit={membership?.role === "owner"}
      courses={courses}
    />
  );
}

export default function StudioCoursesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="flex justify-between">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-11 w-40" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <Skeleton className="h-52 w-full rounded-xl" />
            <Skeleton className="h-52 w-full rounded-xl" />
            <Skeleton className="h-52 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <StudioCoursesLoader />
    </Suspense>
  );
}
