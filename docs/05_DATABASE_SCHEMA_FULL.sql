-- ============================================================================
-- 05. MANABILMS — FULL POSTGRESQL DATABASE SCHEMA (SUPABASE READY)
-- ============================================================================
-- Phiên bản: v1.0 MVP Core + Extension Columns/Tables chuẩn bị cho v1.5 → v3.0
-- Hướng dẫn: Copy toàn bộ file này chạy trên Supabase SQL Editor (Migration 001),
--            sau đó chạy tiếp file 06_SUPABASE_RLS_AND_AUTH.sql (Migration 002).
-- ============================================================================

-- Bật các extension cần thiết
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 0. SHARED UTILITY FUNCTIONS & ENUMS
-- ============================================================================

-- Trigger function tự động cập nhật updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Các ENUM cốt lõi (giúp dữ liệu sạch và sinh TypeScript types chuẩn từ Supabase CLI)
DO $$ BEGIN
  CREATE TYPE public.workspace_role AS ENUM ('owner', 'ta');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.subject_type AS ENUM ('japanese', 'english', 'general');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.lesson_block_type AS ENUM ('slide_embed', 'video_url', 'richtext', 'pdf', 'audio');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.assignment_type AS ENUM ('quiz', 'manual_task', 'mock_exam');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.quiz_mode AS ENUM ('practice', 'homework', 'exam');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.question_type AS ENUM (
    'single_choice',
    'multi_choice',
    'true_false',
    'fill_blank',
    'ordering',
    'matching'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.enrollment_status AS ENUM ('pending', 'active', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.submission_status AS ENUM (
    'in_progress',
    'submitted',
    'graded',
    'redo_requested'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.flashcard_status AS ENUM ('learning', 'known');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================================
-- 1. IDENTITY & MULTI-TENANT WORKSPACES [v1.0 MVP]
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  default_portal TEXT NOT NULL DEFAULT 'learn' CHECK (default_portal IN ('studio', 'learn')),
  -- [v1.5] Gamification global/quick stats cache
  current_streak INT NOT NULL DEFAULT 0,
  longest_streak INT NOT NULL DEFAULT 0,
  last_study_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Tự động tạo profile khi user đăng ký qua Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(COALESCE(NEW.email, 'User'), '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Mỗi giáo viên sở hữu 1 Workspace riêng (Multi-tenant boundary)
CREATE TABLE IF NOT EXISTS public.workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  bio TEXT,
  default_subject public.subject_type NOT NULL DEFAULT 'japanese',
  -- Chứa preset skill_tags, logo_url, primary_color [v2.0 branding]
  branding_config_json JSONB NOT NULL DEFAULT '{"skill_tags": ["Kanji", "Từ vựng", "Ngữ pháp", "Đọc hiểu", "Nghe hiểu", "Kaiwa"]}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_workspaces_updated_at
  BEFORE UPDATE ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Thành viên Workspace (v1.0: owner; v2.0: mở rộng thêm 'ta')
CREATE TABLE IF NOT EXISTS public.workspace_members (
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.workspace_role NOT NULL DEFAULT 'owner',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_id, user_id)
);

-- Tự động thêm owner vào workspace_members khi tạo workspace
CREATE OR REPLACE FUNCTION public.handle_new_workspace()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'owner')
  ON CONFLICT (workspace_id, user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_workspace_created ON public.workspaces;
CREATE TRIGGER on_workspace_created
  AFTER INSERT ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_workspace();

-- ============================================================================
-- 2. CONTENT LIBRARY (GIÁO TRÌNH GỐC — TÁI SỬ DỤNG CHO NHIỀU LỚP) [v1.0 MVP]
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  description TEXT,
  cover_image_url TEXT,
  subject_type public.subject_type NOT NULL DEFAULT 'japanese',
  level_tag TEXT, -- VD: 'JLPT N4', 'JLPT N1', 'Lớp 10'
  -- Feature flags theo môn: { "enable_furigana": true, "enable_tts": true, "tts_lang": "ja-JP", "skill_tags": [...] }
  settings_json JSONB NOT NULL DEFAULT '{"enable_furigana": true, "enable_tts": true, "tts_lang": "ja-JP"}'::jsonb,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_courses_updated_at
  BEFORE UPDATE ON public.courses
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE IF NOT EXISTS public.modules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  description TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_modules_updated_at
  BEFORE UPDATE ON public.modules
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE IF NOT EXISTS public.lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  skill_tag TEXT, -- Tự do theo môn: 'Kanji', 'Ngữ pháp', 'Đọc hiểu', 'Nghe hiểu', 'Kaiwa', 'Đại số'...
  summary TEXT,
  estimated_minutes INT DEFAULT 15 CHECK (estimated_minutes >= 0),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_lessons_updated_at
  BEFORE UPDATE ON public.lessons
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Các khối nội dung xếp chồng linh hoạt trong 1 bài học (Slide Embed, Video URL, RichText, PDF, Audio)
CREATE TABLE IF NOT EXISTS public.lesson_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  type public.lesson_block_type NOT NULL,
  title TEXT,
  -- Schema chi tiết xem file 10_DATA_CONTRACTS_AND_JSON_SCHEMAS.ts
  content_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_lesson_blocks_updated_at
  BEFORE UPDATE ON public.lesson_blocks
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Bộ Flashcard gắn theo bài học
CREATE TABLE IF NOT EXISTS public.flashcard_decks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Từ vựng bài học',
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_flashcard_decks_updated_at
  BEFORE UPDATE ON public.flashcard_decks
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE IF NOT EXISTS public.flashcards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deck_id UUID NOT NULL REFERENCES public.flashcard_decks(id) ON DELETE CASCADE,
  front_text TEXT NOT NULL,         -- VD: 勉強
  reading_text TEXT,                -- VD: べんきょう
  han_viet TEXT,                    -- VD: MIỄN CƯỜNG (optional cho tiếng Nhật)
  back_meaning TEXT NOT NULL,       -- VD: Học tập
  example_sentence TEXT,            -- Hỗ trợ cú pháp Furigana [毎日](まいにち)...
  example_translation TEXT,
  audio_url TEXT,
  image_url TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Bài tập / Đề kiểm tra (gắn vào Lesson; hoặc course-level khi lesson_id IS NULL cho đề tổng hợp/thi thử)
CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  lesson_id UUID REFERENCES public.lessons(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  instructions TEXT,                -- Đề bài tổng quát (hỗ trợ Furigana)
  type public.assignment_type NOT NULL DEFAULT 'quiz',
  quiz_mode public.quiz_mode NOT NULL DEFAULT 'practice',
  max_score NUMERIC(6,2) NOT NULL DEFAULT 10.00 CHECK (max_score > 0),
  -- Config: { shuffle_questions, shuffle_options, time_limit_minutes, max_attempts, allowed_submission_types, rubric_text, sample_answer }
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_assignments_updated_at
  BEFORE UPDATE ON public.assignments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Nhóm câu hỏi theo ngữ cảnh (CỰC QUAN TRỌNG cho Đọc hiểu & Nghe hiểu: 1 đoạn văn/audio kèm 3-5 câu hỏi con)
CREATE TABLE IF NOT EXISTS public.question_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  title TEXT,                       -- VD: 'Bài đọc 1' hoặc 'Mondai 2 - Nghe hiểu'
  passage_text TEXT,                -- Đoạn văn đọc hiểu (hỗ trợ Furigana)
  audio_url TEXT,                   -- File MP3 nghe hiểu
  audio_transcript TEXT,            -- Lời thoại (chỉ hiện sau khi nộp bài)
  image_url TEXT,                   -- Tranh minh họa cho câu nghe hiểu
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Câu hỏi con trong Quiz
CREATE TABLE IF NOT EXISTS public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  group_id UUID REFERENCES public.question_groups(id) ON DELETE SET NULL,
  type public.question_type NOT NULL DEFAULT 'single_choice',
  prompt TEXT NOT NULL,             -- Nội dung câu hỏi (hỗ trợ Furigana)
  image_url TEXT,
  audio_url TEXT,
  -- Schema theo từng loại câu hỏi xem file 10_DATA_CONTRACTS_AND_JSON_SCHEMAS.ts
  options_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_answer_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  explanation TEXT,                 -- Lời giải chi tiết của giáo viên
  points NUMERIC(5,2) NOT NULL DEFAULT 1.00 CHECK (points > 0),
  knowledge_tags TEXT[] NOT NULL DEFAULT '{}', -- VD: {'Trợ từ', 'N4 Ngữ pháp'}
  -- [v3.0 Future Slot] Cache câu giải thích AI để tránh gọi API lặp lại
  ai_explanation_cache JSONB,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_questions_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- 3. CLASSROOM OPERATIONS (VẬN HÀNH LỚP HỌC THỰC TẾ) [v1.0 MVP]
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.classrooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 150), -- VD: 'N4 Tối T2-T4 (K05)'
  description TEXT,
  invite_code TEXT NOT NULL UNIQUE CHECK (char_length(invite_code) BETWEEN 4 AND 24),
  require_approval BOOLEAN NOT NULL DEFAULT TRUE, -- Duyệt tay sau khi thu học phí ngoài
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  start_date DATE,
  end_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_classrooms_updated_at
  BEFORE UPDATE ON public.classrooms
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Danh sách học sinh ghi danh vào lớp
CREATE TABLE IF NOT EXISTS public.enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status public.enrollment_status NOT NULL DEFAULT 'pending',
  teacher_note TEXT,                -- Ghi chú riêng của giáo viên về học sinh (không cho HS xem)
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_at TIMESTAMPTZ,
  UNIQUE (classroom_id, student_id)
);

-- Quy tắc mở khóa Module theo từng lớp (Drip Content)
CREATE TABLE IF NOT EXISTS public.classroom_module_rules (
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  module_id UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  is_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
  unlock_at TIMESTAMPTZ,            -- Tùy chọn tự mở theo ngày giờ
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (classroom_id, module_id)
);

-- Quy tắc hạn nộp & ẩn đáp án bài tập theo từng lớp
CREATE TABLE IF NOT EXISTS public.classroom_assignment_deadlines (
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  due_at TIMESTAMPTZ,
  show_answers_after_due BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (classroom_id, assignment_id)
);

-- Nhật ký buổi học & Điểm danh nhanh (Class Session Log)
CREATE TABLE IF NOT EXISTS public.class_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  session_number INT,
  session_date DATE NOT NULL DEFAULT CURRENT_DATE,
  title TEXT NOT NULL,              -- VD: 'Buổi 6: Ngữ pháp Bài 15 & Luyện nghe'
  summary TEXT,                     -- Tóm tắt nội dung đã dạy & dặn dò
  linked_lesson_ids UUID[] NOT NULL DEFAULT '{}',
  linked_assignment_ids UUID[] NOT NULL DEFAULT '{}',
  -- Map { "<student_id>": { "status": "present"|"late"|"absent_excused"|"absent", "note": "" } }
  attendance_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_class_sessions_updated_at
  BEFORE UPDATE ON public.class_sessions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- 4. LEARNING, SUBMISSIONS & MISTAKE ENGINE [v1.0 MVP]
-- ============================================================================

-- Tiến độ hoàn thành từng bài học của học sinh trong lớp
CREATE TABLE IF NOT EXISTS public.lesson_progress (
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (classroom_id, lesson_id, student_id)
);

-- Ghi chú cá nhân của học sinh gắn vào từng bài giảng
CREATE TABLE IF NOT EXISTS public.lesson_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (classroom_id, lesson_id, student_id)
);

CREATE TRIGGER trg_lesson_notes_updated_at
  BEFORE UPDATE ON public.lesson_notes
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Bài nộp của học sinh (Dùng chung cho cả Auto-graded Quiz & Manual Speaking/Writing Task)
CREATE TABLE IF NOT EXISTS public.submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attempt_number INT NOT NULL DEFAULT 1 CHECK (attempt_number >= 1),
  status public.submission_status NOT NULL DEFAULT 'in_progress',

  -- Điểm số (Snapshot chống lệch khi đề gốc thay đổi)
  score NUMERIC(6,2),
  max_score NUMERIC(6,2),

  -- Payload cho Quiz: { "<question_id>": <answer> } và kết quả chấm chi tiết
  answers_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  graded_details_json JSONB NOT NULL DEFAULT '[]'::jsonb,

  -- Payload cho Manual Task (Nói Kaiwa / Viết): { text, video_url, audio_url, image_urls[] }
  manual_payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,

  -- Phản hồi từ Giáo viên (cho Manual Task hoặc nhận xét thêm)
  graded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  teacher_feedback_text TEXT,
  teacher_feedback_audio_url TEXT,
  media_expires_at TIMESTAMPTZ,     -- Hỗ trợ dọn dẹp Storage sau 90 ngày

  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  graded_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (classroom_id, assignment_id, student_id, attempt_number)
);

CREATE TRIGGER trg_submissions_updated_at
  BEFORE UPDATE ON public.submissions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Sổ tay Lỗi sai Thông minh (Smart Mistake Loop: đúng 2 lần liên tiếp -> is_mastered = true)
CREATE TABLE IF NOT EXISTS public.student_mistakes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  wrong_count INT NOT NULL DEFAULT 1 CHECK (wrong_count >= 1),
  consecutive_correct INT NOT NULL DEFAULT 0 CHECK (consecutive_correct >= 0),
  is_mastered BOOLEAN NOT NULL DEFAULT FALSE,
  last_wrong_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_reviewed_at TIMESTAMPTZ,
  UNIQUE (classroom_id, student_id, question_id)
);

-- Câu hỏi học sinh gắn cờ "Phân vân / Cần hỏi Sensei"
CREATE TABLE IF NOT EXISTS public.student_bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  note_for_teacher TEXT,            -- VD: "Em chưa hiểu sao không dùng に ở đây"
  is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (classroom_id, student_id, question_id)
);

-- Tiến độ Flashcard (v1.0: learning/known; v1.5: mở rộng sẵn cột SRS 5 cấp độ)
CREATE TABLE IF NOT EXISTS public.flashcard_progress (
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  flashcard_id UUID NOT NULL REFERENCES public.flashcards(id) ON DELETE CASCADE,
  status public.flashcard_status NOT NULL DEFAULT 'learning',
  -- [v1.5 SRS Extension Columns - sẵn sàng không cần alter bảng lớn]
  srs_level INT NOT NULL DEFAULT 0 CHECK (srs_level BETWEEN 0 AND 5),
  ease_factor NUMERIC(4,2) NOT NULL DEFAULT 2.50,
  interval_days INT NOT NULL DEFAULT 0,
  next_review_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (student_id, flashcard_id)
);

-- ============================================================================
-- 5. FUTURE VISION TABLES (CHƯA DÙNG UI Ở v1.0 — TẠO SẴN HOẶC CHẠY Ở PHASE 2/3)
-- ============================================================================

-- [v1.5] Gamification theo từng lớp học (tránh áp lực so sánh đại trà)
CREATE TABLE IF NOT EXISTS public.classroom_gamification (
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  weekly_xp INT NOT NULL DEFAULT 0,
  total_xp INT NOT NULL DEFAULT 0,
  streak_freezes INT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (classroom_id, student_id)
);

-- [v2.0] Quản lý học phí & đối soát VietQR tự động
CREATE TABLE IF NOT EXISTS public.tuition_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,              -- VD: 'Học phí tháng 01/2027'
  amount_vnd INT NOT NULL CHECK (amount_vnd > 0),
  transfer_code TEXT NOT NULL UNIQUE, -- Mã nội dung chuyển khoản đối soát
  status TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'paid', 'cancelled')),
  due_date DATE,
  paid_at TIMESTAMPTZ,
  webhook_payload_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- [v2.0] Link xem báo cáo chỉ đọc cho Phụ huynh (bảo vệ bằng token + PIN hash)
CREATE TABLE IF NOT EXISTS public.parent_access_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  access_token TEXT NOT NULL UNIQUE,
  pin_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 6. PERFORMANCE INDEXES (TỐI ƯU TRUY VẤN MULTI-TENANT & ANALYTICS)
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_workspaces_owner ON public.workspaces(owner_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_user ON public.workspace_members(user_id);

CREATE INDEX IF NOT EXISTS idx_courses_workspace ON public.courses(workspace_id) WHERE is_archived = FALSE;
CREATE INDEX IF NOT EXISTS idx_modules_course_order ON public.modules(course_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_lessons_module_order ON public.lessons(module_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_lesson_blocks_lesson_order ON public.lesson_blocks(lesson_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_flashcards_deck_order ON public.flashcards(deck_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_assignments_course ON public.assignments(course_id);
CREATE INDEX IF NOT EXISTS idx_assignments_lesson ON public.assignments(lesson_id);
CREATE INDEX IF NOT EXISTS idx_question_groups_assignment ON public.question_groups(assignment_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_questions_assignment_order ON public.questions(assignment_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_questions_tags_gin ON public.questions USING GIN (knowledge_tags);

CREATE INDEX IF NOT EXISTS idx_classrooms_workspace ON public.classrooms(workspace_id);
CREATE INDEX IF NOT EXISTS idx_classrooms_course ON public.classrooms(course_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_student ON public.enrollments(student_id, status);
CREATE INDEX IF NOT EXISTS idx_enrollments_classroom_status ON public.enrollments(classroom_id, status);

-- Index nóng cho Grading Queue (hàng đợi bài chờ chấm) & Progress Matrix
CREATE INDEX IF NOT EXISTS idx_submissions_grading_queue
  ON public.submissions(classroom_id, status, submitted_at)
  WHERE status = 'submitted';
CREATE INDEX IF NOT EXISTS idx_submissions_student_assignment
  ON public.submissions(classroom_id, student_id, assignment_id);

-- Index nóng cho Smart Mistake Loop & Weak Topic Practice
CREATE INDEX IF NOT EXISTS idx_student_mistakes_active
  ON public.student_mistakes(student_id, classroom_id, last_wrong_at DESC)
  WHERE is_mastered = FALSE;
CREATE INDEX IF NOT EXISTS idx_student_mistakes_question
  ON public.student_mistakes(classroom_id, question_id);
CREATE INDEX IF NOT EXISTS idx_student_bookmarks_unresolved
  ON public.student_bookmarks(classroom_id, is_resolved)
  WHERE is_resolved = FALSE;
CREATE INDEX IF NOT EXISTS idx_flashcard_progress_srs
  ON public.flashcard_progress(student_id, next_review_at)
  WHERE next_review_at IS NOT NULL;

-- ============================================================================
-- 7. CORE SQL RPC FUNCTIONS (ATOMIC OPERATIONS)
-- ============================================================================

-- Hàm nhân bản toàn bộ Khóa học (Course -> Modules -> Lessons -> Blocks -> Flashcards -> Assignments -> Groups -> Questions)
-- Chỉ owner/member của workspace mới được gọi (kiểm tra quyền chặt chẽ bên trong hàm)
CREATE OR REPLACE FUNCTION public.clone_course(
  p_source_course_id UUID,
  p_new_title TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_workspace_id UUID;
  v_new_course_id UUID;
  v_mod RECORD;
  v_new_mod_id UUID;
  v_les RECORD;
  v_new_les_id UUID;
  v_deck RECORD;
  v_new_deck_id UUID;
  v_asg RECORD;
  v_new_asg_id UUID;
  v_grp RECORD;
  v_new_grp_id UUID;
  v_group_map JSONB := '{}'::jsonb;
BEGIN
  -- 1. Xác thực quyền sở hữu workspace
  SELECT workspace_id INTO v_workspace_id
  FROM public.courses
  WHERE id = p_source_course_id;

  IF v_workspace_id IS NULL THEN
    RAISE EXCEPTION 'Course not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = v_workspace_id AND user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Unauthorized: You do not belong to this workspace';
  END IF;

  -- 2. Clone Course
  INSERT INTO public.courses (workspace_id, title, description, cover_image_url, subject_type, level_tag, settings_json)
  SELECT workspace_id, p_new_title, description, cover_image_url, subject_type, level_tag, settings_json
  FROM public.courses WHERE id = p_source_course_id
  RETURNING id INTO v_new_course_id;

  -- 3. Clone Modules & Lessons
  FOR v_mod IN SELECT * FROM public.modules WHERE course_id = p_source_course_id ORDER BY sort_order LOOP
    INSERT INTO public.modules (course_id, title, description, sort_order)
    VALUES (v_new_course_id, v_mod.title, v_mod.description, v_mod.sort_order)
    RETURNING id INTO v_new_mod_id;

    FOR v_les IN SELECT * FROM public.lessons WHERE module_id = v_mod.id ORDER BY sort_order LOOP
      INSERT INTO public.lessons (module_id, title, skill_tag, summary, estimated_minutes, sort_order)
      VALUES (v_new_mod_id, v_les.title, v_les.skill_tag, v_les.summary, v_les.estimated_minutes, v_les.sort_order)
      RETURNING id INTO v_new_les_id;

      -- Clone Lesson Blocks
      INSERT INTO public.lesson_blocks (lesson_id, type, title, content_json, sort_order)
      SELECT v_new_les_id, type, title, content_json, sort_order
      FROM public.lesson_blocks WHERE lesson_id = v_les.id;

      -- Clone Flashcard Decks & Cards
      FOR v_deck IN SELECT * FROM public.flashcard_decks WHERE lesson_id = v_les.id LOOP
        INSERT INTO public.flashcard_decks (lesson_id, title, description)
        VALUES (v_new_les_id, v_deck.title, v_deck.description)
        RETURNING id INTO v_new_deck_id;

        INSERT INTO public.flashcards (deck_id, front_text, reading_text, han_viet, back_meaning, example_sentence, example_translation, audio_url, image_url, sort_order)
        SELECT v_new_deck_id, front_text, reading_text, han_viet, back_meaning, example_sentence, example_translation, audio_url, image_url, sort_order
        FROM public.flashcards WHERE deck_id = v_deck.id;
      END LOOP;

      -- Clone Lesson-level Assignments
      FOR v_asg IN SELECT * FROM public.assignments WHERE lesson_id = v_les.id ORDER BY sort_order LOOP
        INSERT INTO public.assignments (course_id, lesson_id, title, instructions, type, quiz_mode, max_score, config_json, sort_order)
        VALUES (v_new_course_id, v_new_les_id, v_asg.title, v_asg.instructions, v_asg.type, v_asg.quiz_mode, v_asg.max_score, v_asg.config_json, v_asg.sort_order)
        RETURNING id INTO v_new_asg_id;

        v_group_map := '{}'::jsonb;
        FOR v_grp IN SELECT * FROM public.question_groups WHERE assignment_id = v_asg.id ORDER BY sort_order LOOP
          INSERT INTO public.question_groups (assignment_id, title, passage_text, audio_url, audio_transcript, image_url, sort_order)
          VALUES (v_new_asg_id, v_grp.title, v_grp.passage_text, v_grp.audio_url, v_grp.audio_transcript, v_grp.image_url, v_grp.sort_order)
          RETURNING id INTO v_new_grp_id;

          v_group_map := v_group_map || jsonb_build_object(v_grp.id::text, v_new_grp_id::text);
        END LOOP;

        INSERT INTO public.questions (assignment_id, group_id, type, prompt, image_url, audio_url, options_json, correct_answer_json, explanation, points, knowledge_tags, sort_order)
        SELECT
          v_new_asg_id,
          CASE WHEN group_id IS NOT NULL THEN (v_group_map->>group_id::text)::uuid ELSE NULL END,
          type, prompt, image_url, audio_url, options_json, correct_answer_json, explanation, points, knowledge_tags, sort_order
        FROM public.questions WHERE assignment_id = v_asg.id;
      END LOOP;
    END LOOP;
  END LOOP;

  RETURN v_new_course_id;
END;
$$;
