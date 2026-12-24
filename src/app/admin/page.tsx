import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getHomePortalForRole, resolveUserAccess } from "@/lib/auth/rbac";
import type {
  SubjectType,
  SystemRole,
  WorkspaceRole,
} from "@/lib/schemas/contracts";
import {
  AdminConsoleClient,
  type AdminAuditLogItem,
  type AdminClassroomItem,
  type AdminCourseItem,
  type AdminInviteCodeItem,
  type AdminStudyAudioItem,
  type AdminTeacherRequestItem,
  type AdminUserItem,
  type AdminWorkspaceItem,
  type AdminWorkspaceMemberItem,
} from "@/components/admin/admin-console-client";
import type {
  DailyGrowthPoint,
  LanguageDistributionPoint,
} from "@/components/admin/admin-analytics-charts";
import { Skeleton } from "@/components/ui/skeleton";

const SUBJECT_LABELS: Record<SubjectType, string> = {
  japanese: "Tiếng Nhật",
  english: "Tiếng Anh",
  chinese: "Tiếng Trung",
  korean: "Tiếng Hàn",
  general: "Tổng quát",
};

async function AdminConsoleLoader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=%2Fadmin");
  }

  const access = await resolveUserAccess(supabase, user.id);
  if (access.systemRole !== "admin") {
    redirect(getHomePortalForRole(access.systemRole));
  }

  const [
    requestsRes,
    codesRes,
    audioRes,
    profilesV13Res,
    workspacesRes,
    workspaceMembersRes,
    coursesRes,
    classroomsRes,
    enrollmentsRes,
    submissionsRes,
    auditLogsRes,
  ] = await Promise.all([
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
    supabase
      .from("profiles")
      .select(
        "id, email, full_name, system_role, is_platform_admin, is_suspended, suspended_reason, xp_total, selected_pet_id, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("workspaces")
      .select("id, name, slug, default_subject, owner_id, bio, created_at")
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("workspace_members")
      .select("user_id, workspace_id, role")
      .limit(1000),
    supabase
      .from("courses")
      .select(
        "id, title, subject_type, workspace_id, level_tag, description, is_archived, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(400),
    supabase
      .from("classrooms")
      .select(
        "id, name, invite_code, course_id, require_approval, is_active, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(400),
    supabase
      .from("enrollments")
      .select("classroom_id, status")
      .eq("status", "active")
      .limit(2000),
    supabase
      .from("submissions")
      .select("id, submitted_at, started_at")
      .order("started_at", { ascending: false })
      .limit(1000),
    supabase
      .from("admin_audit_logs")
      .select("id, actor_id, action, target_type, target_id, summary, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  let migration012Missing = false;
  let migration013Missing = false;

  let rawProfiles: {
    id: string;
    email: string;
    full_name: string;
    system_role: SystemRole | null;
    is_platform_admin: boolean;
    is_suspended: boolean;
    suspended_reason: string | null;
    xp_total: number;
    selected_pet_id: string;
    created_at: string;
  }[] = [];

  if (profilesV13Res.error) {
    if (
      profilesV13Res.error.code === "42703" ||
      profilesV13Res.error.message?.includes("system_role")
    ) {
      migration013Missing = true;
    }
    const fallbackV12 = await supabase
      .from("profiles")
      .select(
        "id, email, full_name, is_platform_admin, is_suspended, suspended_reason, xp_total, selected_pet_id, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(500);

    if (fallbackV12.error) {
      migration012Missing = true;
      const fallbackBase = await supabase
        .from("profiles")
        .select("id, email, full_name, is_platform_admin, created_at")
        .order("created_at", { ascending: false })
        .limit(500);
      rawProfiles = (fallbackBase.data ?? []).map((p) => ({
        ...p,
        system_role: null,
        is_suspended: false,
        suspended_reason: null,
        xp_total: 0,
        selected_pet_id: "mochi",
      }));
    } else {
      rawProfiles = (fallbackV12.data ?? []).map((p) => ({
        ...p,
        system_role: null,
      }));
    }
  } else {
    rawProfiles = (profilesV13Res.data ?? []).map((p) => ({
      ...p,
      system_role: (p.system_role as SystemRole | null) ?? null,
    }));
  }

  if (
    auditLogsRes.error &&
    (auditLogsRes.error.code === "42P01" ||
      auditLogsRes.error.message.includes("admin_audit_logs"))
  ) {
    migration012Missing = true;
  }

  const profileMap = new Map<string, { full_name: string; email: string }>();
  for (const p of rawProfiles) {
    profileMap.set(p.id, { full_name: p.full_name, email: p.email });
  }

  const teacherUserIds = new Set<string>();
  const membersByWs = new Map<string, AdminWorkspaceMemberItem[]>();
  for (const m of workspaceMembersRes.data ?? []) {
    teacherUserIds.add(m.user_id);
    const prof = profileMap.get(m.user_id);
    const list = membersByWs.get(m.workspace_id) ?? [];
    list.push({
      user_id: m.user_id,
      full_name: prof?.full_name || "Giáo viên",
      email: prof?.email || "—",
      role: (m.role as WorkspaceRole) || "ta",
    });
    membersByWs.set(m.workspace_id, list);
  }

  const users: AdminUserItem[] = rawProfiles.map((p) => {
    const inferredRole: SystemRole =
      p.system_role === "admin" ||
      p.system_role === "teacher" ||
      p.system_role === "student"
        ? p.system_role
        : p.is_platform_admin
          ? "admin"
          : teacherUserIds.has(p.id)
            ? "teacher"
            : "student";

    return {
      id: p.id,
      email: p.email,
      full_name: p.full_name,
      system_role: inferredRole,
      is_platform_admin: inferredRole === "admin" || p.is_platform_admin,
      is_suspended: p.is_suspended,
      suspended_reason: p.suspended_reason,
      has_workspace: teacherUserIds.has(p.id),
      xp_total: p.xp_total,
      selected_pet_id: p.selected_pet_id || "mochi",
      created_at: p.created_at,
    };
  });

  // Maps for Workspaces, Courses, Classrooms
  const courseCountByWs = new Map<string, number>();
  for (const c of coursesRes.data ?? []) {
    courseCountByWs.set(
      c.workspace_id,
      (courseCountByWs.get(c.workspace_id) ?? 0) + 1
    );
  }

  const wsMap = new Map<string, string>();
  const workspaces: AdminWorkspaceItem[] = (workspacesRes.data ?? []).map(
    (w) => {
      wsMap.set(w.id, w.name);
      const owner = profileMap.get(w.owner_id);
      return {
        id: w.id,
        name: w.name,
        slug: w.slug,
        default_subject: w.default_subject as SubjectType,
        owner_id: w.owner_id,
        bio: w.bio ?? null,
        owner_name: owner?.full_name || "Giáo viên",
        owner_email: owner?.email || "—",
        course_count: courseCountByWs.get(w.id) ?? 0,
        members: membersByWs.get(w.id) ?? [],
        created_at: w.created_at,
      };
    }
  );

  const classroomCountByCourse = new Map<string, number>();
  for (const cls of classroomsRes.data ?? []) {
    classroomCountByCourse.set(
      cls.course_id,
      (classroomCountByCourse.get(cls.course_id) ?? 0) + 1
    );
  }

  const courseMetaMap = new Map<
    string,
    { title: string; workspaceName: string; subjectType: SubjectType }
  >();
  const courses: AdminCourseItem[] = (coursesRes.data ?? []).map((c) => {
    const wsName = wsMap.get(c.workspace_id) ?? "Workspace";
    const subj = c.subject_type as SubjectType;
    courseMetaMap.set(c.id, {
      title: c.title,
      workspaceName: wsName,
      subjectType: subj,
    });
    return {
      id: c.id,
      workspace_id: c.workspace_id,
      title: c.title,
      subject_type: subj,
      level_tag: c.level_tag ?? null,
      description: c.description ?? null,
      is_archived: Boolean(c.is_archived),
      workspace_name: wsName,
      classroom_count: classroomCountByCourse.get(c.id) ?? 0,
      created_at: c.created_at,
    };
  });

  const studentCountByClass = new Map<string, number>();
  for (const e of enrollmentsRes.data ?? []) {
    studentCountByClass.set(
      e.classroom_id,
      (studentCountByClass.get(e.classroom_id) ?? 0) + 1
    );
  }

  const classrooms: AdminClassroomItem[] = (classroomsRes.data ?? []).map(
    (cls) => {
      const cMeta = courseMetaMap.get(cls.course_id);
      return {
        id: cls.id,
        course_id: cls.course_id,
        name: cls.name,
        invite_code: cls.invite_code,
        course_title: cMeta?.title ?? "Khóa học",
        workspace_name: cMeta?.workspaceName ?? "Workspace",
        subject_type: cMeta?.subjectType ?? "general",
        require_approval: Boolean(cls.require_approval),
        is_active: cls.is_active,
        student_count: studentCountByClass.get(cls.id) ?? 0,
        created_at: cls.created_at,
      };
    }
  );

  // Teacher Requests
  const requests: AdminTeacherRequestItem[] = (requestsRes.data ?? []).map(
    (item) => {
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
    }
  );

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

  const auditLogs: AdminAuditLogItem[] = (auditLogsRes.data ?? []).map((log) => {
    const actor = log.actor_id ? profileMap.get(log.actor_id) : undefined;
    return {
      id: log.id,
      actor_name: actor?.full_name || "Admin",
      actor_email: actor?.email || "—",
      action: log.action,
      target_type: log.target_type,
      target_id: log.target_id,
      summary: log.summary,
      created_at: log.created_at,
    };
  });

  // Build 14-day growth analytics series
  const today = new Date();
  const growthMap = new Map<string, { users: number; submissions: number }>();
  const dayKeys: string[] = [];
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    dayKeys.push(iso);
    growthMap.set(iso, { users: 0, submissions: 0 });
  }
  for (const p of rawProfiles) {
    const key = p.created_at.slice(0, 10);
    const bucket = growthMap.get(key);
    if (bucket) bucket.users += 1;
  }
  for (const s of submissionsRes.data ?? []) {
    const ts = s.submitted_at ?? s.started_at;
    if (!ts) continue;
    const key = ts.slice(0, 10);
    const bucket = growthMap.get(key);
    if (bucket) bucket.submissions += 1;
  }
  const growthSeries: DailyGrowthPoint[] = dayKeys.map((iso) => {
    const bucket = growthMap.get(iso) ?? { users: 0, submissions: 0 };
    const [, mm, dd] = iso.split("-");
    return {
      isoDate: iso,
      dateLabel: `${dd}/${mm}`,
      users: bucket.users,
      submissions: bucket.submissions,
    };
  });

  // Language distribution across courses
  const langCounts = new Map<SubjectType, number>();
  for (const c of courses) {
    langCounts.set(c.subject_type, (langCounts.get(c.subject_type) ?? 0) + 1);
  }
  const totalCourses = Math.max(1, courses.length);
  const languageDistribution: LanguageDistributionPoint[] = Array.from(
    langCounts.entries()
  )
    .sort((a, b) => b[1] - a[1])
    .map(([subject, count]) => ({
      subject,
      label: SUBJECT_LABELS[subject] ?? subject,
      count,
      pct: Math.round((count / totalCourses) * 100),
    }));

  const currentProfile = profileMap.get(user.id);
  const currentAdminLabel =
    currentProfile?.full_name ||
    currentProfile?.email ||
    user.email ||
    "Admin";

  return (
    <AdminConsoleClient
      currentAdminId={user.id}
      currentAdminLabel={currentAdminLabel}
      requests={requests}
      inviteCodes={inviteCodes}
      audioPresets={audioPresets}
      audioMigrationMissing={audioMigrationMissing}
      users={users}
      workspaces={workspaces}
      courses={courses}
      classrooms={classrooms}
      auditLogs={auditLogs}
      totalSubmissions={(submissionsRes.data ?? []).length}
      growthSeries={growthSeries}
      languageDistribution={languageDistribution}
      migration012Missing={migration012Missing}
      migration013Missing={migration013Missing}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6 space-y-6">
          <Skeleton className="h-8 w-64" />
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      }
    >
      <AdminConsoleLoader />
    </Suspense>
  );
}
