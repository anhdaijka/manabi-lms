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
  WorkspaceBrandingConfigSchema,
  type SubjectType,
} from "@/lib/schemas/contracts";
import { SUBJECT_PRESETS } from "@/lib/constants/subjects";
import { WorkspaceSettingsForm } from "@/components/studio/workspace-settings-form";
import { StorageHygieneCard } from "@/components/studio/storage-hygiene-card";
import { Skeleton } from "@/components/ui/skeleton";

type StudioSettingsData =
  | { status: "unauthenticated" }
  | { status: "no_workspace" }
  | {
      status: "ok";
      workspace: {
        id: string;
        name: string;
        slug: string;
        bio: string;
        default_subject: SubjectType;
        skill_tags: string[];
      };
      expiredMediaCount: number;
      canEdit: boolean;
    };

async function getStudioSettingsData(
  preferredWorkspaceId: string | null
): Promise<StudioSettingsData> {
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

  const parsedBranding = WorkspaceBrandingConfigSchema.safeParse(
    workspace.branding_config_json
  );
  const skillTags = parsedBranding.success
    ? parsedBranding.data.skill_tags
    : SUBJECT_PRESETS[workspace.default_subject].skillTags;

  let expiredMediaCount = 0;
  const { data: classrooms } = await supabase
    .from("classrooms")
    .select("id")
    .eq("workspace_id", workspace.id);
  const classroomIds = (classrooms ?? []).map((c) => c.id);
  if (classroomIds.length > 0) {
    const { count } = await supabase
      .from("submissions")
      .select("id", { count: "exact", head: true })
      .in("classroom_id", classroomIds)
      .not("media_expires_at", "is", null)
      .lte("media_expires_at", new Date().toISOString());
    expiredMediaCount = count ?? 0;
  }

  return {
    status: "ok",
    workspace: {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      bio: workspace.bio ?? "",
      default_subject: workspace.default_subject,
      skill_tags: skillTags,
    },
    expiredMediaCount,
    canEdit: access.isPlatformAdmin || workspace.role === "owner",
  };
}

async function StudioSettingsLoader() {
  const preferredWorkspaceId = await getActiveWorkspaceCookie();
  const data = await getStudioSettingsData(preferredWorkspaceId);
  if (data.status === "unauthenticated") {
    redirect("/login?redirect=%2Fstudio%2Fsettings");
  }
  if (data.status === "no_workspace") {
    return null;
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Cài đặt Workspace
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Cập nhật thông tin giáo viên, môn học mặc định và danh sách nhãn kỹ năng gợi ý.
        </p>
      </div>

      <WorkspaceSettingsForm
        workspace={data.workspace}
        canEdit={data.canEdit}
      />

      <StorageHygieneCard
        workspaceId={data.workspace.id}
        expiredMediaCount={data.expiredMediaCount}
        canEdit={data.canEdit}
      />
    </div>
  );
}

export default function StudioSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 max-w-4xl">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
      }
    >
      <StudioSettingsLoader />
    </Suspense>
  );
}
