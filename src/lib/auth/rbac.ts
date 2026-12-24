import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { SystemRole } from "@/lib/schemas/contracts";

export interface ResolvedUserAccess {
  systemRole: SystemRole;
  isPlatformAdmin: boolean;
  isSuspended: boolean;
  suspendedReason: string | null;
  hasWorkspace: boolean;
  fullName: string;
  email: string;
  avatarUrl: string | null;
}

export function getHomePortalForRole(role: SystemRole): "/learn" | "/studio" | "/admin" {
  if (role === "admin") return "/admin";
  if (role === "teacher") return "/studio";
  return "/learn";
}

export function canAccessPortal(
  role: SystemRole,
  portal: "learn" | "studio" | "admin"
): boolean {
  if (portal === "learn") return role === "student";
  if (portal === "studio") return role === "teacher" || role === "admin";
  return role === "admin";
}

export async function resolveUserAccess(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<ResolvedUserAccess> {
  const [profileWithRoleRes, membershipRes, adminRpcRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "full_name, email, avatar_url, is_platform_admin, is_suspended, suspended_reason, system_role"
      )
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("workspace_members")
      .select("workspace_id", { count: "exact", head: true })
      .eq("user_id", userId),
    supabase.rpc("is_platform_admin"),
  ]);

  let profileData = profileWithRoleRes.data as {
    full_name?: string;
    email?: string;
    avatar_url?: string | null;
    is_platform_admin?: boolean;
    is_suspended?: boolean;
    suspended_reason?: string | null;
    system_role?: string;
  } | null;

  // Tương thích ngược nếu Migration 013 (cột system_role) chưa chạy trên Supabase
  if (profileWithRoleRes.error) {
    const fallbackRes = await supabase
      .from("profiles")
      .select("full_name, email, avatar_url, is_platform_admin, is_suspended, suspended_reason")
      .eq("id", userId)
      .maybeSingle();
    profileData = fallbackRes.data;
  }

  const hasWorkspace = (membershipRes.count ?? 0) > 0;
  const isAdminFlag =
    profileData?.is_platform_admin === true ||
    profileData?.system_role === "admin" ||
    (!adminRpcRes.error && adminRpcRes.data === true);

  let systemRole: SystemRole = "student";
  if (isAdminFlag) {
    systemRole = "admin";
  } else if (profileData?.system_role === "teacher" || hasWorkspace) {
    systemRole = "teacher";
  }

  return {
    systemRole,
    isPlatformAdmin: systemRole === "admin",
    isSuspended: profileData?.is_suspended === true,
    suspendedReason: profileData?.suspended_reason ?? null,
    hasWorkspace,
    fullName: profileData?.full_name ?? "",
    email: profileData?.email ?? "",
    avatarUrl: profileData?.avatar_url ?? null,
  };
}
