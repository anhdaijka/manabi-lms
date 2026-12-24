import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  AdminConsoleClient,
  type AdminInviteCodeItem,
  type AdminStudyAudioItem,
  type AdminTeacherRequestItem,
} from "@/components/admin/admin-console-client";
import { Skeleton } from "@/components/ui/skeleton";

async function AdminConsoleLoader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=%2Fadmin");
  }

  const { data: isAdmin, error: adminErr } = await supabase.rpc(
    "is_platform_admin"
  );
  if (adminErr || isAdmin !== true) {
    redirect("/learn");
  }

  const [requestsRes, codesRes, audioRes] = await Promise.all([
    supabase
      .from("teacher_requests")
      .select(
        "id, user_id, workspace_name, workspace_slug, default_subject, bio, status, admin_note, created_at, reviewed_at"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("teacher_invite_codes")
      .select(
        "id, code, note, max_uses, used_count, expires_at, is_active, created_at"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("study_audio_presets")
      .select(
        "id, title, provider, source_url, embed_url, mood_tag, sort_order, is_active, created_at"
      )
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false }),
  ]);

  const rawRequests = requestsRes.data ?? [];
  const applicantIds = Array.from(
    new Set(rawRequests.map((item) => item.user_id))
  );

  const profileMap = new Map<
    string,
    { full_name: string | null; email: string }
  >();

  if (applicantIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", applicantIds);

    for (const profile of profiles ?? []) {
      profileMap.set(profile.id, {
        full_name: profile.full_name,
        email: profile.email,
      });
    }
  }

  const requests: AdminTeacherRequestItem[] = rawRequests.map((item) => {
    const profile = profileMap.get(item.user_id);
    return {
      id: item.id,
      user_id: item.user_id,
      applicant_name:
        profile?.full_name ||
        profile?.email?.split("@")[0] ||
        "Người dùng",
      applicant_email: profile?.email || "—",
      workspace_name: item.workspace_name,
      workspace_slug: item.workspace_slug,
      default_subject: item.default_subject,
      bio: item.bio,
      status:
        item.status === "approved" || item.status === "rejected"
          ? item.status
          : "pending",
      admin_note: item.admin_note,
      created_at: item.created_at,
      reviewed_at: item.reviewed_at,
    };
  });

  const inviteCodes: AdminInviteCodeItem[] = (codesRes.data ?? []).map(
    (item) => ({
      id: item.id,
      code: item.code,
      note: item.note,
      max_uses: item.max_uses,
      used_count: item.used_count,
      expires_at: item.expires_at,
      is_active: item.is_active,
      created_at: item.created_at,
    })
  );

  const audioMigrationMissing = Boolean(
    audioRes.error &&
      (audioRes.error.code === "42P01" ||
        audioRes.error.message.includes("study_audio_presets"))
  );

  const audioPresets: AdminStudyAudioItem[] = (audioRes.data ?? []).map(
    (item) => ({
      id: item.id,
      title: item.title,
      provider:
        item.provider === "spotify" || item.provider === "soundcloud"
          ? item.provider
          : "youtube",
      source_url: item.source_url,
      embed_url: item.embed_url,
      mood_tag: item.mood_tag,
      sort_order: item.sort_order,
      is_active: item.is_active,
      created_at: item.created_at,
    })
  );

  return (
    <AdminConsoleClient
      requests={requests}
      inviteCodes={inviteCodes}
      audioPresets={audioPresets}
      audioMigrationMissing={audioMigrationMissing}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-64" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
          <Skeleton className="h-72 rounded-xl" />
        </div>
      }
    >
      <AdminConsoleLoader />
    </Suspense>
  );
}
