-- ============================================================================
-- MIGRATION 012: ADMIN COMMAND CENTER, MASCOT XP LEDGER & LESSON LIVE CHAT
-- ============================================================================
-- Chạy file này trong Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)
-- sau Migration 011. An toàn để chạy lại nhiều lần (Idempotent).
-- ============================================================================

-- 1. Mở rộng `profiles` cho quản lý khóa tài khoản + hệ thống XP & 6 linh vật pixel
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_suspended boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS suspended_reason text,
  ADD COLUMN IF NOT EXISTS suspended_at timestamptz,
  ADD COLUMN IF NOT EXISTS xp_total integer NOT NULL DEFAULT 0 CHECK (xp_total >= 0),
  ADD COLUMN IF NOT EXISTS selected_pet_id text NOT NULL DEFAULT 'mochi'
    CHECK (selected_pet_id IN ('mochi', 'kitsune', 'koro', 'hoot', 'bao', 'sora'));

-- Trigger bảo vệ các cột nhạy cảm trên `profiles` khỏi tự sửa từ phía client
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Cho phép dịch vụ/SQL Editor (auth.uid() IS NULL) hoặc RPC nội bộ (current_setting) cập nhật
  IF auth.uid() IS NULL OR current_setting('manabi.bypass_profile_guard', true) = '1' THEN
    RETURN NEW;
  END IF;

  IF NEW.is_platform_admin IS DISTINCT FROM OLD.is_platform_admin THEN
    RAISE EXCEPTION 'FORBIDDEN_ADMIN_FLAG_UPDATE';
  END IF;

  IF NEW.is_suspended IS DISTINCT FROM OLD.is_suspended
     OR NEW.suspended_reason IS DISTINCT FROM OLD.suspended_reason
     OR NEW.suspended_at IS DISTINCT FROM OLD.suspended_at THEN
    RAISE EXCEPTION 'FORBIDDEN_SUSPENSION_UPDATE';
  END IF;

  IF NEW.xp_total IS DISTINCT FROM OLD.xp_total THEN
    RAISE EXCEPTION 'FORBIDDEN_XP_DIRECT_UPDATE';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_sensitive_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_sensitive_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_sensitive_columns();

-- Cho phép Platform Admin đọc toàn bộ hồ sơ, workspace, khóa học, lớp học, ghi danh & bài nộp để vận hành Dashboard
DROP POLICY IF EXISTS "profiles_select_admin" ON public.profiles;
CREATE POLICY "profiles_select_admin"
  ON public.profiles FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "workspaces_select_admin" ON public.workspaces;
CREATE POLICY "workspaces_select_admin"
  ON public.workspaces FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "courses_select_admin" ON public.courses;
CREATE POLICY "courses_select_admin"
  ON public.courses FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "classrooms_select_admin" ON public.classrooms;
CREATE POLICY "classrooms_select_admin"
  ON public.classrooms FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "enrollments_select_admin" ON public.enrollments;
CREATE POLICY "enrollments_select_admin"
  ON public.enrollments FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "submissions_select_admin" ON public.submissions;
CREATE POLICY "submissions_select_admin"
  ON public.submissions FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "lesson_progress_select_admin" ON public.lesson_progress;
CREATE POLICY "lesson_progress_select_admin"
  ON public.lesson_progress FOR SELECT TO authenticated
  USING (public.is_platform_admin());

-- ============================================================================
-- 2. Bảng Nhật ký Hoạt động Quản trị (`admin_audit_logs`)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (char_length(trim(action)) BETWEEN 2 AND 80),
  target_type text NOT NULL CHECK (char_length(trim(target_type)) BETWEEN 2 AND 40),
  target_id text,
  summary text NOT NULL CHECK (char_length(trim(summary)) BETWEEN 2 AND 400),
  metadata_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at
  ON public.admin_audit_logs (created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_audit_logs_select_admin" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_logs_select_admin"
  ON public.admin_audit_logs FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "admin_audit_logs_insert_admin" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_logs_insert_admin"
  ON public.admin_audit_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_platform_admin());

-- ============================================================================
-- 3. Admin RPCs bảo mật (Chặn tự khóa / tự hạ quyền + tự động ghi Audit Log)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_set_user_role(
  p_target_user_id uuid,
  p_is_admin boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_target_email text;
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  IF p_target_user_id = v_actor AND p_is_admin = false THEN
    RAISE EXCEPTION 'CANNOT_SELF_DEMOTE';
  END IF;

  SELECT email INTO v_target_email
  FROM public.profiles
  WHERE id = p_target_user_id;

  IF v_target_email IS NULL THEN
    RAISE EXCEPTION 'USER_NOT_FOUND';
  END IF;

  PERFORM set_config('manabi.bypass_profile_guard', '1', true);

  UPDATE public.profiles
  SET is_platform_admin = p_is_admin
  WHERE id = p_target_user_id;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    CASE WHEN p_is_admin THEN 'grant_admin' ELSE 'revoke_admin' END,
    'profile',
    p_target_user_id::text,
    CASE
      WHEN p_is_admin THEN 'Cấp quyền Quản trị viên cho ' || v_target_email
      ELSE 'Thu hồi quyền Quản trị viên của ' || v_target_email
    END,
    jsonb_build_object('email', v_target_email, 'is_platform_admin', p_is_admin)
  );

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_user_suspended(
  p_target_user_id uuid,
  p_is_suspended boolean,
  p_reason text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_target_email text;
  v_clean_reason text := NULLIF(trim(COALESCE(p_reason, '')), '');
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  IF p_target_user_id = v_actor AND p_is_suspended = true THEN
    RAISE EXCEPTION 'CANNOT_SELF_SUSPEND';
  END IF;

  SELECT email INTO v_target_email
  FROM public.profiles
  WHERE id = p_target_user_id;

  IF v_target_email IS NULL THEN
    RAISE EXCEPTION 'USER_NOT_FOUND';
  END IF;

  PERFORM set_config('manabi.bypass_profile_guard', '1', true);

  UPDATE public.profiles
  SET
    is_suspended = p_is_suspended,
    suspended_reason = CASE WHEN p_is_suspended THEN v_clean_reason ELSE NULL END,
    suspended_at = CASE WHEN p_is_suspended THEN now() ELSE NULL END
  WHERE id = p_target_user_id;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    CASE WHEN p_is_suspended THEN 'suspend_user' ELSE 'unsuspend_user' END,
    'profile',
    p_target_user_id::text,
    CASE
      WHEN p_is_suspended THEN 'Tạm khóa tài khoản ' || v_target_email
      ELSE 'Mở khóa tài khoản ' || v_target_email
    END,
    jsonb_build_object('email', v_target_email, 'reason', v_clean_reason)
  );

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_classroom_active(
  p_classroom_id uuid,
  p_is_active boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_name text;
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT name INTO v_name
  FROM public.classrooms
  WHERE id = p_classroom_id;

  IF v_name IS NULL THEN
    RAISE EXCEPTION 'CLASSROOM_NOT_FOUND';
  END IF;

  UPDATE public.classrooms
  SET is_active = p_is_active
  WHERE id = p_classroom_id;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    CASE WHEN p_is_active THEN 'activate_classroom' ELSE 'deactivate_classroom' END,
    'classroom',
    p_classroom_id::text,
    CASE
      WHEN p_is_active THEN 'Mở lại hoạt động lớp học "' || v_name || '"'
      ELSE 'Tạm đóng lớp học "' || v_name || '"'
    END,
    jsonb_build_object('classroom_name', v_name, 'is_active', p_is_active)
  );

  RETURN true;
END;
$$;

-- ============================================================================
-- 4. Hệ thống Sổ cái XP & Kỷ lục Mini-Game (`student_xp_events`)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.student_xp_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  source text NOT NULL CHECK (
    source IN (
      'lesson_complete',
      'submission',
      'pomodoro',
      'flashcards',
      'discussion',
      'daily_streak',
      'daily_quest',
      'minigame_defense',
      'minigame_boss',
      'minigame_link'
    )
  ),
  xp_delta integer NOT NULL CHECK (xp_delta >= 0 AND xp_delta <= 150),
  dedupe_key text,
  score integer NOT NULL DEFAULT 0 CHECK (score >= 0),
  metadata_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_xp_events_user_created
  ON public.student_xp_events (user_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_student_xp_events_user_dedupe
  ON public.student_xp_events (user_id, dedupe_key)
  WHERE dedupe_key IS NOT NULL;

ALTER TABLE public.student_xp_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_xp_events_select_own_or_admin" ON public.student_xp_events;
CREATE POLICY "student_xp_events_select_own_or_admin"
  ON public.student_xp_events FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_platform_admin());

-- RPC cộng XP minh bạch + chống cộng trùng + trần 180 XP/ngày cho Mini-Game
CREATE OR REPLACE FUNCTION public.award_student_xp(
  p_source text,
  p_xp_delta integer,
  p_dedupe_key text DEFAULT NULL,
  p_score integer DEFAULT 0,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS TABLE (
  awarded_xp integer,
  new_xp_total integer,
  daily_game_xp_used integer,
  capped boolean,
  duplicate boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_requested integer := GREATEST(0, LEAST(COALESCE(p_xp_delta, 0), 120));
  v_is_game boolean := p_source LIKE 'minigame_%';
  v_game_xp_today integer := 0;
  v_final_xp integer := v_requested;
  v_capped boolean := false;
  v_clean_dedupe text := NULLIF(trim(COALESCE(p_dedupe_key, '')), '');
  v_current_total integer := 0;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  -- Kiểm tra khóa chống cộng trùng
  IF v_clean_dedupe IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.student_xp_events
      WHERE user_id = v_user AND dedupe_key = v_clean_dedupe
    ) THEN
      SELECT xp_total INTO v_current_total FROM public.profiles WHERE id = v_user;
      SELECT COALESCE(SUM(xp_delta), 0)::integer INTO v_game_xp_today
      FROM public.student_xp_events
      WHERE user_id = v_user
        AND source LIKE 'minigame_%'
        AND created_at >= date_trunc('day', now() AT TIME ZONE 'UTC');

      RETURN QUERY SELECT 0, COALESCE(v_current_total, 0), v_game_xp_today, false, true;
      RETURN;
    END IF;
  END IF;

  -- Kiểm tra trần 180 XP/ngày đối với nguồn Mini-Game
  SELECT COALESCE(SUM(xp_delta), 0)::integer INTO v_game_xp_today
  FROM public.student_xp_events
  WHERE user_id = v_user
    AND source LIKE 'minigame_%'
    AND created_at >= date_trunc('day', now() AT TIME ZONE 'UTC');

  IF v_is_game THEN
    IF v_game_xp_today >= 180 THEN
      v_final_xp := 0;
      v_capped := true;
    ELSIF v_game_xp_today + v_requested > 180 THEN
      v_final_xp := 180 - v_game_xp_today;
      v_capped := true;
    END IF;
  END IF;

  INSERT INTO public.student_xp_events (user_id, source, xp_delta, dedupe_key, score, metadata_json)
  VALUES (v_user, p_source, v_final_xp, v_clean_dedupe, GREATEST(0, COALESCE(p_score, 0)), COALESCE(p_metadata, '{}'::jsonb));

  PERFORM set_config('manabi.bypass_profile_guard', '1', true);

  UPDATE public.profiles
  SET xp_total = xp_total + v_final_xp
  WHERE id = v_user
  RETURNING xp_total INTO v_current_total;

  IF v_is_game THEN
    v_game_xp_today := v_game_xp_today + v_final_xp;
  END IF;

  RETURN QUERY SELECT v_final_xp, COALESCE(v_current_total, 0), v_game_xp_today, v_capped, false;
END;
$$;

-- ============================================================================
-- 5. Khung Thảo luận Trực tiếp Theo Bài học (`classroom_lesson_messages`)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.classroom_lesson_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_role text NOT NULL CHECK (author_role IN ('teacher', 'student')),
  parent_id uuid REFERENCES public.classroom_lesson_messages(id) ON DELETE SET NULL,
  content text NOT NULL CHECK (char_length(trim(content)) BETWEEN 1 AND 2000),
  mentioned_user_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  is_pinned boolean NOT NULL DEFAULT false,
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_classroom_lesson_messages_room
  ON public.classroom_lesson_messages (classroom_id, lesson_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_classroom_lesson_messages_pinned
  ON public.classroom_lesson_messages (classroom_id, lesson_id)
  WHERE is_pinned = true AND is_deleted = false;

DROP TRIGGER IF EXISTS set_classroom_lesson_messages_updated_at ON public.classroom_lesson_messages;
CREATE TRIGGER set_classroom_lesson_messages_updated_at
  BEFORE UPDATE ON public.classroom_lesson_messages
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.classroom_lesson_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lesson_chat_select_class_members" ON public.classroom_lesson_messages;
CREATE POLICY "lesson_chat_select_class_members"
  ON public.classroom_lesson_messages FOR SELECT TO authenticated
  USING (
    public.is_active_student(classroom_id)
    OR public.is_classroom_teacher(classroom_id)
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS "lesson_chat_insert_class_members" ON public.classroom_lesson_messages;
CREATE POLICY "lesson_chat_insert_class_members"
  ON public.classroom_lesson_messages FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND (
      (author_role = 'teacher' AND public.is_classroom_teacher(classroom_id))
      OR (author_role = 'student' AND public.is_active_student(classroom_id))
    )
  );

DROP POLICY IF EXISTS "lesson_chat_update_author_or_teacher" ON public.classroom_lesson_messages;
CREATE POLICY "lesson_chat_update_author_or_teacher"
  ON public.classroom_lesson_messages FOR UPDATE TO authenticated
  USING (
    author_id = auth.uid()
    OR public.is_classroom_teacher(classroom_id)
    OR public.is_platform_admin()
  )
  WITH CHECK (
    (author_id = auth.uid() AND is_pinned = false)
    OR public.is_classroom_teacher(classroom_id)
    OR public.is_platform_admin()
  );

-- RPC trả danh sách thành viên cùng lớp cho @mention (tuyệt đối không lộ email)
CREATE OR REPLACE FUNCTION public.get_classroom_mentionable_members(
  p_classroom_id uuid
)
RETURNS TABLE (
  user_id uuid,
  display_name text,
  role text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_workspace_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  IF NOT (
    public.is_active_student(p_classroom_id)
    OR public.is_classroom_teacher(p_classroom_id)
    OR public.is_platform_admin()
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT workspace_id INTO v_workspace_id
  FROM public.classrooms
  WHERE id = p_classroom_id;

  RETURN QUERY
  SELECT
    p.id AS user_id,
    COALESCE(NULLIF(trim(p.full_name), ''), split_part(p.email, '@', 1), 'Giáo viên') AS display_name,
    'teacher'::text AS role
  FROM public.workspace_members wm
  JOIN public.profiles p ON p.id = wm.user_id
  WHERE wm.workspace_id = v_workspace_id

  UNION

  SELECT
    p.id AS user_id,
    COALESCE(NULLIF(trim(p.full_name), ''), split_part(p.email, '@', 1), 'Học viên') AS display_name,
    'student'::text AS role
  FROM public.enrollments e
  JOIN public.profiles p ON p.id = e.student_id
  WHERE e.classroom_id = p_classroom_id
    AND e.status = 'active';
END;
$$;

-- Kích hoạt Supabase Realtime cho bảng thảo luận bài học (an toàn nếu đã thêm trước đó)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'classroom_lesson_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.classroom_lesson_messages;
  END IF;
END
$$;
