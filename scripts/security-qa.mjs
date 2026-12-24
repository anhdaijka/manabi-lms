import fs from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const map = {};
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const idx = trimmed.indexOf("=");
      if (idx === -1) continue;
      map[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }
  return map;
}

const env = { ...loadEnvLocal(), ...process.env };
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const API_KEY =
  env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const TEACHER_EMAIL = env.DEV_TEACHER_EMAIL || "teacher@manabilms.dev";
const TEACHER_PASSWORD = env.DEV_TEACHER_PASSWORD || "ManabiDev2026!";
const STUDENT_EMAIL = env.DEV_STUDENT_EMAIL || "student@manabilms.dev";
const STUDENT_PASSWORD = env.DEV_STUDENT_PASSWORD || "ManabiDev2026!";

const DEMO_CLASSROOM_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const DEMO_QUIZ_ID = "88888888-8888-4888-8888-888888888801";

if (!SUPABASE_URL || !API_KEY) {
  console.error("FAIL: Missing NEXT_PUBLIC_SUPABASE_URL or API key in .env.local");
  process.exit(1);
}

let passed = 0;
let failed = 0;

function check(label, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`PASS: ${label}`);
  } else {
    failed += 1;
    console.error(`FAIL: ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

async function login(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function restGet(pathname, token) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathname}`, {
    headers: { apikey: API_KEY, Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function restPost(pathname, token, body, extraHeaders = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathname}`, {
    method: "POST",
    headers: {
      apikey: API_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function restDelete(pathname, token) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathname}`, {
    method: "DELETE",
    headers: {
      apikey: API_KEY,
      Authorization: `Bearer ${token}`,
    },
  });
  return { status: res.status };
}

async function restPatch(pathname, token, body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathname}`, {
    method: "PATCH",
    headers: {
      apikey: API_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function main() {
  // 1. Login checks
  const teacherAuth = await login(TEACHER_EMAIL, TEACHER_PASSWORD);
  check("Teacher password login returns 200", teacherAuth.status === 200);
  const teacherToken = teacherAuth.data.access_token;

  const studentAuth = await login(STUDENT_EMAIL, STUDENT_PASSWORD);
  check("Student password login returns 200", studentAuth.status === 200);
  const studentToken = studentAuth.data.access_token;

  if (!teacherToken || !studentToken) {
    process.exit(1);
  }

  // 2. Anti-Leak: student direct SELECT on public.questions must return 0 rows
  const directQuestions = await restGet(
    `questions?select=id,correct_answer_json,explanation&assignment_id=eq.${DEMO_QUIZ_ID}`,
    studentToken
  );
  check(
    "Anti-Leak: student direct SELECT on questions returns 0 rows",
    Array.isArray(directQuestions.data) && directQuestions.data.length === 0,
    `got ${JSON.stringify(directQuestions.data).slice(0, 120)}`
  );

  // 3. Anti-Leak: RPC get_student_quiz_questions must omit correct_answer_json & explanation
  const rpcQuestions = await restPost(
    "rpc/get_student_quiz_questions",
    studentToken,
    { p_classroom_id: DEMO_CLASSROOM_ID, p_assignment_id: DEMO_QUIZ_ID }
  );
  check(
    "Anti-Leak: get_student_quiz_questions returns questions",
    rpcQuestions.status === 200 &&
      Array.isArray(rpcQuestions.data) &&
      rpcQuestions.data.length > 0,
    `status=${rpcQuestions.status}`
  );
  const hasLeakedFields =
    Array.isArray(rpcQuestions.data) &&
    rpcQuestions.data.some(
      (q) =>
        "correct_answer_json" in q ||
        "explanation" in q ||
        "ai_explanation_cache" in q
    );
  check(
    "Anti-Leak: RPC payload contains zero answer/explanation keys",
    !hasLeakedFields
  );

  // 4. Drip-Lock RLS: unlocked Module 1 lesson_blocks readable, locked Module 2 lesson_blocks blocked
  const mod1Blocks = await restGet(
    `lesson_blocks?select=id&lesson_id=eq.66666666-6666-4666-8666-666666666601`,
    studentToken
  );
  check(
    "Drip-Lock: student can read unlocked Module 1 lesson_blocks",
    Array.isArray(mod1Blocks.data) && mod1Blocks.data.length > 0
  );

  const mod2Blocks = await restGet(
    `lesson_blocks?select=id&lesson_id=eq.66666666-6666-4666-8666-666666666603`,
    studentToken
  );
  check(
    "Drip-Lock: student cannot read locked Module 2 lesson_blocks",
    Array.isArray(mod2Blocks.data) && mod2Blocks.data.length === 0,
    `got ${JSON.stringify(mod2Blocks.data).slice(0, 120)}`
  );

  const teacherMod2Blocks = await restGet(
    `lesson_blocks?select=id&lesson_id=eq.66666666-6666-4666-8666-666666666603`,
    teacherToken
  );
  check(
    "Drip-Lock: teacher can still read locked Module 2 lesson_blocks",
    Array.isArray(teacherMod2Blocks.data) && teacherMod2Blocks.data.length > 0
  );

  // 5. Role Isolation: student cannot read teacher's workspace_members or insert course
  const studentWsMembers = await restGet(
    "workspace_members?select=workspace_id,user_id",
    studentToken
  );
  check(
    "Role Isolation: student sees 0 workspace_members rows",
    Array.isArray(studentWsMembers.data) && studentWsMembers.data.length === 0
  );

  const forbiddenInsert = await restPost("courses", studentToken, {
    workspace_id: "33333333-3333-4333-8333-333333333333",
    title: "Unauthorized course",
    subject_type: "japanese",
  });
  check(
    "Role Isolation: student INSERT into courses is blocked",
    forbiddenInsert.status === 401 || forbiddenInsert.status === 403,
    `status=${forbiddenInsert.status}`
  );

  // 6. Teacher can read own questions & workspace
  const teacherQuestions = await restGet(
    `questions?select=id,type&assignment_id=eq.${DEMO_QUIZ_ID}`,
    teacherToken
  );
  check(
    "Teacher can read own quiz questions",
    Array.isArray(teacherQuestions.data) && teacherQuestions.data.length >= 4
  );

  // 7. Wave 1 Hardening: anon cannot execute touch_student_study_streak
  const anonStreak = await restPost(
    "rpc/touch_student_study_streak",
    API_KEY,
    { p_student_id: "22222222-2222-4222-8222-222222222222" }
  );
  check(
    "Hardening: anon cannot execute touch_student_study_streak",
    anonStreak.status === 401 || anonStreak.status === 403 || anonStreak.status === 404,
    `status=${anonStreak.status}`
  );

  // 8. Wave 1 Hardening: student direct SELECT on question_groups returns 0 rows
  const directGroups = await restGet("question_groups?select=id", studentToken);
  check(
    "Hardening: student direct SELECT on question_groups returns 0 rows",
    Array.isArray(directGroups.data) && directGroups.data.length === 0,
    `got ${JSON.stringify(directGroups.data).slice(0, 120)}`
  );

  // 9. Wave 1 Hardening: student RPC get_student_quiz_questions on locked Module 2 assignment fails
  const lockedAsgRes = await restGet(
    "assignments?select=id&lesson_id=eq.66666666-6666-4666-8666-666666666603&limit=1",
    teacherToken
  );
  const lockedAsgId =
    Array.isArray(lockedAsgRes.data) && lockedAsgRes.data[0]?.id
      ? lockedAsgRes.data[0].id
      : "88888888-8888-4888-8888-888888888803";
  const lockedRpc = await restPost(
    "rpc/get_student_quiz_questions",
    studentToken,
    { p_classroom_id: DEMO_CLASSROOM_ID, p_assignment_id: lockedAsgId }
  );
  check(
    "Hardening: student RPC get_student_quiz_questions on locked Module 2 fails",
    lockedRpc.status >= 400 ||
      (Array.isArray(lockedRpc.data) && lockedRpc.data.length === 0),
    `status=${lockedRpc.status} body=${JSON.stringify(lockedRpc.data).slice(0, 120)}`
  );

  // 10. Wave 1 Hardening: student direct SELECT on class_sessions returns 0 rows & RPC returns 200 with my_attendance
  const directSessions = await restGet("class_sessions?select=id", studentToken);
  check(
    "Hardening: student direct SELECT on class_sessions returns 0 rows",
    Array.isArray(directSessions.data) && directSessions.data.length === 0,
    `got ${JSON.stringify(directSessions.data).slice(0, 120)}`
  );

  const rpcSessions = await restPost(
    "rpc/get_student_class_sessions",
    studentToken,
    { p_classroom_id: DEMO_CLASSROOM_ID }
  );
  check(
    "Hardening: RPC get_student_class_sessions returns 200 with my_attendance only",
    rpcSessions.status === 200 &&
      Array.isArray(rpcSessions.data) &&
      rpcSessions.data.every(
        (s) => !("attendance_json" in s) && "my_attendance" in s
      ),
    `status=${rpcSessions.status}`
  );

  // 11. Workspace Creation Policy (Migration 010): direct INSERT restricted to platform admins
  const teacherUserId = teacherAuth.data.user?.id;
  const studentDirectWs = await restPost(
    "workspaces?select=id",
    studentToken,
    {
      owner_id: studentAuth.data.user?.id,
      name: "Student Unauthorized Workspace",
      slug: `qa-student-ws-${Date.now()}`,
      default_subject: "japanese",
    },
    { Prefer: "return=representation" }
  );
  check(
    "Migration 010: student direct INSERT into workspaces is blocked",
    studentDirectWs.status === 401 || studentDirectWs.status === 403,
    `status=${studentDirectWs.status}`
  );

  const teacherAdminCheck = await restPost(
    "rpc/is_platform_admin",
    teacherToken,
    {}
  );
  const teacherIsPlatformAdmin =
    teacherAdminCheck.status === 200 && teacherAdminCheck.data === true;

  const tempSlug = `qa-temp-ws-${Date.now()}`;
  const createWs = await restPost(
    "workspaces?select=id",
    teacherToken,
    {
      owner_id: teacherUserId,
      name: "QA Temp Workspace",
      slug: tempSlug,
      default_subject: "japanese",
    },
    { Prefer: "return=representation" }
  );
  if (teacherIsPlatformAdmin) {
    const tempWsId =
      Array.isArray(createWs.data) && createWs.data[0]?.id
        ? createWs.data[0].id
        : null;
    check(
      "Platform admin Workspace INSERT ... RETURNING id succeeds under RLS",
      createWs.status === 201 && Boolean(tempWsId),
      `status=${createWs.status} body=${JSON.stringify(createWs.data).slice(0, 120)}`
    );

    if (tempWsId) {
      const tempMember = await restGet(
        `workspace_members?select=role&workspace_id=eq.${tempWsId}`,
        teacherToken
      );
      check(
        "on_workspace_created trigger adds owner membership",
        Array.isArray(tempMember.data) && tempMember.data[0]?.role === "owner",
        `body=${JSON.stringify(tempMember.data).slice(0, 120)}`
      );

      const delWs = await restDelete(`workspaces?id=eq.${tempWsId}`, teacherToken);
      check(
        "Cleanup temporary QA workspace succeeds",
        delWs.status === 200 || delWs.status === 204,
        `status=${delWs.status}`
      );
    } else {
      check("on_workspace_created trigger adds owner membership", false, "skipped because insert failed");
      check("Cleanup temporary QA workspace succeeds", false, "skipped because insert failed");
    }
  } else {
    check(
      "Migration 010: non-admin teacher direct INSERT into workspaces is blocked",
      createWs.status === 401 || createWs.status === 403,
      `status=${createWs.status} body=${JSON.stringify(createWs.data).slice(0, 120)}`
    );
  }

  // 12. Migration 008 Hardening: anon table/RPC lockdown & column protection
  const anonCourses = await restGet("courses?select=id", API_KEY);
  check(
    "Hardening 008: anon direct SELECT on courses is blocked",
    anonCourses.status === 401 || anonCourses.status === 403,
    `status=${anonCourses.status}`
  );

  const anonHelperRpc = await restPost("rpc/is_workspace_member", API_KEY, {
    p_workspace_id: "33333333-3333-4333-8333-333333333333",
  });
  check(
    "Hardening 008: anon cannot execute is_workspace_member RPC",
    anonHelperRpc.status === 401 ||
      anonHelperRpc.status === 403 ||
      anonHelperRpc.status === 404,
    `status=${anonHelperRpc.status}`
  );

  const anonInviteLookup = await restPost(
    "rpc/lookup_classroom_by_invite_code",
    API_KEY,
    { p_invite_code: "LAN-N4K05" }
  );
  check(
    "Hardening 008: anon can still call lookup_classroom_by_invite_code",
    anonInviteLookup.status === 200 &&
      Array.isArray(anonInviteLookup.data) &&
      anonInviteLookup.data.length === 1,
    `status=${anonInviteLookup.status}`
  );

  const studentUserId = studentAuth.data.user?.id;
  const spoofStreak = await restPatch(
    `profiles?id=eq.${studentUserId}`,
    studentToken,
    { current_streak: 9999 }
  );
  check(
    "Hardening 008: student cannot tamper with profiles.current_streak",
    spoofStreak.status === 401 || spoofStreak.status === 403,
    `status=${spoofStreak.status}`
  );

  const studentStreakRpc = await restPost(
    "rpc/record_study_activity",
    studentToken,
    {}
  );
  check(
    "Hardening 008: student can still call record_study_activity RPC",
    studentStreakRpc.status === 200 &&
      Array.isArray(studentStreakRpc.data) &&
      studentStreakRpc.data.length === 1,
    `status=${studentStreakRpc.status}`
  );

  // 13. Migration 009: Student self-enrollment (RLS deadlock fix, atomic RPC, archived re-apply)
  const anonJoinRpc = await restPost(
    "rpc/join_classroom_by_invite_code",
    API_KEY,
    { p_invite_code: "LAN-N4K05" }
  );
  check(
    "Migration 009: anon cannot execute join_classroom_by_invite_code",
    anonJoinRpc.status === 401 ||
      anonJoinRpc.status === 403 ||
      anonJoinRpc.status === 404,
    `status=${anonJoinRpc.status}`
  );

  const anonCanEnrollRpc = await restPost(
    "rpc/can_student_self_enroll",
    API_KEY,
    { p_classroom_id: DEMO_CLASSROOM_ID, p_target_status: "pending" }
  );
  check(
    "Migration 009: anon cannot execute can_student_self_enroll",
    anonCanEnrollRpc.status === 401 ||
      anonCanEnrollRpc.status === 403 ||
      anonCanEnrollRpc.status === 404,
    `status=${anonCanEnrollRpc.status}`
  );

  const teacherCoursesRes = await restGet(
    "courses?select=id,workspace_id&is_archived=eq.false&limit=1",
    teacherToken
  );
  const qaCourse =
    Array.isArray(teacherCoursesRes.data) && teacherCoursesRes.data[0]
      ? teacherCoursesRes.data[0]
      : null;

  if (qaCourse && studentUserId) {
    const codeSuffix = String(Date.now()).slice(-6);
    const approveCode = `QAA-${codeSuffix}`;
    const openCode = `QAO-${codeSuffix}`;
    let approveClassId = null;
    let openClassId = null;

    try {
      const createApprove = await restPost(
        "classrooms?select=id,invite_code",
        teacherToken,
        {
          workspace_id: qaCourse.workspace_id,
          course_id: qaCourse.id,
          name: "QA Temp Approval Classroom",
          invite_code: approveCode,
          require_approval: true,
          is_active: true,
        },
        { Prefer: "return=representation" }
      );
      approveClassId =
        Array.isArray(createApprove.data) && createApprove.data[0]?.id
          ? createApprove.data[0].id
          : null;

      const createOpen = await restPost(
        "classrooms?select=id,invite_code",
        teacherToken,
        {
          workspace_id: qaCourse.workspace_id,
          course_id: qaCourse.id,
          name: "QA Temp Open Classroom",
          invite_code: openCode,
          require_approval: false,
          is_active: true,
        },
        { Prefer: "return=representation" }
      );
      openClassId =
        Array.isArray(createOpen.data) && createOpen.data[0]?.id
          ? createOpen.data[0].id
          : null;

      check(
        "Migration 009: created temporary QA classrooms",
        Boolean(approveClassId && openClassId),
        `approve=${createApprove.status} open=${createOpen.status}`
      );

      if (approveClassId) {
        const spoofActive = await restPost("enrollments", studentToken, {
          classroom_id: approveClassId,
          student_id: studentUserId,
          status: "active",
        });
        check(
          "Migration 009: student cannot spoof status=active on approval-required classroom",
          spoofActive.status === 401 || spoofActive.status === 403,
          `status=${spoofActive.status}`
        );

        const joinPending = await restPost(
          "rpc/join_classroom_by_invite_code",
          studentToken,
          { p_invite_code: approveCode }
        );
        check(
          "Migration 009: student joins approval-required classroom -> pending",
          joinPending.status === 200 &&
            Array.isArray(joinPending.data) &&
            joinPending.data[0]?.classroom_id === approveClassId &&
            joinPending.data[0]?.status === "pending",
          `status=${joinPending.status} body=${JSON.stringify(joinPending.data).slice(0, 120)}`
        );

        // Archive student then verify archived re-apply works cleanly
        const archiveRes = await restPatch(
          `enrollments?classroom_id=eq.${approveClassId}&student_id=eq.${studentUserId}`,
          teacherToken,
          { status: "archived" }
        );
        check(
          "Migration 009: teacher archives student enrollment",
          archiveRes.status === 200 || archiveRes.status === 204,
          `status=${archiveRes.status}`
        );

        const rejoinRes = await restPost(
          "rpc/join_classroom_by_invite_code",
          studentToken,
          { p_invite_code: approveCode }
        );
        check(
          "Migration 009: archived student can re-apply -> pending",
          rejoinRes.status === 200 &&
            Array.isArray(rejoinRes.data) &&
            rejoinRes.data[0]?.status === "pending",
          `status=${rejoinRes.status} body=${JSON.stringify(rejoinRes.data).slice(0, 120)}`
        );

        // Delete enrollment then verify direct REST INSERT (pending) succeeds without RLS deadlock
        await restDelete(
          `enrollments?classroom_id=eq.${approveClassId}&student_id=eq.${studentUserId}`,
          teacherToken
        );
        const directPendingInsert = await restPost("enrollments", studentToken, {
          classroom_id: approveClassId,
          student_id: studentUserId,
          status: "pending",
        });
        check(
          "Migration 009: direct REST pending enrollment insert succeeds without RLS catch-22",
          directPendingInsert.status === 201,
          `status=${directPendingInsert.status} body=${JSON.stringify(directPendingInsert.data).slice(0, 120)}`
        );
      }

      if (openClassId) {
        const joinActive = await restPost(
          "rpc/join_classroom_by_invite_code",
          studentToken,
          { p_invite_code: openCode }
        );
        check(
          "Migration 009: student joins open classroom -> active",
          joinActive.status === 200 &&
            Array.isArray(joinActive.data) &&
            joinActive.data[0]?.classroom_id === openClassId &&
            joinActive.data[0]?.status === "active",
          `status=${joinActive.status} body=${JSON.stringify(joinActive.data).slice(0, 120)}`
        );
      }
    } finally {
      if (approveClassId) {
        await restDelete(`classrooms?id=eq.${approveClassId}`, teacherToken);
      }
      if (openClassId) {
        await restDelete(`classrooms?id=eq.${openClassId}`, teacherToken);
      }
    }
  } else {
    check(
      "Migration 009: found teacher course for classroom join QA",
      false,
      "no non-archived teacher course found"
    );
  }

  // 14. Migration 010: Teacher Approval & Invite Code Hardening
  const spoofAdmin = await restPatch(
    `profiles?id=eq.${studentUserId}`,
    studentToken,
    { is_platform_admin: true }
  );
  check(
    "Migration 010: student cannot spoof profiles.is_platform_admin",
    spoofAdmin.status === 401 || spoofAdmin.status === 403,
    `status=${spoofAdmin.status}`
  );

  const studentInviteCodes = await restGet(
    "teacher_invite_codes?select=id,code",
    studentToken
  );
  check(
    "Migration 010: student cannot read teacher_invite_codes",
    studentInviteCodes.status === 401 ||
      studentInviteCodes.status === 403 ||
      (Array.isArray(studentInviteCodes.data) &&
        studentInviteCodes.data.length === 0),
    `status=${studentInviteCodes.status} body=${JSON.stringify(studentInviteCodes.data).slice(0, 120)}`
  );

  const studentApproveRpc = await restPost(
    "rpc/approve_teacher_request",
    studentToken,
    { p_request_id: "00000000-0000-4000-8000-000000000000" }
  );
  check(
    "Migration 010: student cannot execute approve_teacher_request",
    studentApproveRpc.status >= 400,
    `status=${studentApproveRpc.status}`
  );

  const studentRejectRpc = await restPost(
    "rpc/reject_teacher_request",
    studentToken,
    { p_request_id: "00000000-0000-4000-8000-000000000000" }
  );
  check(
    "Migration 010: student cannot execute reject_teacher_request",
    studentRejectRpc.status >= 400,
    `status=${studentRejectRpc.status}`
  );

  const anonRedeemRpc = await restPost(
    "rpc/redeem_teacher_invite_code",
    API_KEY,
    {
      p_code: "GV-INVALID",
      p_workspace_name: "Anon Test",
      p_workspace_slug: "anon-test",
    }
  );
  check(
    "Migration 010: anon cannot execute redeem_teacher_invite_code",
    anonRedeemRpc.status === 401 ||
      anonRedeemRpc.status === 403 ||
      anonRedeemRpc.status === 404,
    `status=${anonRedeemRpc.status}`
  );

  const invalidRedeemRpc = await restPost(
    "rpc/redeem_teacher_invite_code",
    studentToken,
    {
      p_code: "GV-NOTEXIST99",
      p_workspace_name: "QA Invalid Code",
      p_workspace_slug: `qa-invalid-${Date.now()}`,
    }
  );
  check(
    "Migration 010: student redeeming invalid invite code is rejected",
    invalidRedeemRpc.status >= 400,
    `status=${invalidRedeemRpc.status}`
  );

  // 15. Migration 011: Study Audio Presets RLS & HTTPS Allowlist Checks
  const mig011Path = path.resolve(
    process.cwd(),
    "docs/migrations/011_multilanguage_and_study_audio.sql"
  );
  const mig011Sql = fs.existsSync(mig011Path)
    ? fs.readFileSync(mig011Path, "utf8")
    : "";
  check(
    "Migration 011: SQL defines study_audio_presets with RLS and Admin-only writes",
    mig011Sql.includes("ENABLE ROW LEVEL SECURITY") &&
      mig011Sql.includes("is_platform_admin()") &&
      mig011Sql.includes("study_audio_presets")
  );

  const audioParserPath = path.resolve(
    process.cwd(),
    "src/lib/parsers/audio-embed-url.ts"
  );
  const audioParserSrc = fs.existsSync(audioParserPath)
    ? fs.readFileSync(audioParserPath, "utf8")
    : "";
  check(
    "Migration 011: audio-embed-url enforces strict HTTPS + official provider allowlist",
    audioParserSrc.includes('url.protocol !== "https:"') &&
      audioParserSrc.includes("www.youtube-nocookie.com") &&
      audioParserSrc.includes("open.spotify.com") &&
      audioParserSrc.includes("w.soundcloud.com")
  );

  // Runtime check if Migration 011 is already applied to the live DB
  const studentAudioInsert = await restPost("study_audio_presets", studentToken, {
    title: "Unauthorized Track",
    provider: "youtube",
    source_url: "https://www.youtube.com/watch?v=jfKfPfyJRdk",
    embed_url: "https://www.youtube-nocookie.com/embed/jfKfPfyJRdk",
    mood_tag: "Chill Lo-fi",
  });
  check(
    "Migration 011: student cannot INSERT into study_audio_presets (or table pending migration)",
    studentAudioInsert.status === 401 ||
      studentAudioInsert.status === 403 ||
      studentAudioInsert.status === 404,
    `status=${studentAudioInsert.status}`
  );

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("SECURITY QA ERROR:", err);
  process.exit(1);
});
