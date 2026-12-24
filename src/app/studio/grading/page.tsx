import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";
import { createCacheClient, getClaimsUser } from "@/lib/supabase/server";
import { resolveUserAccess } from "@/lib/auth/rbac";
import {
  getActiveWorkspaceCookie,
  resolveStudioWorkspaceContext,
} from "@/lib/auth/active-workspace";
import { isStoragePath } from "@/lib/storage/paths";
import { AssignmentConfigSchema } from "@/lib/schemas/contracts";
import {
  GradingQueueClient,
  type GradingQueueItem,
} from "@/components/studio/grading-queue-client";
import { Skeleton } from "@/components/ui/skeleton";

type StudioGradingData =
  | { status: "unauthenticated" }
  | { status: "no_workspace" }
  | { status: "ok"; initialItems: GradingQueueItem[] };

async function signSubmissionMedia(
  supabase: Awaited<ReturnType<typeof createCacheClient>>,
  pathOrUrl: string | null | undefined
): Promise<string | null> {
  if (!pathOrUrl) return null;
  if (!isStoragePath(pathOrUrl)) return pathOrUrl;
  const { data, error } = await supabase.storage
    .from("submission-media")
    .createSignedUrl(pathOrUrl, 3600);
  if (error || !data) return null;
  return data.signedUrl;
}

async function getStudioGradingData(
  preferredWorkspaceId: string | null
): Promise<StudioGradingData> {
  "use cache: private";
  cacheLife({ stale: 45 });

  const supabase = await createCacheClient();
  const user = await getClaimsUser(supabase);
  if (!user) return { status: "unauthenticated" };

  const access = await resolveUserAccess(supabase, user.id);
  const wsContext = await resolveStudioWorkspaceContext(
    supabase,
    user.id,
    access.systemRole,
    preferredWorkspaceId
  );

  if (!wsContext.activeWorkspace) return { status: "no_workspace" };

  const { data: classrooms } = await supabase
    .from("classrooms")
    .select("id, name")
    .eq("workspace_id", wsContext.activeWorkspace.id);

  const classroomIds = (classrooms ?? []).map((c) => c.id);
  const classroomNameMap = new Map(
    (classrooms ?? []).map((c) => [c.id, c.name])
  );

  if (classroomIds.length === 0) {
    return { status: "ok", initialItems: [] };
  }

  const [subsRes, deadlinesRes] = await Promise.all([
    supabase
      .from("submissions")
      .select(
        "id, classroom_id, assignment_id, student_id, attempt_number, status, score, teacher_feedback_text, teacher_feedback_audio_url, submitted_at, manual_payload_json, assignments ( title, instructions, max_score, config_json ), profiles!submissions_student_id_fkey ( full_name, email )"
      )
      .in("classroom_id", classroomIds)
      .in("status", ["submitted", "graded", "redo_requested"])
      .order("submitted_at", { ascending: true })
      .limit(200),
    supabase
      .from("classroom_assignment_deadlines")
      .select("classroom_id, assignment_id, due_at")
      .in("classroom_id", classroomIds),
  ]);

  const deadlineMap = new Map<string, string | null>();
  (deadlinesRes.data ?? []).forEach((d) => {
    deadlineMap.set(`${d.classroom_id}:${d.assignment_id}`, d.due_at);
  });

  const initialItems: GradingQueueItem[] = await Promise.all(
    (subsRes.data ?? []).map(async (s) => {
      const asg =
        s.assignments && !Array.isArray(s.assignments) ? s.assignments : null;
      const student =
        s.profiles && !Array.isArray(s.profiles) ? s.profiles : null;
      const cfg = AssignmentConfigSchema.safeParse(asg?.config_json ?? {});
      const payload =
        s.manual_payload_json &&
        typeof s.manual_payload_json === "object" &&
        !Array.isArray(s.manual_payload_json)
          ? (s.manual_payload_json as {
              text?: string;
              video_url?: string;
              video_embed_url?: string;
              audio_path?: string;
              image_paths?: string[];
            })
          : {};

      const signedAudioUrl = await signSubmissionMedia(
        supabase,
        payload.audio_path
      );
      const imagePaths = Array.isArray(payload.image_paths)
        ? payload.image_paths
        : [];
      const signedImageUrls = (
        await Promise.all(
          imagePaths.map((p) => signSubmissionMedia(supabase, p))
        )
      ).filter((u): u is string => Boolean(u));

      const dueAt =
        deadlineMap.get(`${s.classroom_id}:${s.assignment_id}`) ?? null;
      const isLate = Boolean(
        dueAt &&
          s.submitted_at &&
          new Date(s.submitted_at).getTime() > new Date(dueAt).getTime()
      );

      return {
        id: s.id,
        classroom_id: s.classroom_id,
        classroom_name: classroomNameMap.get(s.classroom_id) ?? "Lớp học",
        assignment_id: s.assignment_id,
        assignment_title: asg?.title ?? "Bài tập",
        instructions: asg?.instructions ?? null,
        rubric_text: cfg.success ? cfg.data.rubric_text ?? null : null,
        max_score: Number(asg?.max_score ?? 10),
        student_name: student?.full_name || student?.email || "Học viên",
        attempt_number: s.attempt_number,
        submitted_at: s.submitted_at,
        status: s.status as "submitted" | "graded" | "redo_requested",
        score: s.score !== null ? Number(s.score) : null,
        teacher_feedback_text: s.teacher_feedback_text,
        teacher_feedback_audio_path: s.teacher_feedback_audio_url,
        due_at: dueAt,
        is_late: isLate,
        manual_payload: {
          text: payload.text,
          video_url: payload.video_url,
          video_embed_url: payload.video_embed_url,
        },
        signed_audio_url: signedAudioUrl,
        signed_image_urls: signedImageUrls,
      };
    })
  );

  return { status: "ok", initialItems };
}

async function GradingLoader({
  searchParams,
}: {
  searchParams: Promise<{ classroomId?: string; assignmentId?: string }>;
}) {
  const [params, preferredWorkspaceId] = await Promise.all([
    searchParams,
    getActiveWorkspaceCookie(),
  ]);
  const data = await getStudioGradingData(preferredWorkspaceId);
  if (data.status === "unauthenticated") {
    redirect("/login?redirect=%2Fstudio%2Fgrading");
  }
  if (data.status === "no_workspace") {
    return null;
  }

  return (
    <GradingQueueClient
      initialItems={data.initialItems}
      initialClassroomFilter={params.classroomId || "all"}
      initialAssignmentFilter={params.assignmentId || "all"}
    />
  );
}

export default function StudioGradingPage({
  searchParams,
}: {
  searchParams: Promise<{ classroomId?: string; assignmentId?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-10 w-64" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Skeleton className="lg:col-span-7 h-96 rounded-xl" />
            <Skeleton className="lg:col-span-5 h-96 rounded-xl" />
          </div>
        </div>
      }
    >
      <GradingLoader searchParams={searchParams} />
    </Suspense>
  );
}
