import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  BecomeTeacherClient,
  type LatestTeacherRequest,
} from "@/components/learn/become-teacher-client";
import { Skeleton } from "@/components/ui/skeleton";

async function BecomeTeacherLoader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=%2Flearn%2Fbecome-teacher");
  }

  const [profileRes, membershipRes, requestRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("workspace_members")
      .select("workspace_id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("teacher_requests")
      .select(
        "id, workspace_name, workspace_slug, default_subject, bio, status, admin_note, created_at, reviewed_at"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if ((membershipRes.count ?? 0) > 0) {
    redirect("/studio");
  }

  const migrationPending =
    Boolean(requestRes.error) &&
    (requestRes.error?.code === "42P01" ||
      requestRes.error?.code === "PGRST205");

  const latestRequest: LatestTeacherRequest | null =
    !requestRes.error && requestRes.data
      ? {
          id: requestRes.data.id,
          workspace_name: requestRes.data.workspace_name,
          workspace_slug: requestRes.data.workspace_slug,
          default_subject: requestRes.data.default_subject,
          bio: requestRes.data.bio,
          status:
            requestRes.data.status === "approved" ||
            requestRes.data.status === "rejected"
              ? requestRes.data.status
              : "pending",
          admin_note: requestRes.data.admin_note,
          created_at: requestRes.data.created_at,
          reviewed_at: requestRes.data.reviewed_at,
        }
      : null;

  const userName =
    profileRes.data?.full_name || user.email?.split("@")[0] || "Giáo viên";

  return (
    <BecomeTeacherClient
      userName={userName}
      latestRequest={latestRequest}
      migrationPending={migrationPending}
    />
  );
}

export default function BecomeTeacherPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl space-y-6">
          <Skeleton className="h-5 w-40" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-full max-w-md" />
          </div>
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      }
    >
      <BecomeTeacherLoader />
    </Suspense>
  );
}
