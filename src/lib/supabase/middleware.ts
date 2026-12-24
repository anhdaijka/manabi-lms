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
  if (userId && request.method === "GET" && !isServerAction) {
    const isLearnRoute = pathname === "/learn" || pathname.startsWith("/learn/");
    const isStudioRoute = pathname === "/studio" || pathname.startsWith("/studio/");
    const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");

    if (isAuthPage || isLearnRoute || isStudioRoute || isAdminRoute) {
      const { resolveUserAccess, getHomePortalForRole, canAccessPortal } = await import(
        "@/lib/auth/rbac"
      );
      const access = await resolveUserAccess(supabase, userId);
      const homePortal = getHomePortalForRole(access.systemRole);

      if (isAuthPage) {
        const rawRedirect = request.nextUrl.searchParams.get("redirect");
        const safeTarget = sanitizeRedirectPath(rawRedirect, homePortal);
        const targetUrl = new URL(safeTarget, getServerAppOrigin(request.url));
        const redirectResponse = NextResponse.redirect(targetUrl);
        supabaseResponse.cookies.getAll().forEach((cookie) => {
          redirectResponse.cookies.set(cookie);
        });
        return redirectResponse;
      }

      const portalDenied =
        (isLearnRoute && !canAccessPortal(access.systemRole, "learn")) ||
        (isStudioRoute && !canAccessPortal(access.systemRole, "studio")) ||
        (isAdminRoute && !canAccessPortal(access.systemRole, "admin"));

      if (portalDenied) {
        const targetUrl = new URL(homePortal, getServerAppOrigin(request.url));
        const redirectResponse = NextResponse.redirect(targetUrl);
        supabaseResponse.cookies.getAll().forEach((cookie) => {
          redirectResponse.cookies.set(cookie);
        });
        return redirectResponse;
      }
    }
  }

  return supabaseResponse;
}

