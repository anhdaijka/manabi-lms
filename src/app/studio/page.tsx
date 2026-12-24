import { Suspense } from "react";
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
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

async function StudioDashboardLoader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?redirect=%2Fstudio");

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("workspace_id, workspaces ( id, name )")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership) redirect("/onboarding");

  const workspaceId = membership.workspace_id;
  const workspaceName =
    membership.workspaces && !Array.isArray(membership.workspaces)
      ? membership.workspaces.name
      : "Teacher Studio";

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
  const activeClassrooms = classrooms.filter((c) => c.is_active);
  const classroomIds = classrooms.map((c) => c.id);

  let pendingEnrollmentsCount = 0;
  let pendingGradingCount = 0;
  let unresolvedBookmarksCount = 0;
  let firstBookmarkClassroomId: string | null = null;
  const submittedCountByClass = new Map<string, number>();

  if (classroomIds.length > 0) {
    const [pendingRes, gradingRes, bookmarksRes, recentSubsRes] =
      await Promise.all([
        supabase
          .from("enrollments")
          .select("id", { count: "exact", head: true })
          .in("classroom_id", classroomIds)
          .eq("status", "pending"),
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

    pendingEnrollmentsCount = pendingRes.count ?? 0;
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
      submittedCountByClass.set(clsId, set.size);
    });
  }

  const bookmarkHref = firstBookmarkClassroomId
    ? `/studio/classrooms/${firstBookmarkClassroomId}/analytics`
    : activeClassrooms[0]
      ? `/studio/classrooms/${activeClassrooms[0].id}/analytics`
      : "/studio/classrooms";

  const kpiCards = [
    {
      label: "Bài chờ chấm",
      value: pendingGradingCount,
      href: "/studio/grading",
      icon: CheckSquare,
      tone: "text-sky-600 bg-sky-50",
    },
    {
      label: "Học sinh chờ duyệt",
      value: pendingEnrollmentsCount,
      href: "/studio/classrooms",
      icon: UserCheck,
      tone: "text-amber-600 bg-amber-50",
    },
    {
      label: 'Câu "Hỏi Sensei"',
      value: unresolvedBookmarksCount,
      href: bookmarkHref,
      icon: HelpCircle,
      tone: "text-rose-600 bg-rose-50",
    },
    {
      label: "Lớp đang hoạt động",
      value: activeClassrooms.length,
      href: "/studio/classrooms",
      icon: Users,
      tone: "text-indigo-600 bg-indigo-50",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Xin chào, {workspaceName}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Tổng quan việc nóng cần xử lý trước giờ lên lớp hôm nay.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/studio/courses"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "min-h-11 bg-white"
            )}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Giáo trình ({coursesCount})
          </Link>
          <Link
            href="/studio/classrooms"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "min-h-11 bg-white"
            )}
          >
            <Users className="mr-1.5 h-4 w-4" />
            Lớp học
          </Link>
          <Link
            href="/studio/grading"
            className={cn(
              buttonVariants(),
              "min-h-11 bg-indigo-600 text-white hover:bg-indigo-700"
            )}
          >
            Hàng đợi chấm bài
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
              <Card className="border-slate-200 bg-white shadow-xs transition-all group-hover:border-indigo-300 group-hover:shadow-sm h-full">
                <CardContent className="p-4 sm:p-5 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs sm:text-sm font-medium text-slate-500">
                      {card.label}
                    </p>
                    <p className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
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
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-lg">Các lớp đang giảng dạy</CardTitle>
            <CardDescription>
              Tỷ lệ học viên đã có bài nộp &amp; truy cập nhanh vào Ma trận tiến
              độ.
            </CardDescription>
          </div>
          <Link
            href="/studio/classrooms"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "text-indigo-700 hover:bg-indigo-50"
            )}
          >
            Xem tất cả →
          </Link>
        </CardHeader>
        <CardContent className="space-y-3">
          {activeClassrooms.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 py-8 text-center space-y-2">
              <BookMarked className="h-7 w-7 mx-auto text-indigo-500" />
              <p className="text-sm font-medium text-slate-700">
                Chưa có lớp học nào đang hoạt động
              </p>
              <Link
                href="/studio/classrooms"
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "bg-indigo-600 text-white hover:bg-indigo-700"
                )}
              >
                Mở lớp học đầu tiên
              </Link>
            </div>
          ) : (
            activeClassrooms.map((cls) => {
              const enrollments = Array.isArray(cls.enrollments)
                ? cls.enrollments
                : [];
              const activeCount = enrollments.filter(
                (e) => e.status === "active"
              ).length;
              const pendingCount = enrollments.filter(
                (e) => e.status === "pending"
              ).length;
              const doneStudents = submittedCountByClass.get(cls.id) ?? 0;
              const rate =
                activeCount > 0
                  ? Math.min(100, Math.round((doneStudents / activeCount) * 100))
                  : 0;
              const courseTitle =
                cls.courses && !Array.isArray(cls.courses)
                  ? cls.courses.title
                  : "";

              return (
                <Link
                  key={cls.id}
                  href={`/studio/classrooms/${cls.id}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 hover:border-indigo-300 hover:bg-indigo-50/20 transition-colors"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900 truncate">
                        {cls.name}
                      </span>
                      {pendingCount > 0 && (
                        <Badge className="bg-amber-500 text-white hover:bg-amber-500 text-[11px]">
                          {pendingCount} chờ duyệt
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {courseTitle} • {activeCount} học viên active
                    </p>
                  </div>

                  <div className="sm:w-52 shrink-0 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Đã nộp bài</span>
                      <span className="font-semibold text-indigo-700">
                        {doneStudents}/{activeCount} ({rate}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${rate}%` }}
                      />
                    </div>
                  </div>
                </Link>
              );
            })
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
