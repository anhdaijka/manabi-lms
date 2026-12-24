"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Đăng xuất người dùng hiện tại và chuyển về trang /login.
 */
export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

/**
 * Xác định đích đến sau khi đăng nhập dựa trên vai trò thực tế của người dùng:
 * - Mặc định mọi tài khoản mới là Học sinh -> /learn
 * - Có cả Workspace & Enrollment -> ưu tiên profiles.default_portal
 * - Chỉ có Workspace -> /studio
 * - Chỉ có Enrollment -> /learn
 */
export async function getPostAuthDestination(): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return "/login";
  }

  const [profileRes, membershipRes, enrollmentRes, adminRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("default_portal")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("workspace_members")
      .select("workspace_id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("enrollments")
      .select("id", { count: "exact", head: true })
      .eq("student_id", user.id),
    supabase.rpc("is_platform_admin"),
  ]);

  const hasWorkspace = (membershipRes.count ?? 0) > 0;
  const hasEnrollment = (enrollmentRes.count ?? 0) > 0;
  const isPlatformAdmin = !adminRes.error && adminRes.data === true;

  if (!hasWorkspace && !hasEnrollment) {
    return isPlatformAdmin ? "/admin" : "/learn";
  }

  if (hasWorkspace && !hasEnrollment) {
    return "/studio";
  }

  if (!hasWorkspace && hasEnrollment) {
    return "/learn";
  }

  return profileRes.data?.default_portal === "studio" ? "/studio" : "/learn";
}
