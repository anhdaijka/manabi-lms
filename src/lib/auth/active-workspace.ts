import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { SubjectType, SystemRole, WorkspaceRole } from "@/lib/schemas/contracts";

export const ACTIVE_WORKSPACE_COOKIE = "manabi_active_workspace_id";

export interface ResolvedStudioWorkspace {
  id: string;
  name: string;
  slug: string;
  bio: string | null;
  default_subject: SubjectType;
  owner_id: string;
  role: WorkspaceRole;
  branding_config_json: unknown;
}

export interface StudioWorkspaceContext {
  workspaces: ResolvedStudioWorkspace[];
  activeWorkspace: ResolvedStudioWorkspace | null;
  ownedWorkspaceCount: number;
  canCreateWorkspace: boolean;
}

export async function getActiveWorkspaceCookie(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value?.trim();
    return raw && raw.length >= 16 ? raw : null;
  } catch {
    return null;
  }
}

export async function resolveStudioWorkspaceContext(
  supabase: SupabaseClient<Database>,
  userId: string,
  systemRole: SystemRole,
  preferredWorkspaceId?: string | null
): Promise<StudioWorkspaceContext> {
  const { data: memberships } = await supabase
    .from("workspace_members")
    .select(
      "role, workspaces ( id, name, slug, bio, default_subject, owner_id, branding_config_json )"
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  const memberRoleMap = new Map<string, WorkspaceRole>();
  const list: ResolvedStudioWorkspace[] = [];

  for (const row of memberships ?? []) {
    const ws =
      row.workspaces && !Array.isArray(row.workspaces) ? row.workspaces : null;
    if (!ws) continue;
    const role = (row.role as WorkspaceRole) ?? "owner";
    memberRoleMap.set(ws.id, role);
    list.push({
      id: ws.id,
      name: ws.name,
      slug: ws.slug,
      bio: ws.bio ?? null,
      default_subject: ws.default_subject,
      owner_id: ws.owner_id,
      role,
      branding_config_json: ws.branding_config_json,
    });
  }

  // Admin có thể thấy & chuyển đổi sang mọi Workspace trong nền tảng
  if (systemRole === "admin") {
    const { data: allWorkspaces } = await supabase
      .from("workspaces")
      .select("id, name, slug, bio, default_subject, owner_id, branding_config_json")
      .order("created_at", { ascending: false });

    const seen = new Set(list.map((w) => w.id));
    for (const ws of allWorkspaces ?? []) {
      if (seen.has(ws.id)) continue;
      list.push({
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        bio: ws.bio ?? null,
        default_subject: ws.default_subject,
        owner_id: ws.owner_id,
        role: memberRoleMap.get(ws.id) ?? "owner",
        branding_config_json: ws.branding_config_json,
      });
    }
  }

  const ownedWorkspaceCount = list.filter((w) => w.owner_id === userId).length;
  const activeWorkspace =
    (preferredWorkspaceId
      ? list.find((w) => w.id === preferredWorkspaceId)
      : null) ??
    list.find((w) => w.owner_id === userId) ??
    list[0] ??
    null;

  return {
    workspaces: list,
    activeWorkspace,
    ownedWorkspaceCount,
    canCreateWorkspace: systemRole === "admin" || ownedWorkspaceCount === 0,
  };
}
