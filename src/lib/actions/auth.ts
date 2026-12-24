"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getHomePortalForRole, resolveUserAccess } from "@/lib/auth/rbac";

/**
 * Đăng xuất người dùng hiện tại và chuyển về trang /login.
 */
export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

/**
 * Xác định đích đến sau khi đăng nhập dựa trên vai trò hệ thống (RBAC):
 * - student -> /learn
 * - teacher -> /studio (khóa cổng /learn)
 * - admin   -> /admin  (dùng /admin & /studio, khóa cổng /learn)
 */
export async function getPostAuthDestination(): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return "/login";
  }

  const access = await resolveUserAccess(supabase, user.id);
  return getHomePortalForRole(access.systemRole);
}

