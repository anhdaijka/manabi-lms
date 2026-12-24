import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { resolveMediaUrl } from "@/lib/storage/server";
import {
  AssignmentConfigSchema,
  CourseSettingsSchema,
  type StudentAnswerValue,
} from "@/lib/schemas/contracts";
import { seededShuffle } from "@/lib/utils/quiz-helpers";
import { QuizAttemptShell } from "@/components/learn/quiz-attempt-shell";
import { ManualTaskSubmission } from "@/components/learn/manual-task-submission";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function isTimePassed(iso: string | null | undefined): boolean {
  if (!iso) return false;
  return new Date(iso).getTime() <= Date.now();
}

async function AssignmentLoader({
  params,
}: {
  params: Promise<{
    classroomId: string;
    lessonId: string;
    assignmentId: string;
  }>;
}) {
  const { classroomId, lessonId, assignmentId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      `/login?redirect=${encodeURIComponent(
        `/learn/classrooms/${classroomId}/lessons/${lessonId}/assignments/${assignmentId}`
      )}`
    );
  }

  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("status")
    .eq("classroom_id", classroomId)
    .eq("student_id", user.id)
    .maybeSingle();

  if (!enrollment || enrollment.status !== "active") {
    return (
      <Card className="max-w-lg mx-auto mt-8 bg-card">
        <CardContent className="py-12 text-center space-y-3">
          <Lock className="h-8 w-8 mx-auto text-amber-600" />
          <p className="font-semibold text-foreground">
            Bạn chưa có quyền truy cập lớp học này
          </p>
          <Link href="/learn" className={cn(buttonVariants({ variant: "outline" }))}>
            Về trang Lớp học
          </Link>
        </CardContent>
      </Card>
    );
  }

  const { data: classroom } = await supabase
    .from("classrooms")
    .select("course_id")
    .eq("id", classroomId)
    .maybeSingle();

  const { data: assignment } = await supabase
    .from("assignments")
    .select(
      "id, course_id, lesson_id, title, instructions, type, quiz_mode, max_score, config_json, courses ( id, subject_type, settings_json )"
    )
    .eq("id", assignmentId)
    .maybeSingle();

  if (!classroom || !assignment || assignment.course_id !== classroom.course_id) {
    notFound();
  }

  // Kiểm tra module unlock nếu bài tập gắn với lesson
  if (assignment.lesson_id) {
    const { data: lesson } = await supabase
      .from("lessons")
      .select("module_id")
      .eq("id", assignment.lesson_id)
      .maybeSingle();

    if (lesson) {
      const { data: rule } = await supabase
        .from("classroom_module_rules")
        .select("is_unlocked, unlock_at")
        .eq("classroom_id", classroomId)
        .eq("module_id", lesson.module_id)
        .maybeSingle();

      if (!rule?.is_unlocked && !isTimePassed(rule?.unlock_at)) {
        return (
          <Card className="max-w-lg mx-auto mt-8 bg-card">
            <CardContent className="py-12 text-center space-y-3">
              <Lock className="h-8 w-8 mx-auto text-muted-foreground" />
              <p className="font-semibold text-foreground">
                Bài tập thuộc Module đang khóa
              </p>
              <Link
                href={`/learn/classrooms/${classroomId}`}
                className={cn(buttonVariants({ variant: "outline" }))}
              >
                Quay lại lộ trình lớp
              </Link>
            </CardContent>
          </Card>
        );
      }
    }
  }

  const course =
    assignment.courses && !Array.isArray(assignment.courses)
      ? assignment.courses
      : null;
  const parsedCourseSettings = CourseSettingsSchema.safeParse(
    course?.settings_json ?? {}
  );
  const enableFurigana = parsedCourseSettings.success
    ? parsedCourseSettings.data.enable_furigana
    : course?.subject_type === "japanese";

  const parsedCfg = AssignmentConfigSchema.safeParse(assignment.config_json ?? {});
  const cfg = parsedCfg.success
    ? parsedCfg.data
    : {
        shuffle_questions: false,
        shuffle_options: false,
        time_limit_minutes: 0,
        max_attempts: 0,
        max_practice_checks: 3,
        allowed_submission_types: [
          "text",
          "video_url",
          "audio_record",
          "image_upload",
        ] as Array<"text" | "video_url" | "audio_record" | "image_upload">,
      };

  const [deadlineRes, submissionsRes] = await Promise.all([
    supabase
      .from("classroom_assignment_deadlines")
      .select("due_at, show_answers_after_due")
      .eq("classroom_id", classroomId)
      .eq("assignment_id", assignmentId)
      .maybeSingle(),
    supabase
      .from("submissions")
      .select(
        "id, attempt_number, status, score, max_score, started_at, answers_json, graded_details_json, manual_payload_json, teacher_feedback_text, teacher_feedback_audio_url, submitted_at"
      )
      .eq("classroom_id", classroomId)
      .eq("assignment_id", assignmentId)
      .eq("student_id", user.id)
      .order("attempt_number", { ascending: false }),
  ]);

  const backHref = `/learn/classrooms/${classroomId}/lessons/${lessonId}`;
  const submissions = submissionsRes.data ?? [];
  const deadline = deadlineRes.data;

  // MANUAL TASK (Speaking / Writing / Photo Upload)
  if (assignment.type === "manual_task") {
    const latest = submissions[0] ?? null;
    const manualPayload =
      latest?.manual_payload_json &&
      typeof latest.manual_payload_json === "object" &&
      !Array.isArray(latest.manual_payload_json)
        ? (latest.manual_payload_json as {
            text?: string;
            video_url?: string;
            video_embed_url?: string;
            audio_path?: string;
            audio_duration_sec?: number;
            image_paths?: string[];
          })
        : {};

    const [feedbackAudioUrl, signedAudioUrl, signedImageUrls] =
      await Promise.all([
        latest?.teacher_feedback_audio_url
          ? resolveMediaUrl(
              "teacher-feedback-audio",
              latest.teacher_feedback_audio_url
            )
          : Promise.resolve(null),
        manualPayload.audio_path
          ? resolveMediaUrl("submission-media", manualPayload.audio_path)
          : Promise.resolve(null),
        manualPayload.image_paths && manualPayload.image_paths.length > 0
          ? Promise.all(
              manualPayload.image_paths.map((p) =>
                resolveMediaUrl("submission-media", p)
              )
            ).then((arr) => arr.filter((u): u is string => Boolean(u)))
          : Promise.resolve([] as string[]),
      ]);

    return (
      <ManualTaskSubmission
        classroomId={classroomId}
        lessonId={lessonId}
        studentId={user.id}
        enableFurigana={enableFurigana}
        backHref={backHref}
        assignment={{
          id: assignment.id,
          title: assignment.title,
          instructions: assignment.instructions,
          max_score: Number(assignment.max_score),
          allowed_submission_types: cfg.allowed_submission_types,
          rubric_text: cfg.rubric_text,
          // Anti-leak: only serialize sample_answer after grading
          sample_answer:
            latest?.status === "graded" ? cfg.sample_answer : undefined,
        }}
        dueAt={deadline?.due_at ?? null}
        latestSubmission={
          latest
            ? {
                id: latest.id,
                attempt_number: latest.attempt_number,
                status: latest.status,
                score: latest.score !== null ? Number(latest.score) : null,
                teacher_feedback_text: latest.teacher_feedback_text,
                teacher_feedback_audio_url: feedbackAudioUrl,
                manual_payload: manualPayload,
                signed_audio_url: signedAudioUrl,
                signed_image_urls: signedImageUrls,
              }
            : null
        }
      />
    );
  }

  // QUIZ (Anti-Leak via SECURITY DEFINER RPCs)
  const [questionsRes, groupsRes] = await Promise.all([
    supabase.rpc("get_student_quiz_questions", {
      p_classroom_id: classroomId,
      p_assignment_id: assignmentId,
    }),
    supabase.rpc("get_student_question_groups", {
      p_classroom_id: classroomId,
      p_assignment_id: assignmentId,
    }),
  ]);

  const rawQuestions = questionsRes.data ?? [];
  const rawGroups = groupsRes.data ?? [];

  const resolvedGroups = await Promise.all(
    rawGroups.map(async (g) => ({
      id: g.id,
      title: g.title,
      passage_text: g.passage_text,
      audio_url: g.audio_url,
      resolved_audio_url: g.audio_url
        ? await resolveMediaUrl("course-assets", g.audio_url)
        : null,
      image_url: g.image_url,
      resolved_image_url: g.image_url
        ? await resolveMediaUrl("course-assets", g.image_url)
        : null,
      sort_order: g.sort_order,
    }))
  );

  const draftSub = submissions.find((s) => s.status === "in_progress");
  const initialDraftAnswers =
    draftSub?.answers_json &&
    typeof draftSub.answers_json === "object" &&
    !Array.isArray(draftSub.answers_json)
      ? (draftSub.answers_json as Record<string, StudentAnswerValue>)
      : {};

  const gradedSubs = submissions.filter((s) => s.status === "graded");
  const latestGraded = gradedSubs[0] ?? null;

  const answersUnlocked =
    !deadline?.show_answers_after_due ||
    !deadline?.due_at ||
    isTimePassed(deadline.due_at);

  let reviewAnswers: Array<{
    question_id: string;
    correct_answer_json: unknown;
    explanation: string | null;
  }> = [];
  const bookmarkedNotes: Record<string, string> = {};

  if (latestGraded && answersUnlocked) {
    const [revRes, bmRes] = await Promise.all([
      supabase.rpc("get_quiz_review_answers", {
        p_classroom_id: classroomId,
        p_submission_id: latestGraded.id,
      }),
      supabase
        .from("student_bookmarks")
        .select("question_id, note_for_teacher")
        .eq("classroom_id", classroomId)
        .eq("student_id", user.id),
    ]);
    reviewAnswers = revRes.data ?? [];
    (bmRes.data ?? []).forEach((b) => {
      bookmarkedNotes[b.question_id] = b.note_for_teacher ?? "";
    });
  }

  const resolvedRawQuestions = await Promise.all(
    rawQuestions.map(async (q) => ({
      id: q.id,
      group_id: q.group_id,
      type: q.type,
      prompt: q.prompt,
      options_json:
        cfg.shuffle_options &&
        (q.type === "single_choice" || q.type === "multi_choice") &&
        Array.isArray(q.options_json)
          ? seededShuffle(
              q.options_json,
              `${user.id}:${assignment.id}:${q.id}:${gradedSubs.length}`
            )
          : q.options_json,
      points: Number(q.points),
      knowledge_tags: q.knowledge_tags ?? [],
      sort_order: q.sort_order,
      resolved_image_url: q.image_url
        ? await resolveMediaUrl("course-assets", q.image_url)
        : null,
      resolved_audio_url: q.audio_url
        ? await resolveMediaUrl("course-assets", q.audio_url)
        : null,
    }))
  );

  // Shuffle standalone questions (keep grouped questions adjacent)
  const finalQuestions = cfg.shuffle_questions
    ? seededShuffle(
        resolvedRawQuestions,
        `${user.id}:${assignment.id}:${gradedSubs.length}`
      )
    : resolvedRawQuestions;

  return (
    <QuizAttemptShell
      classroomId={classroomId}
      lessonId={lessonId}
      studentId={user.id}
      enableFurigana={enableFurigana}
      backHref={backHref}
      assignment={{
        id: assignment.id,
        title: assignment.title,
        instructions: assignment.instructions,
        quiz_mode: assignment.quiz_mode,
        time_limit_minutes: cfg.time_limit_minutes,
        max_attempts: cfg.max_attempts,
        max_practice_checks: cfg.max_practice_checks,
        max_score: Number(assignment.max_score),
      }}
      groups={resolvedGroups}
      reviewGroups={rawGroups.map((g) => ({
        id: g.id,
        title: g.title,
        audio_transcript: g.audio_transcript,
      }))}
      questions={finalQuestions}
      initialDraftAnswers={initialDraftAnswers}
      draftStartedAt={draftSub?.started_at ?? null}
      latestGradedSubmission={
        latestGraded
          ? {
              id: latestGraded.id,
              score: Number(latestGraded.score ?? 0),
              max_score: Number(latestGraded.max_score ?? assignment.max_score),
              submitted_at: latestGraded.submitted_at,
              graded_details: Array.isArray(latestGraded.graded_details_json)
                ? (latestGraded.graded_details_json as Array<{
                    question_id: string;
                    is_correct: boolean;
                    points_earned: number;
                    max_points: number;
                    student_answer: unknown;
                  }>)
                : [],
            }
          : null
      }
      gradedAttemptsCount={gradedSubs.length}
      answersUnlocked={answersUnlocked}
      unlockAt={deadline?.due_at ?? null}
      reviewAnswers={reviewAnswers}
      bookmarkedNotes={bookmarkedNotes}
    />
  );
}

export default function StudentAssignmentPage({
  params,
}: {
  params: Promise<{
    classroomId: string;
    lessonId: string;
    assignmentId: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="max-w-3xl mx-auto space-y-4">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
      }
    >
      <AssignmentLoader params={params} />
    </Suspense>
  );
}
