import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolveMediaUrl } from "@/lib/storage/server";
import { CourseSettingsSchema } from "@/lib/schemas/contracts";
import {
  ClassroomAnalyticsClient,
  type AnalyticsQuestionSlide,
  type AnalyticsQuizFilter,
  type BookmarkQueueItem,
} from "@/components/studio/classroom-analytics-client";
import { Skeleton } from "@/components/ui/skeleton";

function formatVietnamDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Ho_Chi_Minh",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

async function ClassroomAnalyticsLoader({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  const { classroomId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: classroom } = await supabase
    .from("classrooms")
    .select("id, name, course_id, courses ( subject_type, settings_json )")
    .eq("id", classroomId)
    .maybeSingle();

  if (!classroom) notFound();

  const courseRecord =
    classroom.courses && !Array.isArray(classroom.courses)
      ? classroom.courses
      : null;
  const parsedCourseSettings = CourseSettingsSchema.safeParse(
    courseRecord?.settings_json ?? {}
  );
  const enableFurigana = parsedCourseSettings.success
    ? parsedCourseSettings.data.enable_furigana
    : courseRecord?.subject_type === "japanese";

  const [enrollmentsRes, modulesRes, mistakesRes, bookmarksRes] =
    await Promise.all([
      supabase
        .from("enrollments")
        .select("student_id")
        .eq("classroom_id", classroomId)
        .eq("status", "active"),
      supabase
        .from("modules")
        .select(
          "id, sort_order, lessons ( id, sort_order, assignments ( id, title, type, sort_order ) )"
        )
        .eq("course_id", classroom.course_id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("student_mistakes")
        .select("student_id, question_id, wrong_count")
        .eq("classroom_id", classroomId),
      supabase
        .from("student_bookmarks")
        .select(
          "id, student_id, question_id, note_for_teacher, is_resolved, created_at"
        )
        .eq("classroom_id", classroomId)
        .order("is_resolved", { ascending: true })
        .order("created_at", { ascending: false }),
    ]);

  const activeStudentIds = new Set(
    (enrollmentsRes.data ?? []).map((e) => e.student_id)
  );
  const activeStudentCount = activeStudentIds.size;

  const quizFilters: AnalyticsQuizFilter[] = [];
  const assignmentTitleMap = new Map<string, string>();
  for (const mod of modulesRes.data ?? []) {
    const lessons = (Array.isArray(mod.lessons) ? mod.lessons : [])
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order);
    for (const les of lessons) {
      const asgs = (Array.isArray(les.assignments) ? les.assignments : [])
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order);
      for (const a of asgs) {
        assignmentTitleMap.set(a.id, a.title);
        if (a.type === "quiz") {
          quizFilters.push({ id: a.id, title: a.title });
        }
      }
    }
  }

  // Only aggregate active students so wrongRatePercent never exceeds 100%
  const mistakeAgg = new Map<
    string,
    { studentIds: Set<string>; totalWrongCount: number }
  >();
  for (const m of mistakesRes.data ?? []) {
    if (!activeStudentIds.has(m.student_id)) continue;
    const existing = mistakeAgg.get(m.question_id);
    if (existing) {
      existing.studentIds.add(m.student_id);
      existing.totalWrongCount += m.wrong_count;
    } else {
      mistakeAgg.set(m.question_id, {
        studentIds: new Set([m.student_id]),
        totalWrongCount: m.wrong_count,
      });
    }
  }

  const questionIdSet = new Set<string>();
  for (const qId of mistakeAgg.keys()) questionIdSet.add(qId);
  const bookmarkRows = bookmarksRes.data ?? [];
  const studentIdSet = new Set<string>();
  for (const bm of bookmarkRows) {
    questionIdSet.add(bm.question_id);
    studentIdSet.add(bm.student_id);
  }

  const questionIds = Array.from(questionIdSet);
  const studentIds = Array.from(studentIdSet);

  const [questionsRes, profilesRes] = await Promise.all([
    questionIds.length > 0
      ? supabase
          .from("questions")
          .select(
            "id, assignment_id, group_id, type, prompt, options_json, correct_answer_json, explanation"
          )
          .in("id", questionIds)
      : Promise.resolve({ data: [] }),
    studentIds.length > 0
      ? supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", studentIds)
      : Promise.resolve({ data: [] }),
  ]);

  const groupIds = Array.from(
    new Set(
      (questionsRes.data ?? [])
        .map((q) => q.group_id)
        .filter((id): id is string => Boolean(id))
    )
  );
  const { data: groupsData } = groupIds.length
    ? await supabase
        .from("question_groups")
        .select("id, title, passage_text, audio_url, image_url")
        .in("id", groupIds)
    : { data: [] };

  const groupMap = new Map<
    string,
    {
      title: string | null;
      passage: string | null;
      audioUrl: string | null;
      imageUrl: string | null;
    }
  >();
  await Promise.all(
    (groupsData ?? []).map(async (g) => {
      groupMap.set(g.id, {
        title: g.title,
        passage: g.passage_text,
        audioUrl: g.audio_url
          ? await resolveMediaUrl("course-assets", g.audio_url)
          : null,
        imageUrl: g.image_url
          ? await resolveMediaUrl("course-assets", g.image_url)
          : null,
      });
    })
  );

  const questionMap = new Map(
    (questionsRes.data ?? []).map((q) => [q.id, q])
  );
  const profileMap = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p.full_name])
  );

  const slideMap = new Map<string, AnalyticsQuestionSlide>();
  for (const q of questionsRes.data ?? []) {
    const agg = mistakeAgg.get(q.id);
    const wrongStudentCount = agg ? agg.studentIds.size : 0;
    const totalWrongCount = agg ? agg.totalWrongCount : 0;
    const wrongRatePercent =
      activeStudentCount > 0
        ? Math.min(100, Math.round((wrongStudentCount / activeStudentCount) * 100))
        : 0;
    const grp = q.group_id ? groupMap.get(q.group_id) : undefined;
    slideMap.set(q.id, {
      questionId: q.id,
      assignmentId: q.assignment_id,
      assignmentTitle: assignmentTitleMap.get(q.assignment_id) ?? "Bài tập Quiz",
      questionType: q.type,
      prompt: q.prompt,
      optionsJson: q.options_json,
      correctAnswerJson: q.correct_answer_json,
      explanation: q.explanation,
      wrongStudentCount,
      totalWrongCount,
      activeStudentCount,
      wrongRatePercent,
      groupTitle: grp?.title ?? null,
      groupPassage: grp?.passage ?? null,
      groupAudioUrl: grp?.audioUrl ?? null,
      groupImageUrl: grp?.imageUrl ?? null,
    });
  }

  const topWrongQuestions: AnalyticsQuestionSlide[] = [];
  for (const qId of mistakeAgg.keys()) {
    const slide = slideMap.get(qId);
    if (slide) topWrongQuestions.push(slide);
  }
  topWrongQuestions.sort((a, b) => {
    if (b.wrongStudentCount !== a.wrongStudentCount) {
      return b.wrongStudentCount - a.wrongStudentCount;
    }
    return b.totalWrongCount - a.totalWrongCount;
  });

  const bookmarks: BookmarkQueueItem[] = [];
  for (const bm of bookmarkRows) {
    const q = questionMap.get(bm.question_id);
    const slide = slideMap.get(bm.question_id) ?? null;
    bookmarks.push({
      id: bm.id,
      questionId: bm.question_id,
      studentName: profileMap.get(bm.student_id) ?? "Học viên",
      assignmentTitle: q
        ? (assignmentTitleMap.get(q.assignment_id) ?? "Bài tập Quiz")
        : "Bài tập Quiz",
      prompt: q?.prompt ?? "Câu hỏi không còn tồn tại.",
      noteForTeacher: bm.note_for_teacher,
      isResolved: bm.is_resolved,
      createdAtLabel: formatVietnamDateTime(bm.created_at),
      slide,
    });
  }

  return (
    <ClassroomAnalyticsClient
      classroomId={classroomId}
      enableFurigana={enableFurigana}
      activeStudentCount={activeStudentCount}
      quizFilters={quizFilters}
      topWrongQuestions={topWrongQuestions}
      bookmarks={bookmarks}
    />
  );
}

export default function ClassroomAnalyticsPage({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <ClassroomAnalyticsLoader params={params} />
    </Suspense>
  );
}
