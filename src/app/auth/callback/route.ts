import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPostAuthDestination } from "@/lib/actions/auth";
import { getServerAppOrigin } from "@/lib/constants/site";
import { sanitizeRedirectPath } from "@/lib/utils/redirect";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const appOrigin = getServerAppOrigin(request.url);
  const code = searchParams.get("code");
  const rawRedirect = searchParams.get("redirect");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      const targetPath = rawRedirect
        ? sanitizeRedirectPath(rawRedirect, "/learn")
        : await getPostAuthDestination();

      return NextResponse.redirect(`${appOrigin}${targetPath}`);
    }
  }

  const loginUrl = new URL("/login", appOrigin);
  loginUrl.searchParams.set("error", "oauth_callback_failed");
  if (rawRedirect) {
    loginUrl.searchParams.set("redirect", sanitizeRedirectPath(rawRedirect));
  }
  return NextResponse.redirect(loginUrl);
}
