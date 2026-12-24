import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPostAuthDestination } from "@/lib/actions/auth";
import { sanitizeRedirectPath } from "@/lib/utils/redirect";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawRedirect = searchParams.get("redirect");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      const targetPath = rawRedirect
        ? sanitizeRedirectPath(rawRedirect, "/learn")
        : await getPostAuthDestination();

      const forwardedHost = request.headers.get("x-forwarded-host");
      const isLocalEnv = process.env.NODE_ENV === "development";

      if (isLocalEnv) {
        return NextResponse.redirect(`${origin}${targetPath}`);
      }
      if (forwardedHost) {
        return NextResponse.redirect(`https://${forwardedHost}${targetPath}`);
      }
      return NextResponse.redirect(`${origin}${targetPath}`);
    }
  }

  const loginUrl = new URL("/login", origin);
  loginUrl.searchParams.set("error", "oauth_callback_failed");
  if (rawRedirect) {
    loginUrl.searchParams.set("redirect", sanitizeRedirectPath(rawRedirect));
  }
  return NextResponse.redirect(loginUrl);
}
