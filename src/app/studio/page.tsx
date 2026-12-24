import { Suspense } from "react";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BookMarked,
  CheckSquare,
  HelpCircle,
  Plus,
  UserCheck,
  Users,
} from "lucide-react";
import { createCacheClient, getClaimsUser } from "@/lib/supabase/server";
import { resolveUserAccess } from "@/lib/auth/rbac";
import {
  getActiveWorkspaceCookie,
  resolveStudioWorkspaceContext,
} from "@/lib/auth/active-workspace";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface DashboardActiveClassroom {
  id: string;
  name: string;
  courseTitle: string;
  activeCount: number;
  pendingCount: number;
  doneStudents: number;
  rate: number;
}

type StudioDashboardData =
  | { status: "unauthenticated" }
  | { status: "no_workspace" }
  | {
      status: "ok";
      workspaceName: string;
      coursesCount: number;
      pendingEnrollmentsCount: number;
      pendingGradingCount: number;
      unresolvedBookmarksCount: number;
      bookmarkHref: string;
      activeClassrooms: DashboardActiveClassroom[];
    };

async function getStudioDashboardData(
  preferredWorkspaceId: string | null
): Promise<StudioDashboardData> {
  "use cache: private";
  cacheLife({ stale: 60 });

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

  const workspaceId = wsContext.activeWorkspace.id;
  const workspaceName = wsContext.activeWorkspace.name || "Teacher Studio";

  const [coursesRes, classroomsRes] = await Promise.all([
    supabase
      .from("courses")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("is_archived", false),
    supabase
      .from("classrooms")
      .select(
        "id, name, is_active, course_id, courses ( title ), enrollments ( student_id, status )"
      )
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false }),
  ]);

  const coursesCount = coursesRes.count ?? 0;
  const classrooms = classroomsRes.data ?? [];
  const activeRaw = classrooms.filter((c) => c.is_active);
  const classroomIds = classrooms.map((c) => c.id);

  let pendingEnrollmentsCount = 0;
  for (const c of classrooms) {
    const enr = Array.isArray(c.enrollments) ? c.enrollments : [];
    pendingEnrollmentsCount += enr.filter((e) => e.status === "pending").length;
  }

  let pendingGradingCount = 0;
  let unresolvedBookmarksCount = 0;
  let firstBookmarkClassroomId: string | null = null;
  const submittedCountByClass: Record<string, number> = {};

  if (classroomIds.length > 0) {
    const [gradingRes, bookmarksRes, recentSubsRes] = await Promise.all([
      supabase
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .in("classroom_id", classroomIds)
        .eq("status", "submitted"),
      supabase
        .from("student_bookmarks")
        .select("id, classroom_id")
        .in("classroom_id", classroomIds)
        .eq("is_resolved", false),
      supabase
        .from("submissions")
        .select("classroom_id, student_id, status")
        .in("classroom_id", classroomIds)
        .in("status", ["submitted", "graded"]),
    ]);

    pendingGradingCount = gradingRes.count ?? 0;
    const bookmarks = bookmarksRes.data ?? [];
    unresolvedBookmarksCount = bookmarks.length;
    firstBookmarkClassroomId = bookmarks[0]?.classroom_id ?? null;

    const activeStudentByClass = new Map<string, Set<string>>();
    for (const c of classrooms) {
      const enr = Array.isArray(c.enrollments) ? c.enrollments : [];
      activeStudentByClass.set(
        c.id,
        new Set(enr.filter((e) => e.status === "active").map((e) => e.student_id))
      );
    }

    const studentSetByClass = new Map<string, Set<string>>();
    for (const s of recentSubsRes.data ?? []) {
      const activeSet = activeStudentByClass.get(s.classroom_id);
      if (!activeSet || !activeSet.has(s.student_id)) continue;
      const set = studentSetByClass.get(s.classroom_id) ?? new Set<string>();
      set.add(s.student_id);
      studentSetByClass.set(s.classroom_id, set);
    }
    studentSetByClass.forEach((set, clsId) => {
      submittedCountByClass[clsId] = set.size;
    });
  }

  const bookmarkHref = firstBookmarkClassroomId
    ? `/studio/classrooms/${firstBookmarkClassroomId}/analytics`
    : activeRaw[0]
      ? `/studio/classrooms/${activeRaw[0].id}/analytics`
      : "/studio/classrooms";

  const activeClassrooms: DashboardActiveClassroom[] = activeRaw.map((cls) => {
    const enrollments = Array.isArray(cls.enrollments) ? cls.enrollments : [];
    const activeCount = enrollments.filter((e) => e.status === "active").length;
    const pendingCount = enrollments.filter(
      (e) => e.status === "pending"
    ).length;
    const doneStudents = submittedCountByClass[cls.id] ?? 0;
    const rate =
      activeCount > 0
        ? Math.min(100, Math.round((doneStudents / activeCount) * 100))
        : 0;
    const courseTitle =
      cls.courses && !Array.isArray(cls.courses) ? cls.courses.title : "";

    return {
      id: cls.id,
      name: cls.name,
      courseTitle,
      activeCount,
      pendingCount,
      doneStudents,
      rate,
    };
  });

  return {
    status: "ok",
    workspaceName,
    coursesCount,
    pendingEnrollmentsCount,
    pendingGradingCount,
    unresolvedBookmarksCount,
    bookmarkHref,
    activeClassrooms,
  };
}

async function StudioDashboardLoader() {
  const preferredWorkspaceId = await getActiveWorkspaceCookie();
  const data = await getStudioDashboardData(preferredWorkspaceId);
  if (data.status === "unauthenticated") {
    redirect("/login?redirect=%2Fstudio");
  }
  if (data.status === "no_workspace") {
    return null;
  }

  const kpiCards = [
    {
      label: "Bài chờ chấm",
      value: data.pendingGradingCount,
      href: "/studio/grading",
      icon: CheckSquare,
      tone: "text-sky-600 bg-sky-500/10",
    },
    {
      label: "Học sinh chờ duyệt",
      value: data.pendingEnrollmentsCount,
      href: "/studio/classrooms",
      icon: UserCheck,
      tone: "text-amber-600 bg-amber-500/10",
    },
    {
      label: 'Câu "Hỏi Sensei"',
      value: data.unresolvedBookmarksCount,
      href: data.bookmarkHref,
      icon: HelpCircle,
      tone: "text-rose-600 bg-rose-500/10",
    },
    {
      label: "Lớp đang hoạt động",
      value: data.activeClassrooms.length,
      href: "/studio/classrooms",
      icon: Users,
      tone: "text-indigo-600 bg-indigo-500/10",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="font-heading text-2xl sm:text-3xl font-black tracking-tight text-foreground">
          {data.workspaceName}
        </h1>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/studio/courses"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "min-h-11 bg-card"
            )}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Giáo trình ({data.coursesCount})
          </Link>
          <Link
            href="/studio/classrooms"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "min-h-11 bg-card"
            )}
          >
            <Users className="mr-1.5 h-4 w-4" />
            Lớp học
          </Link>
          <Link
            href="/studio/grading"
            className={cn(buttonVariants(), "min-h-11")}
          >
            Chấm bài
            <ArrowRight className="ml-1.5 h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* 4 Clickable KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} href={card.href} className="group block">
              <Card className="clay-card-interactive border-0 h-full">
                <CardContent className="p-4 sm:p-5 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs sm:text-sm font-semibold text-muted-foreground">
                      {card.label}
                    </p>
                    <p className="font-heading text-2xl sm:text-3xl font-black tracking-tight text-foreground tabular-nums">
                      {card.value}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                      card.tone
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Active Classrooms Summary */}
      <Card className="clay-card border-0">
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
          <CardTitle className="font-heading text-lg font-extrabold">
            Lớp đang dạy
          </CardTitle>
          <Link
            href="/studio/classrooms"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "text-primary"
            )}
          >
            Tất cả →
          </Link>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.activeClassrooms.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border py-8 text-center space-y-2.5">
              <BookMarked className="h-7 w-7 mx-auto text-primary" />
              <p className="text-sm font-semibold text-foreground">
                Chưa có lớp học nào
              </p>
              <Link
                href="/studio/classrooms"
                className={cn(buttonVariants({ size: "sm" }))}
              >
                Mở lớp đầu tiên
              </Link>
            </div>
          ) : (
            data.activeClassrooms.map((cls) => (
              <Link
                key={cls.id}
                href={`/studio/classrooms/${cls.id}`}
                className="clay-inset flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl p-4 hover:border-primary/40 border border-transparent transition-all"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-foreground truncate">
                      {cls.name}
                    </span>
                    {cls.pendingCount > 0 && (
                      <Badge className="bg-amber-500 text-white hover:bg-amber-500 text-[11px]">
                        {cls.pendingCount} chờ duyệt
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground truncate">
                    {cls.courseTitle} · {cls.activeCount} học viên
                  </p>
                </div>

                <div className="sm:w-52 shrink-0 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Đã nộp</span>
                    <span className="font-mono font-bold text-primary tabular-nums">
                      {cls.doneStudents}/{cls.activeCount} ({cls.rate}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-background/80 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${cls.rate}%` }}
                    />
                  </div>
                </div>
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function StudioDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-10 w-64" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
          <Skeleton className="h-60 rounded-xl" />
        </div>
      }
    >
      <StudioDashboardLoader />
    </Suspense>
  );
}
