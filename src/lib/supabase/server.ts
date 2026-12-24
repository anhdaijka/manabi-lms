import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";

export interface VerifiedClaimsUser {
  id: string;
  email: string;
}

async function buildServerClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Thiếu biến môi trường NEXT_PUBLIC_SUPABASE_URL hoặc NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
    );
  }

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Được gọi từ Server Component — Proxy sẽ lo làm mới session cookie.
        }
      },
    },
  });
}

export async function createClient() {
  await io();
  return buildServerClient();
}

export async function createCacheClient() {
  return buildServerClient();
}

export async function getClaimsUser(
  supabase: Awaited<ReturnType<typeof buildServerClient>>
): Promise<VerifiedClaimsUser | null> {
  const { data, error } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (error || typeof sub !== "string" || sub.length === 0) {
    return null;
  }
  return {
    id: sub,
    email: typeof data?.claims.email === "string" ? data.claims.email : "",
  };
}
