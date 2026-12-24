import { Suspense } from "react";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Flame,
  GraduationCap,
  RotateCcw,
} from "lucide-react";
import { createCacheClient, getClaimsUser } from "@/lib/supabase/server";
import { SUBJECT_PRESETS } from "@/lib/constants/subjects";
import type { SubjectType } from "@/lib/schemas/contracts";
import { JoinClassInput } from "@/components/learn/join-class-input";
import { PixelFlag } from "@/components/shared/pixel-flag";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function isWithin48Hours(iso: string | null): boolean {
  if (!iso) return false;
  const diff = new Date(iso).getTime() - Date.now();
  return diff > 0 && diff <= 48 * 60 * 60 * 1000;
}

function isPassed(iso: string | null | undefined): boolean {
  if (!iso) return false;
  return new Date(iso).getTime() <= Date.now();
}

interface LearnActiveClassroom {
  enrollmentId: string;
  classroomId: string;
  name: string;
  courseTitle: string;
  subjectType: SubjectType;
  levelTag: string | null;
  workspaceName: string;
  pct: number;
  redoCount: number;
  dueSoon: number;
}

interface LearnPendingClassroom {
  enrollmentId: string;
  name: string;
  joinedAt: string;
}

type LearnHomeData =
  | { status: "unauthenticated" }
  | {
      status: "ok";
      currentStreak: number;
      activeClassrooms: LearnActiveClassroom[];
      pendingClassrooms: LearnPendingClassroom[];
    };

async function getLearnHomeData(): Promise<LearnHomeData> {
  "use cache: private";
  cacheLife({ stale: 60 });

  const supabase = await createCacheClient();
  const user = await getClaimsUser(supabase);
  if (!user) return { status: "unauthenticated" };

  const [{ data: enrollments }, { data: profileData }] = await Promise.all([
    supabase
      .from("enrollments")
      .select(
        "id, classroom_id, status, joined_at, classrooms ( id, name, course_id, courses ( title, level_tag, subject_type ), workspaces ( name ) )"
      )
      .eq("student_id", user.id)
      .in("status", ["active", "pending"])
      .order("joined_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("current_streak, longest_streak")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const currentStreak = profileData?.current_streak ?? 0;
  const allEnrollments = enrollments ?? [];
  const activeRows = allEnrollments.filter((e) => e.status === "active");
  const pendingRows = allEnrollments.filter((e) => e.status === "pending");

  const activeClassroomIds = activeRows.map((e) => e.classroom_id);
  const progressByClass: Record<string, number> = {};
  const redoByClass: Record<string, number> = {};
  const dueSoonByClass: Record<string, number> = {};

  if (activeClassroomIds.length > 0) {
    const [rulesRes, progressRes, submissionsRes, deadlinesRes] =
      await Promise.all([
        supabase
          .from("classroom_module_rules")
          .select("classroom_id, module_id, is_unlocked, unlock_at")
          .in("classroom_id", activeClassroomIds),
        supabase
          .from("lesson_progress")
          .select("classroom_id, lesson_id, is_completed")
          .eq("student_id", user.id)
          .in("classroom_id", activeClassroomIds)
          .eq("is_completed", true),
        supabase
          .from("submissions")
          .select("classroom_id, assignment_id, status")
          .eq("student_id", user.id)
          .in("classroom_id", activeClassroomIds),
        supabase
          .from("classroom_assignment_deadlines")
          .select("classroom_id, assignment_id, due_at")
          .in("classroom_id", activeClassroomIds),
      ]);

    const courseIds = [
      ...new Set(
        activeRows
          .map((e) =>
            e.classrooms && !Array.isArray(e.classrooms)
              ? e.classrooms.course_id
              : null
          )
          .filter((id): id is string => Boolean(id))
      ),
    ];

    const { data: modulesData } = courseIds.length
      ? await supabase
          .from("modules")
          .select("id, course_id, lessons ( id )")
          .in("course_id", courseIds)
      : { data: [] };

    for (const row of activeRows) {
      const cls =
        row.classrooms && !Array.isArray(row.classrooms)
          ? row.classrooms
          : null;
      if (!cls) continue;

      const unlockedMods = new Set(
        (rulesRes.data ?? [])
          .filter(
            (r) =>
              r.classroom_id === row.classroom_id &&
              (r.is_unlocked || isPassed(r.unlock_at))
          )
          .map((r) => r.module_id)
      );

      const totalLessons = (modulesData ?? [])
        .filter((m) => m.course_id === cls.course_id && unlockedMods.has(m.id))
        .reduce(
          (sum, m) => sum + (Array.isArray(m.lessons) ? m.lessons.length : 0),
          0
        );

      const doneLessons = (progressRes.data ?? []).filter(
        (p) => p.classroom_id === row.classroom_id
      ).length;

      progressByClass[row.classroom_id] =
        totalLessons > 0
          ? Math.min(100, Math.round((doneLessons / totalLessons) * 100))
          : 0;

      const classSubs = (submissionsRes.data ?? []).filter(
        (s) => s.classroom_id === row.classroom_id
      );
      const latestStatusByAsg = new Map<string, string>();
      for (const s of classSubs) {
        if (!latestStatusByAsg.has(s.assignment_id)) {
          latestStatusByAsg.set(s.assignment_id, s.status);
        }
      }
      let redoCountForClass = 0;
      for (const st of latestStatusByAsg.values()) {
        if (st === "redo_requested") redoCountForClass += 1;
      }
      redoByClass[row.classroom_id] = redoCountForClass;

      const submittedAsgIds = new Set(
        classSubs
          .filter((s) => s.status === "submitted" || s.status === "graded")
          .map((s) => s.assignment_id)
      );
      const dueSoon = (deadlinesRes.data ?? []).filter(
        (d) =>
          d.classroom_id === row.classroom_id &&
          !submittedAsgIds.has(d.assignment_id) &&
          isWithin48Hours(d.due_at)
      ).length;
      dueSoonByClass[row.classroom_id] = dueSoon;
    }
  }

  const activeClassrooms: LearnActiveClassroom[] = activeRows
    .map((row) => {
      const cls =
        row.classrooms && !Array.isArray(row.classrooms)
          ? row.classrooms
          : null;
      if (!cls) return null;
      const course =
        cls.courses && !Array.isArray(cls.courses) ? cls.courses : null;
      const ws =
        cls.workspaces && !Array.isArray(cls.workspaces)
          ? cls.workspaces
          : null;
      return {
        enrollmentId: row.id,
        classroomId: row.classroom_id,
        name: cls.name,
        courseTitle: course?.title ?? "Khóa học",
        subjectType: course?.subject_type ?? "japanese",
        levelTag: course?.level_tag ?? null,
        workspaceName: ws?.name ?? "Giáo viên",
        pct: progressByClass[row.classroom_id] ?? 0,
        redoCount: redoByClass[row.classroom_id] ?? 0,
        dueSoon: dueSoonByClass[row.classroom_id] ?? 0,
      };
    })
    .filter((item): item is LearnActiveClassroom => item !== null);

  const pendingClassrooms: LearnPendingClassroom[] = pendingRows
    .map((row) => {
      const cls =
        row.classrooms && !Array.isArray(row.classrooms)
          ? row.classrooms
          : null;
      if (!cls) return null;
      return {
        enrollmentId: row.id,
        name: cls.name,
        joinedAt: row.joined_at,
      };
    })
    .filter((item): item is LearnPendingClassroom => item !== null);

  return {
    status: "ok",
    currentStreak,
    activeClassrooms,
    pendingClassrooms,
  };
}

async function LearnHomeLoader() {
  const data = await getLearnHomeData();
  if (data.status === "unauthenticated") {
    redirect("/login?redirect=%2Flearn");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Lớp học của tôi
          </h1>
          <p className="text-sm text-muted-foreground">
            Theo dõi lộ trình học tập, bài tập cần nộp và tiến độ từng tuần.
          </p>
        </div>
        <Badge className="w-fit bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 px-3 py-1.5 text-sm font-semibold tabular-nums">
          <Flame className="mr-1.5 h-4 w-4 text-amber-500" />
          Chuỗi học: {data.currentStreak} ngày liên tiếp
        </Badge>
      </div>

      {/* Active Classrooms */}
      {data.activeClassrooms.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {data.activeClassrooms.map((cls) => (
            <Card
              key={cls.enrollmentId}
              className="bg-card/95 backdrop-blur-xs border-border shadow-xs hover:border-primary/50 hover:shadow-sm transition-all flex flex-col"
            >
              <CardHeader className="space-y-1.5 pb-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/70 px-2 py-0.5 text-[11px] font-medium text-foreground">
                    <PixelFlag subject={cls.subjectType} size="sm" />
                    {SUBJECT_PRESETS[cls.subjectType]?.label ?? cls.subjectType}
                  </span>
                  {cls.levelTag && (
                    <Badge
                      variant="outline"
                      className="border-primary/30 bg-accent text-accent-foreground"
                    >
                      {cls.levelTag}
                    </Badge>
                  )}
                  {cls.redoCount > 0 && (
                    <Badge className="bg-amber-500 text-white hover:bg-amber-500">
                      <RotateCcw className="mr-1 h-3 w-3" />
                      {cls.redoCount} cần làm lại
                    </Badge>
                  )}
                  {cls.dueSoon > 0 && (
                    <Badge className="bg-rose-500 text-white hover:bg-rose-500">
                      <AlertCircle className="mr-1 h-3 w-3" />
                      {cls.dueSoon} sắp hết hạn
                    </Badge>
                  )}
                </div>
                <CardTitle className="text-lg font-semibold text-foreground">
                  {cls.name}
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  {cls.courseTitle} • {cls.workspaceName}
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-0 pb-4 flex-1 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Tiến độ bài đã mở</span>
                  <span className="font-bold text-primary tabular-nums">
                    {cls.pct}%
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${cls.pct}%` }}
                  />
                </div>
              </CardContent>

              <CardFooter className="border-t border-border pt-3">
                <Link
                  href={`/learn/classrooms/${cls.classroomId}`}
                  className={cn(
                    buttonVariants(),
                    "w-full min-h-11 bg-primary text-primary-foreground hover:opacity-95"
                  )}
                >
                  Vào lộ trình học
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Pending Classrooms */}
      {data.pendingClassrooms.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Lớp đang chờ giáo viên duyệt
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.pendingClassrooms.map((cls) => (
              <Card
                key={cls.enrollmentId}
                className="bg-amber-50/70 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 shadow-xs"
              >
                <CardContent className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-foreground">{cls.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Gửi yêu cầu lúc{" "}
                      {new Date(cls.joinedAt).toLocaleDateString("vi-VN")}
                    </p>
                  </div>
                  <Badge className="bg-amber-500 text-white hover:bg-amber-500 shrink-0">
                    <Clock className="mr-1 h-3 w-3" />
                    Chờ duyệt
                  </Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Join another class card */}
      <Card className="border-dashed border-border bg-card/90 backdrop-blur-xs">
        <CardContent className="flex flex-col items-center justify-center py-8 px-4 text-center space-y-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-primary">
            <GraduationCap className="h-6 w-6" />
          </span>
          <div className="space-y-1 max-w-md">
            <p className="text-base font-semibold text-foreground">
              {data.activeClassrooms.length === 0
                ? "Bạn chưa tham gia lớp học nào"
                : "Tham gia thêm lớp học mới"}
            </p>
            <p className="text-sm text-muted-foreground">
              Nhập mã mời do giáo viên gửi qua Zalo để gửi yêu cầu vào lớp.
            </p>
          </div>
          <JoinClassInput />
        </CardContent>
      </Card>
    </div>
  );
}

export default function LearnHomePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-52" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Skeleton className="h-48 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <LearnHomeLoader />
    </Suspense>
  );
}
