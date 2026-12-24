import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OnboardingClient } from "@/components/auth/onboarding-client";
import { Skeleton } from "@/components/ui/skeleton";

async function OnboardingContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=%2Fonboarding");
  }

  const [profileRes, membershipRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("workspace_members")
      .select("workspace_id", { count: "exact", head: true })
      .eq("user_id", user.id),
  ]);

  const userName =
    profileRes.data?.full_name || user.email?.split("@")[0] || "bạn";

  return (
    <OnboardingClient
      userName={userName}
      hasWorkspace={(membershipRes.count ?? 0) > 0}
    />
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-3xl space-y-6">
          <div className="space-y-2 text-center">
            <Skeleton className="h-8 w-56 mx-auto" />
            <Skeleton className="h-4 w-80 mx-auto" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}
