English | [Tiếng Việt](./README.vi.md) | [日本語](./README.ja.md)

# ManabiLMS

ManabiLMS is a micro-LMS built for independent language tutors and small cohorts. It supports Japanese-first instruction (Furigana syntax parsing, flashcards, reading/listening groups, 6-type auto-graded quizzes, spaced mistake review) alongside classroom drip-unlocking, manual speaking/writing grading, and progress tracking.

## Stack

- **Framework:** Next.js 16.5 (App Router, Turbopack, Cache Components), React 19, TypeScript
- **UI:** Tailwind CSS v4, shadcn/ui (`@base-ui/react`), Lucide icons, `@dnd-kit`, Sonner
- **Backend:** Supabase (PostgreSQL, Auth, Storage, Row-Level Security, `SECURITY DEFINER` RPCs)
- **Data & Utilities:** Zod v4, React Hook Form, PapaParse, SheetJS (`xlsx`), `browser-image-compression`

## Implemented Scope

### Teacher Studio (`/studio`)

- **Curriculum builder:** Courses, modules, and lessons with drag-and-drop reordering and course cloning.
- **Lesson blocks:** Markdown with `[Kanji](reading)` Furigana parsing (no `dangerouslySetInnerHTML`), Canva / Google Slides / PowerPoint Online / YouTube / Vimeo / Loom / Drive embeds, PDF, and audio.
- **Flashcards & Quizzes:** Deck editor, 6 question types (`single_choice`, `multi_choice`, `true_false`, `fill_blank`, `ordering`, `matching`), reading/listening `question_groups`, and CSV/XLSX bulk import.
- **Classrooms:** Invite codes, manual approval toggle, archived student restore, per-classroom module drip-unlock (`is_unlocked` / `unlock_at`), assignment deadlines, and "hide answers until after due date" rules.
- **Operations & Grading:** Session logs and attendance tracking, manual grading queue for speaking/writing tasks (`Chờ chấm` / `Đã chấm / Làm lại` tabs, audio feedback recorder, `redo_requested`), progress matrix with Excel export (`.xlsx`), Zalo reminder/report templates, and mistake analytics with a Zoom presentation view.

### Student Portal (`/learn`)

- **Roadmap & Lessons:** Drip-lock enforced module/lesson access, cross-module Previous/Next navigation, personal lesson notes, and Furigana toggle.
- **Flashcards:** 3D flip cards, 2-way study direction (`term → meaning` / `meaning → term`), TTS/audio playback, keyboard shortcuts, and quick quiz mode.
- **Quizzes:** All 6 question types with group passages/audio, configurable practice check cap (`max_practice_checks`), persisted timer, seeded question/option shuffling, draft recovery, review mode, and "Ask Sensei" bookmarks.
- **Manual Submissions:** In-browser audio recording, compressed image upload with preview, and video link submission. Pre-populates previous text/video when a redo is requested.
- **Mistake Notebook (`/learn/mistakes`):** Interactive retry across all 6 question types with group context, 30-minute review cooldown after the first correct attempt, mastery after 2 consecutive correct answers, and classroom-scoped counts. Study streaks are tracked automatically via database triggers.

### Security & Data Isolation

- Row-Level Security (RLS) is enabled across application tables.
- Students cannot query `questions`, `question_groups`, or `class_sessions` directly. Access goes through `SECURITY DEFINER` RPCs (`get_student_quiz_questions`, `get_student_question_groups`, `check_practice_question`, `grade_and_submit_quiz`, `get_student_mistake_questions`, `review_mistake_question`, `get_student_class_sessions`).
- Answer keys and explanations are withheld until `are_assignment_answers_unlocked` passes.
- Locked modules are enforced both in RLS and in server-side RPCs via `can_student_access_assignment`.
- Storage policies scope `teacher-feedback-audio` reads to the owning student and allow teacher deletes on `submission-media`.

## Repository Layout

```text
src/
  app/          Next.js App Router pages (/studio, /learn, /join, /api, auth)
  components/   UI components (studio, learn, shared, auth, ui)
  lib/          Supabase clients, server actions, parsers, grader, utilities
  types/        Generated Supabase database types
  proxy.ts      Route protection proxy (Next.js 16)
scripts/        Security QA script and idempotent JLPT N4 demo seed SQL
docs/           Product specs, schema/RLS SQL, architecture, deployment guide
```

## Local Development

### Prerequisites

- Node.js 20+
- A Supabase project

### Setup

1. Copy `.env.example` to `.env.local` and configure:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `SUPABASE_SERVICE_ROLE_KEY` (server only)
   - `NEXT_PUBLIC_APP_URL` (e.g., `http://localhost:3000`)
2. Apply the database schema and RLS scripts in your Supabase project SQL editor:
   - `docs/05_DATABASE_SCHEMA_FULL.sql`
   - `docs/06_SUPABASE_RLS_AND_AUTH.sql`
   - Optional demo dataset: `scripts/seed-demo-n4.sql`
3. Install dependencies and start the dev server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Verification

```bash
npm run typecheck
npm run lint
npm run build
```

Run unit tests (Node native test runner):

```bash
node --test src/lib/parsers/furigana.test.ts src/lib/parsers/embed-url.test.ts src/lib/grading/auto-grader.test.ts src/lib/grading/mistake-engine.test.ts src/lib/utils/zalo-report.test.ts src/lib/storage/hygiene.test.ts src/lib/utils/quiz-helpers.test.ts src/lib/utils/flashcard-quiz.test.ts
```

Run end-to-end RLS and RPC security checks against the configured Supabase instance:

```bash
node scripts/security-qa.mjs
```

## Documentation

- [docs/README.md](./docs/README.md) — Spec and architecture index
- [docs/DEPLOYMENT_CHECKLIST.md](./docs/DEPLOYMENT_CHECKLIST.md) — Production deployment checklist
