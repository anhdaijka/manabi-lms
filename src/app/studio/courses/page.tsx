import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";
import { createCacheClient, getClaimsUser } from "@/lib/supabase/server";
import { resolveUserAccess } from "@/lib/auth/rbac";
import {
  getActiveWorkspaceCookie,
  resolveStudioWorkspaceContext,
} from "@/lib/auth/active-workspace";
import {
  CourseSettingsSchema,
  type SubjectType,
} from "@/lib/schemas/contracts";
import { SUBJECT_PRESETS } from "@/lib/constants/subjects";
import {
  CoursesClient,
  type CourseListItem,
} from "@/components/studio/courses-client";
import { Skeleton } from "@/components/ui/skeleton";

type StudioCoursesData =
  | { status: "unauthenticated" }
  | { status: "no_workspace" }
  | {
      status: "ok";
      workspaceId: string;
      defaultSubject: SubjectType;
      canEdit: boolean;
      courses: CourseListItem[];
    };

async function getStudioCoursesData(
  preferredWorkspaceId: string | null
): Promise<StudioCoursesData> {
  "use cache: private";
  cacheLife({ stale: 60 });

  const supabase = await createCacheClient();
  const user = await getClaimsUser(supabase);
  if (!user) return { status: "unauthenticated" };

  const access = await resolveUserAccess(supabase, user.id);
  const wsContext = await resolveStudioWorkspaceContext(
    supabase,
    user.id,
    access.systemRole,
    preferredWorkspaceId
  );

  const workspace = wsContext.activeWorkspace;
  if (!workspace) return { status: "no_workspace" };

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
            enable_furigana:
              SUBJECT_PRESETS[row.subject_type]?.enableFuriganaDefault ?? false,
            enable_tts: true,
            tts_lang:
              SUBJECT_PRESETS[row.subject_type]?.ttsLangDefault ?? "vi-VN",
            enable_tone_colors: row.subject_type === "chinese",
          },
      is_archived: row.is_archived,
      module_count: modules.length,
      lesson_count: lessonCount,
      classroom_count: classrooms.length,
      updated_at: row.updated_at,
    };
  });

  return {
    status: "ok",
    workspaceId: workspace.id,
    defaultSubject: workspace.default_subject,
    canEdit:
      access.isPlatformAdmin ||
      workspace.role === "owner" ||
      workspace.role === "co_teacher",
    courses,
  };
}

async function StudioCoursesLoader() {
  const preferredWorkspaceId = await getActiveWorkspaceCookie();
  const data = await getStudioCoursesData(preferredWorkspaceId);
  if (data.status === "unauthenticated") {
    redirect("/login?redirect=%2Fstudio%2Fcourses");
  }
  if (data.status === "no_workspace") {
    return null;
  }

  return (
    <CoursesClient
      workspaceId={data.workspaceId}
      defaultSubject={data.defaultSubject}
      canEdit={data.canEdit}
      courses={data.courses}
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
