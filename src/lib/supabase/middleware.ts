import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import {
  getServerAppOrigin,
  isLocalHost,
  PRODUCTION_APP_HOST,
  PRODUCTION_APP_URL,
} from "@/lib/constants/site";
import { sanitizeRedirectPath } from "@/lib/utils/redirect";

const PROTECTED_PREFIXES = ["/studio", "/learn", "/onboarding", "/admin"];
const AUTH_PAGES = ["/login", "/register"];

export async function updateSession(request: NextRequest) {
  const { hostname, pathname, search, searchParams } = request.nextUrl;

  if (
    process.env.NODE_ENV === "production" &&
    !isLocalHost(hostname) &&
    hostname !== PRODUCTION_APP_HOST
  ) {
    const destPath =
      pathname === "/" && searchParams.has("code") ? "/auth/callback" : pathname;
    return NextResponse.redirect(
      new URL(`${destPath}${search}`, PRODUCTION_APP_URL),
      307
    );
  }

  if (pathname === "/" && searchParams.has("code")) {
    return NextResponse.redirect(
      new URL(`/auth/callback${search}`, request.url),
      307
    );
  }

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

  // Dùng getClaims() để xác thực JWT nhanh bằng JWKS cache cục bộ (giảm gọi /auth/v1/user lặp lại).
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isAuthPage = AUTH_PAGES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  if (!userId && isProtected) {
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
  if (userId && isAuthPage && request.method === "GET" && !isServerAction) {
    let fallbackTarget = "/learn";
    const rawRedirect = request.nextUrl.searchParams.get("redirect");
    if (!rawRedirect) {
      const [profileRes, membershipRes, enrollmentRes, adminRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("default_portal")
          .eq("id", userId)
          .maybeSingle(),
        supabase
          .from("workspace_members")
          .select("workspace_id", { count: "exact", head: true })
          .eq("user_id", userId),
        supabase
          .from("enrollments")
          .select("id", { count: "exact", head: true })
          .eq("student_id", userId),
        supabase.rpc("is_platform_admin"),
      ]);

      const hasWorkspace = (membershipRes.count ?? 0) > 0;
      const hasEnrollment = (enrollmentRes.count ?? 0) > 0;
      const isPlatformAdmin = !adminRes.error && adminRes.data === true;

      if (!hasWorkspace && !hasEnrollment) {
        fallbackTarget = isPlatformAdmin ? "/admin" : "/learn";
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
    const targetUrl = new URL(safeTarget, getServerAppOrigin(request.url));
    const redirectResponse = NextResponse.redirect(targetUrl);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    return redirectResponse;
  }

  return supabaseResponse;
}
