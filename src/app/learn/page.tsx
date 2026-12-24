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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl sm:text-3xl font-black tracking-tight text-foreground">
          Lớp học của tôi
        </h1>
        <div className="clay-panel inline-flex items-center gap-1.5 rounded-2xl bg-amber-50 dark:bg-amber-950/70 px-3.5 py-2 text-sm font-bold tabular-nums text-amber-800 dark:text-amber-200">
          <Flame className="h-4 w-4 text-amber-500" />
          {data.currentStreak} ngày
        </div>
      </div>

      {/* Active Classrooms */}
      {data.activeClassrooms.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {data.activeClassrooms.map((cls) => (
            <Card
              key={cls.enrollmentId}
              className="clay-card-interactive border-0 flex flex-col"
            >
              <CardHeader className="space-y-2 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <PixelFlag subject={cls.subjectType} size="sm" />
                    <span>
                      {SUBJECT_PRESETS[cls.subjectType]?.label ?? cls.subjectType}
                      {cls.levelTag ? ` · ${cls.levelTag}` : ""}
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {cls.redoCount > 0 && (
                      <Badge className="bg-amber-500 text-white hover:bg-amber-500 text-[11px]">
                        <RotateCcw className="mr-1 h-3 w-3" />
                        {cls.redoCount} làm lại
                      </Badge>
                    )}
                    {cls.dueSoon > 0 && (
                      <Badge className="bg-rose-500 text-white hover:bg-rose-500 text-[11px]">
                        <AlertCircle className="mr-1 h-3 w-3" />
                        {cls.dueSoon} sắp hạn
                      </Badge>
                    )}
                  </div>
                </div>
                <CardTitle className="font-heading text-lg font-extrabold text-foreground">
                  {cls.name}
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground truncate">
                  {cls.courseTitle} · {cls.workspaceName}
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-0 pb-4 flex-1 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Tiến độ</span>
                  <span className="font-mono font-bold text-primary tabular-nums">
                    {cls.pct}%
                  </span>
                </div>
                <div className="clay-inset h-2.5 w-full rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${cls.pct}%` }}
                  />
                </div>
              </CardContent>

              <CardFooter className="border-t border-border/60 pt-3">
                <Link
                  href={`/learn/classrooms/${cls.classroomId}`}
                  className={cn(
                    buttonVariants(),
                    "w-full min-h-11 bg-primary text-primary-foreground"
                  )}
                >
                  Vào lớp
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
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Đang chờ duyệt
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.pendingClassrooms.map((cls) => (
              <Card
                key={cls.enrollmentId}
                className="clay-card border-0 bg-amber-50/80 dark:bg-amber-950/40"
              >
                <CardContent className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-foreground">{cls.name}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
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
      <Card className="clay-card border-0">
        <CardContent className="flex flex-col items-center justify-center py-7 px-4 text-center space-y-3.5">
          <span className="clay-inset flex h-12 w-12 items-center justify-center rounded-2xl text-primary">
            <GraduationCap className="h-6 w-6" />
          </span>
          <p className="font-heading text-base font-extrabold text-foreground">
            {data.activeClassrooms.length === 0
              ? "Nhập mã mời để vào lớp"
              : "Tham gia thêm lớp mới"}
          </p>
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
