import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { WorkspaceBrandingConfigSchema } from "@/lib/schemas/contracts";
import { SUBJECT_PRESETS } from "@/lib/constants/subjects";
import { WorkspaceSettingsForm } from "@/components/studio/workspace-settings-form";
import { StorageHygieneCard } from "@/components/studio/storage-hygiene-card";
import { Skeleton } from "@/components/ui/skeleton";

async function StudioSettingsLoader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=%2Fstudio%2Fsettings");
  }

  const { data: membership } = await supabase
    .from("workspace_members")
    .select(
      "role, workspaces ( id, name, slug, bio, default_subject, branding_config_json )"
    )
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

  const canEdit = membership?.role === "owner";

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Cài đặt Workspace
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Cập nhật thông tin giáo viên, môn học mặc định và danh sách nhãn kỹ năng gợi ý.
        </p>
      </div>

      <WorkspaceSettingsForm
        workspace={{
          id: workspace.id,
          name: workspace.name,
          slug: workspace.slug,
          bio: workspace.bio ?? "",
          default_subject: workspace.default_subject,
          skill_tags: skillTags,
        }}
        canEdit={canEdit}
      />

      <StorageHygieneCard
        workspaceId={workspace.id}
        expiredMediaCount={expiredMediaCount}
        canEdit={canEdit}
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
