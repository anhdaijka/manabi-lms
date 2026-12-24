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

async function restPost(pathname, token, body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathname}`, {
    method: "POST",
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

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("SECURITY QA ERROR:", err);
  process.exit(1);
});
