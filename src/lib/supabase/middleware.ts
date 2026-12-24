import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { sanitizeRedirectPath } from "@/lib/utils/redirect";

const PROTECTED_PREFIXES = ["/studio", "/learn", "/onboarding"];
const AUTH_PAGES = ["/login", "/register"];

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return supabaseResponse;
  }

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
        if (headers) {
          Object.entries(headers).forEach(([headerKey, headerValue]) => {
            supabaseResponse.headers.set(headerKey, headerValue);
          });
        }
      },
    },
  });

  // Luôn dùng getUser() để xác thực lại JWT với Supabase Auth server (không tin getSession() trên server).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isAuthPage = AUTH_PAGES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  if (!user && isProtected) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("redirect", `${pathname}${search}`);
    const redirectResponse = NextResponse.redirect(loginUrl);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    return redirectResponse;
  }

  const isServerAction = request.headers.has("next-action");
  if (user && isAuthPage && request.method === "GET" && !isServerAction) {
    let fallbackTarget = "/learn";
    const rawRedirect = request.nextUrl.searchParams.get("redirect");
    if (!rawRedirect) {
      const [profileRes, membershipRes, enrollmentRes] = await Promise.all([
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
      ]);

      const hasWorkspace = (membershipRes.count ?? 0) > 0;
      const hasEnrollment = (enrollmentRes.count ?? 0) > 0;

      if (!hasWorkspace && !hasEnrollment) {
        fallbackTarget = "/onboarding";
      } else if (hasWorkspace && !hasEnrollment) {
        fallbackTarget = "/studio";
      } else if (!hasWorkspace && hasEnrollment) {
        fallbackTarget = "/learn";
      } else {
        fallbackTarget =
          profileRes.data?.default_portal === "studio" ? "/studio" : "/learn";
      }
    }

    const safeTarget = sanitizeRedirectPath(rawRedirect, fallbackTarget);
    const targetUrl = new URL(safeTarget, request.url);
    const redirectResponse = NextResponse.redirect(targetUrl);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    return redirectResponse;
  }

  return supabaseResponse;
}
