-- ============================================================================
-- 06. MANABILMS — SUPABASE ROW LEVEL SECURITY (RLS) & STORAGE POLICIES
-- ============================================================================
-- Nguyên tắc bảo mật:
--   1. Bật RLS trên 100% bảng nghiệp vụ (Zero Trust by default).
--   2. Sử dụng SECURITY DEFINER helper functions với SET search_path = public
--      để tránh infinite recursion khi kiểm tra quyền đa bảng.
--   3. Cô lập hoàn toàn dữ liệu giữa các Workspace (Multi-tenant Isolation).
--   4. Chống lộ đáp án (Anti-Leak): Học sinh KHÔNG đọc trực tiếp cột
--      correct_answer_json khi chưa được phép — sử dụng RPC/Server filtering.
-- ============================================================================

-- ============================================================================
-- 1. SECURITY DEFINER HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_workspace_member(p_workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = p_workspace_id
      AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_workspace_owner(p_workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = p_workspace_id
      AND user_id = auth.uid()
      AND role = 'owner'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_classroom_teacher(p_classroom_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.classrooms c
    JOIN public.workspace_members wm ON wm.workspace_id = c.workspace_id
    WHERE c.id = p_classroom_id
      AND wm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_student(p_classroom_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.enrollments
    WHERE classroom_id = p_classroom_id
      AND student_id = auth.uid()
      AND status = 'active'
  );
$$;

-- Kiểm tra học sinh có đang học ít nhất 1 lớp active dùng course này không
CREATE OR REPLACE FUNCTION public.is_enrolled_in_course(p_course_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.enrollments e
    JOIN public.classrooms c ON c.id = e.classroom_id
    WHERE c.course_id = p_course_id
      AND e.student_id = auth.uid()
      AND e.status = 'active'
      AND c.is_active = TRUE
  );
$$;

-- Kiểm tra học sinh có được phép xem nội dung của 1 module cụ thể (đã unlock ở ít nhất 1 lớp của HS)
CREATE OR REPLACE FUNCTION public.can_student_access_module(p_module_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.enrollments e
    JOIN public.classrooms c ON c.id = e.classroom_id
    JOIN public.modules m ON m.course_id = c.course_id
    JOIN public.classroom_module_rules cmr
      ON cmr.classroom_id = c.id AND cmr.module_id = m.id
    WHERE m.id = p_module_id
      AND e.student_id = auth.uid()
      AND e.status = 'active'
      AND c.is_active = TRUE
      AND (cmr.is_unlocked = TRUE OR (cmr.unlock_at IS NOT NULL AND cmr.unlock_at <= NOW()))
  );
$$;

-- ============================================================================
-- 2. ENABLE RLS ON ALL TABLES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcard_decks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_module_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_assignment_deadlines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_mistakes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcard_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_gamification ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tuition_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_access_links ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. POLICIES: IDENTITY & WORKSPACES
-- ============================================================================

-- PROFILES: Tự xem/sửa profile mình; Giáo viên xem được profile học sinh trong lớp mình
CREATE POLICY "profiles_select_self_or_teacher" ON public.profiles
  FOR SELECT USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.enrollments e
      JOIN public.classrooms c ON c.id = e.classroom_id
      JOIN public.workspace_members wm ON wm.workspace_id = c.workspace_id
      WHERE e.student_id = public.profiles.id
        AND wm.user_id = auth.uid()
    )
    OR EXISTS (
      -- Học sinh xem tên/avatar giáo viên lớp mình đang học
      SELECT 1
      FROM public.enrollments e
      JOIN public.classrooms c ON c.id = e.classroom_id
      JOIN public.workspaces w ON w.id = c.workspace_id
      WHERE w.owner_id = public.profiles.id
        AND e.student_id = auth.uid()
    )
  );

CREATE POLICY "profiles_update_self" ON public.profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- WORKSPACES: Thành viên xem; user đã đăng nhập được tạo workspace; chỉ owner sửa/xóa
CREATE POLICY "workspaces_select_member_or_student" ON public.workspaces
  FOR SELECT USING (
    owner_id = (SELECT auth.uid())
    OR public.is_workspace_member(id)
    OR EXISTS (
      SELECT 1 FROM public.classrooms c
      JOIN public.enrollments e ON e.classroom_id = c.id
      WHERE c.workspace_id = public.workspaces.id
        AND e.student_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "workspaces_insert_auth" ON public.workspaces
  FOR INSERT WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY "workspaces_update_owner" ON public.workspaces
  FOR UPDATE USING (public.is_workspace_owner(id))
  WITH CHECK (public.is_workspace_owner(id));

CREATE POLICY "workspaces_delete_owner" ON public.workspaces
  FOR DELETE USING (public.is_workspace_owner(id));

-- WORKSPACE_MEMBERS
CREATE POLICY "workspace_members_select" ON public.workspace_members
  FOR SELECT USING (public.is_workspace_member(workspace_id));

CREATE POLICY "workspace_members_manage_owner" ON public.workspace_members
  FOR ALL USING (public.is_workspace_owner(workspace_id))
  WITH CHECK (public.is_workspace_owner(workspace_id));

-- ============================================================================
-- 4. POLICIES: CONTENT LIBRARY (COURSES -> QUESTIONS)
-- ============================================================================

-- COURSES
CREATE POLICY "courses_select" ON public.courses
  FOR SELECT USING (
    public.is_workspace_member(workspace_id)
    OR public.is_enrolled_in_course(id)
  );

CREATE POLICY "courses_write_teacher" ON public.courses
  FOR ALL USING (public.is_workspace_owner(workspace_id))
  WITH CHECK (public.is_workspace_owner(workspace_id));

-- MODULES (Học sinh thấy danh sách tên module trong khóa học để hiển thị Accordion khóa/mở)
CREATE POLICY "modules_select" ON public.modules
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND public.is_workspace_member(c.workspace_id))
    OR public.is_enrolled_in_course(course_id)
  );

CREATE POLICY "modules_write_teacher" ON public.modules
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND public.is_workspace_owner(c.workspace_id))
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND public.is_workspace_owner(c.workspace_id))
  );

-- LESSONS (Học sinh thấy tên bài học trên Accordion; nội dung chi tiết khóa ở lesson_blocks)
CREATE POLICY "lessons_select" ON public.lessons
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.modules m
      JOIN public.courses c ON c.id = m.course_id
      WHERE m.id = module_id AND (public.is_workspace_member(c.workspace_id) OR public.is_enrolled_in_course(c.id))
    )
  );

CREATE POLICY "lessons_write_teacher" ON public.lessons
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.modules m
      JOIN public.courses c ON c.id = m.course_id
      WHERE m.id = module_id AND public.is_workspace_owner(c.workspace_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.modules m
      JOIN public.courses c ON c.id = m.course_id
      WHERE m.id = module_id AND public.is_workspace_owner(c.workspace_id)
    )
  );

-- LESSON_BLOCKS (Chỉ học sinh có module ĐÃ UNLOCK mới đọc được slide/video/pdf/text)
CREATE POLICY "lesson_blocks_select" ON public.lesson_blocks
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.lessons l
      JOIN public.modules m ON m.id = l.module_id
      JOIN public.courses c ON c.id = m.course_id
      WHERE l.id = lesson_id
        AND (public.is_workspace_member(c.workspace_id) OR public.can_student_access_module(m.id))
    )
  );

CREATE POLICY "lesson_blocks_write_teacher" ON public.lesson_blocks
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.lessons l
      JOIN public.modules m ON m.id = l.module_id
      JOIN public.courses c ON c.id = m.course_id
      WHERE l.id = lesson_id AND public.is_workspace_owner(c.workspace_id)
    )
  );

-- FLASHCARD DECKS & CARDS
CREATE POLICY "flashcard_decks_select" ON public.flashcard_decks
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.lessons l
      JOIN public.modules m ON m.id = l.module_id
      JOIN public.courses c ON c.id = m.course_id
      WHERE l.id = lesson_id
        AND (public.is_workspace_member(c.workspace_id) OR public.can_student_access_module(m.id))
    )
  );

CREATE POLICY "flashcard_decks_write_teacher" ON public.flashcard_decks
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.lessons l
      JOIN public.modules m ON m.id = l.module_id
      JOIN public.courses c ON c.id = m.course_id
      WHERE l.id = lesson_id AND public.is_workspace_owner(c.workspace_id)
    )
  );

CREATE POLICY "flashcards_select" ON public.flashcards
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.flashcard_decks d
      JOIN public.lessons l ON l.id = d.lesson_id
      JOIN public.modules m ON m.id = l.module_id
      JOIN public.courses c ON c.id = m.course_id
      WHERE d.id = deck_id
        AND (public.is_workspace_member(c.workspace_id) OR public.can_student_access_module(m.id))
    )
  );

CREATE POLICY "flashcards_write_teacher" ON public.flashcards
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.flashcard_decks d
      JOIN public.lessons l ON l.id = d.lesson_id
      JOIN public.modules m ON m.id = l.module_id
      JOIN public.courses c ON c.id = m.course_id
      WHERE d.id = deck_id AND public.is_workspace_owner(c.workspace_id)
    )
  );

-- ASSIGNMENTS & QUESTION GROUPS
CREATE POLICY "assignments_select" ON public.assignments
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND public.is_workspace_member(c.workspace_id))
    OR (
      lesson_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.lessons l WHERE l.id = lesson_id AND public.can_student_access_module(l.module_id)
      )
    )
    OR (lesson_id IS NULL AND public.is_enrolled_in_course(course_id))
  );

CREATE POLICY "assignments_write_teacher" ON public.assignments
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND public.is_workspace_owner(c.workspace_id))
  );

CREATE POLICY "question_groups_select" ON public.question_groups
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.assignments a
      JOIN public.courses c ON c.id = a.course_id
      WHERE a.id = assignment_id
        AND (public.is_workspace_member(c.workspace_id) OR public.is_enrolled_in_course(c.id))
    )
  );

CREATE POLICY "question_groups_write_teacher" ON public.question_groups
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.assignments a
      JOIN public.courses c ON c.id = a.course_id
      WHERE a.id = assignment_id AND public.is_workspace_owner(c.workspace_id)
    )
  );

-- QUESTIONS (QUAN TRỌNG — CHỐNG LỘ ĐÁP ÁN):
-- Chỉ Giáo viên mới được SELECT trực tiếp trên bảng `questions` từ PostgREST!
-- Học sinh PHẢI lấy câu hỏi thông qua Next.js Server Component/Action (dùng service_role hoặc
-- hàm RPC `get_student_quiz_questions` đã cắt bỏ `correct_answer_json` & `explanation`).
CREATE POLICY "questions_teacher_all" ON public.questions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.assignments a
      JOIN public.courses c ON c.id = a.course_id
      WHERE a.id = assignment_id AND public.is_workspace_member(c.workspace_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.assignments a
      JOIN public.courses c ON c.id = a.course_id
      WHERE a.id = assignment_id AND public.is_workspace_owner(c.workspace_id)
    )
  );

-- RPC an toàn trả câu hỏi cho học sinh (KHÔNG BAO GIỜ trả đáp án khi chưa đủ điều kiện)
CREATE OR REPLACE FUNCTION public.get_student_quiz_questions(
  p_classroom_id UUID,
  p_assignment_id UUID
)
RETURNS TABLE (
  id UUID,
  group_id UUID,
  type public.question_type,
  prompt TEXT,
  image_url TEXT,
  audio_url TEXT,
  options_json JSONB,
  points NUMERIC,
  knowledge_tags TEXT[],
  sort_order INT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_active_student(p_classroom_id) OR public.is_classroom_teacher(p_classroom_id)) THEN
    RAISE EXCEPTION 'Unauthorized classroom access';
  END IF;

  RETURN QUERY
  SELECT
    q.id, q.group_id, q.type, q.prompt, q.image_url, q.audio_url,
    q.options_json, q.points, q.knowledge_tags, q.sort_order
  FROM public.questions q
  JOIN public.assignments a ON a.id = q.assignment_id
  JOIN public.classrooms c ON c.course_id = a.course_id
  WHERE c.id = p_classroom_id
    AND q.assignment_id = p_assignment_id
  ORDER BY q.sort_order ASC;
END;
$$;

-- ============================================================================
-- 5. POLICIES: CLASSROOMS, ENROLLMENTS, RULES & SESSIONS
-- ============================================================================

CREATE POLICY "classrooms_select" ON public.classrooms
  FOR SELECT USING (
    public.is_workspace_member(workspace_id)
    OR EXISTS (
      SELECT 1 FROM public.enrollments e
      WHERE e.classroom_id = public.classrooms.id AND e.student_id = auth.uid()
    )
  );

CREATE POLICY "classrooms_write_teacher" ON public.classrooms
  FOR ALL USING (public.is_workspace_owner(workspace_id))
  WITH CHECK (public.is_workspace_owner(workspace_id));

-- RPC tra cứu thông tin cơ bản lớp học theo Invite Code (không lộ danh sách lớp khác)
CREATE OR REPLACE FUNCTION public.lookup_classroom_by_invite_code(p_invite_code TEXT)
RETURNS TABLE (
  classroom_id UUID,
  classroom_name TEXT,
  course_title TEXT,
  workspace_name TEXT,
  require_approval BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.name, co.title, w.name, c.require_approval
  FROM public.classrooms c
  JOIN public.courses co ON co.id = c.course_id
  JOIN public.workspaces w ON w.id = c.workspace_id
  WHERE UPPER(c.invite_code) = UPPER(TRIM(p_invite_code))
    AND c.is_active = TRUE
  LIMIT 1;
$$;

-- Helper SECURITY DEFINER tránh vòng lặp RLS giữa enrollments_insert_student và classrooms_select
CREATE OR REPLACE FUNCTION public.can_student_self_enroll(
  p_classroom_id UUID,
  p_target_status public.enrollment_status
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.classrooms c
    WHERE c.id = p_classroom_id
      AND c.is_active = TRUE
      AND (
        p_target_status = 'pending'::public.enrollment_status
        OR (
          p_target_status = 'active'::public.enrollment_status
          AND c.require_approval = FALSE
        )
      )
  );
$$;

-- RPC nguyên tử xử lý học sinh tham gia lớp (tự bổ sung profile thiếu & cho phép học sinh archived xin vào lại)
CREATE OR REPLACE FUNCTION public.join_classroom_by_invite_code(
  p_invite_code TEXT
)
RETURNS TABLE (
  classroom_id UUID,
  status public.enrollment_status
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
  v_user_id UUID := auth.uid();
  v_code TEXT := UPPER(TRIM(COALESCE(p_invite_code, '')));
  v_classroom_id UUID;
  v_require_approval BOOLEAN;
  v_target_status public.enrollment_status;
  v_existing_id UUID;
  v_existing_status public.enrollment_status;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'AUTHENTICATION_REQUIRED' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_code) < 4 OR char_length(v_code) > 24 THEN
    RAISE EXCEPTION 'CLASSROOM_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  SELECT c.id, c.require_approval
  INTO v_classroom_id, v_require_approval
  FROM public.classrooms c
  WHERE UPPER(c.invite_code) = v_code
    AND c.is_active = TRUE
  LIMIT 1;

  IF v_classroom_id IS NULL THEN
    RAISE EXCEPTION 'CLASSROOM_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  SELECT
    u.id,
    COALESCE(u.email, ''),
    COALESCE(
      u.raw_user_meta_data->>'full_name',
      u.raw_user_meta_data->>'name',
      split_part(COALESCE(u.email, 'User'), '@', 1)
    ),
    u.raw_user_meta_data->>'avatar_url'
  FROM auth.users u
  WHERE u.id = v_user_id
  ON CONFLICT (id) DO NOTHING;

  v_target_status := CASE
    WHEN v_require_approval THEN 'pending'::public.enrollment_status
    ELSE 'active'::public.enrollment_status
  END;

  SELECT e.id, e.status
  INTO v_existing_id, v_existing_status
  FROM public.enrollments e
  WHERE e.classroom_id = v_classroom_id
    AND e.student_id = v_user_id
  FOR UPDATE;

  IF v_existing_id IS NOT NULL THEN
    IF v_existing_status = 'archived'::public.enrollment_status THEN
      UPDATE public.enrollments
      SET
        status = v_target_status,
        joined_at = NOW(),
        approved_at = CASE
          WHEN v_target_status = 'active'::public.enrollment_status THEN NOW()
          ELSE NULL
        END
      WHERE id = v_existing_id;

      RETURN QUERY SELECT v_classroom_id, v_target_status;
      RETURN;
    END IF;

    RETURN QUERY SELECT v_classroom_id, v_existing_status;
    RETURN;
  END IF;

  INSERT INTO public.enrollments (
    classroom_id,
    student_id,
    status,
    approved_at
  )
  VALUES (
    v_classroom_id,
    v_user_id,
    v_target_status,
    CASE
      WHEN v_target_status = 'active'::public.enrollment_status THEN NOW()
      ELSE NULL
    END
  )
  ON CONFLICT (classroom_id, student_id) DO NOTHING;

  RETURN QUERY
  SELECT e.classroom_id, e.status
  FROM public.enrollments e
  WHERE e.classroom_id = v_classroom_id
    AND e.student_id = v_user_id
  LIMIT 1;
END;
$$;

-- ENROLLMENTS
CREATE POLICY "enrollments_select" ON public.enrollments
  FOR SELECT USING (
    student_id = auth.uid()
    OR public.is_classroom_teacher(classroom_id)
  );

CREATE POLICY "enrollments_insert_student" ON public.enrollments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    student_id = (SELECT auth.uid())
    AND teacher_note IS NULL
    AND (status = 'active'::public.enrollment_status OR approved_at IS NULL)
    AND public.can_student_self_enroll(classroom_id, status)
  );

CREATE POLICY "enrollments_manage_teacher" ON public.enrollments
  FOR UPDATE USING (public.is_classroom_teacher(classroom_id))
  WITH CHECK (public.is_classroom_teacher(classroom_id));

CREATE POLICY "enrollments_delete_teacher" ON public.enrollments
  FOR DELETE USING (public.is_classroom_teacher(classroom_id));

-- MODULE UNLOCK RULES & DEADLINES
CREATE POLICY "module_rules_select" ON public.classroom_module_rules
  FOR SELECT USING (
    public.is_classroom_teacher(classroom_id)
    OR public.is_active_student(classroom_id)
  );

CREATE POLICY "module_rules_write_teacher" ON public.classroom_module_rules
  FOR ALL USING (public.is_classroom_teacher(classroom_id));

CREATE POLICY "assignment_deadlines_select" ON public.classroom_assignment_deadlines
  FOR SELECT USING (
    public.is_classroom_teacher(classroom_id)
    OR public.is_active_student(classroom_id)
  );

CREATE POLICY "assignment_deadlines_write_teacher" ON public.classroom_assignment_deadlines
  FOR ALL USING (public.is_classroom_teacher(classroom_id));

-- CLASS SESSIONS
CREATE POLICY "class_sessions_select" ON public.class_sessions
  FOR SELECT USING (
    public.is_classroom_teacher(classroom_id)
    OR public.is_active_student(classroom_id)
  );

CREATE POLICY "class_sessions_write_teacher" ON public.class_sessions
  FOR ALL USING (public.is_classroom_teacher(classroom_id));

-- ============================================================================
-- 6. POLICIES: LEARNING DATA, SUBMISSIONS & MISTAKES
-- ============================================================================

-- LESSON PROGRESS
CREATE POLICY "lesson_progress_student_all" ON public.lesson_progress
  FOR ALL USING (student_id = auth.uid() AND public.is_active_student(classroom_id))
  WITH CHECK (student_id = auth.uid() AND public.is_active_student(classroom_id));

CREATE POLICY "lesson_progress_teacher_select" ON public.lesson_progress
  FOR SELECT USING (public.is_classroom_teacher(classroom_id));

-- LESSON NOTES (Hoàn toàn riêng tư cho học sinh)
CREATE POLICY "lesson_notes_student_all" ON public.lesson_notes
  FOR ALL USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

-- SUBMISSIONS
CREATE POLICY "submissions_select" ON public.submissions
  FOR SELECT USING (
    student_id = auth.uid()
    OR public.is_classroom_teacher(classroom_id)
  );

-- Học sinh chỉ được tạo/cập nhật bài của chính mình khi đang in_progress hoặc redo_requested
-- (Không cho học sinh tự sửa cột score/graded_by/teacher_feedback — thực thi qua Server Action)
CREATE POLICY "submissions_student_insert" ON public.submissions
  FOR INSERT WITH CHECK (
    student_id = auth.uid()
    AND public.is_active_student(classroom_id)
    AND status IN ('in_progress', 'submitted')
    AND score IS NULL
    AND graded_by IS NULL
  );

CREATE POLICY "submissions_student_update_draft" ON public.submissions
  FOR UPDATE USING (
    student_id = auth.uid()
    AND status IN ('in_progress', 'redo_requested')
  )
  WITH CHECK (
    student_id = auth.uid()
    AND status IN ('in_progress', 'submitted')
  );

CREATE POLICY "submissions_teacher_grade" ON public.submissions
  FOR UPDATE USING (public.is_classroom_teacher(classroom_id))
  WITH CHECK (public.is_classroom_teacher(classroom_id));

-- STUDENT MISTAKES
CREATE POLICY "student_mistakes_select" ON public.student_mistakes
  FOR SELECT USING (
    student_id = auth.uid()
    OR public.is_classroom_teacher(classroom_id)
  );

CREATE POLICY "student_mistakes_student_write" ON public.student_mistakes
  FOR ALL USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

-- STUDENT BOOKMARKS ("Hỏi Sensei")
CREATE POLICY "student_bookmarks_select" ON public.student_bookmarks
  FOR SELECT USING (
    student_id = auth.uid()
    OR public.is_classroom_teacher(classroom_id)
  );

CREATE POLICY "student_bookmarks_student_write" ON public.student_bookmarks
  FOR ALL USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "student_bookmarks_teacher_resolve" ON public.student_bookmarks
  FOR UPDATE USING (public.is_classroom_teacher(classroom_id));

-- FLASHCARD PROGRESS
CREATE POLICY "flashcard_progress_student_all" ON public.flashcard_progress
  FOR ALL USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

-- FUTURE TABLES POLICIES (LOCKED DOWN SAFE BY DEFAULT)
CREATE POLICY "gamification_select" ON public.classroom_gamification
  FOR SELECT USING (public.is_classroom_teacher(classroom_id) OR public.is_active_student(classroom_id));

CREATE POLICY "tuition_invoices_select" ON public.tuition_invoices
  FOR SELECT USING (student_id = auth.uid() OR public.is_workspace_member(workspace_id));

CREATE POLICY "tuition_invoices_teacher_all" ON public.tuition_invoices
  FOR ALL USING (public.is_workspace_owner(workspace_id));

CREATE POLICY "parent_links_teacher_all" ON public.parent_access_links
  FOR ALL USING (public.is_classroom_teacher(classroom_id));

-- ============================================================================
-- 7. SUPABASE STORAGE BUCKETS & ACCESS POLICIES
-- ============================================================================
-- Quy ước đặt tên path bắt buộc:
--   Bucket `course-assets`:           {workspace_id}/{course_id}/{filename}
--   Bucket `submission-media`:        {classroom_id}/{student_id}/{submission_id}/{filename}
--   Bucket `teacher-feedback-audio`:  {classroom_id}/{submission_id}/{filename}

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('course-assets', 'course-assets', FALSE, 15728640, ARRAY['application/pdf', 'audio/mpeg', 'audio/mp4', 'audio/webm', 'image/webp', 'image/png', 'image/jpeg']),
  ('submission-media', 'submission-media', FALSE, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png', 'audio/webm', 'audio/mp4', 'audio/mpeg']),
  ('teacher-feedback-audio', 'teacher-feedback-audio', FALSE, 3145728, ARRAY['audio/webm', 'audio/mp4', 'audio/mpeg'])
ON CONFLICT (id) DO NOTHING;

-- Storage Policy: course-assets
CREATE POLICY "storage_course_assets_teacher_all" ON storage.objects
  FOR ALL USING (
    bucket_id = 'course-assets'
    AND public.is_workspace_member((storage.foldername(name))[1]::uuid)
  )
  WITH CHECK (
    bucket_id = 'course-assets'
    AND public.is_workspace_owner((storage.foldername(name))[1]::uuid)
  );

CREATE POLICY "storage_course_assets_student_read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'course-assets'
    AND public.is_enrolled_in_course((storage.foldername(name))[2]::uuid)
  );

-- Storage Policy: submission-media
CREATE POLICY "storage_submission_student_all" ON storage.objects
  FOR ALL USING (
    bucket_id = 'submission-media'
    AND (storage.foldername(name))[2] = auth.uid()::text
    AND public.is_active_student((storage.foldername(name))[1]::uuid)
  )
  WITH CHECK (
    bucket_id = 'submission-media'
    AND (storage.foldername(name))[2] = auth.uid()::text
    AND public.is_active_student((storage.foldername(name))[1]::uuid)
  );

CREATE POLICY "storage_submission_teacher_read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'submission-media'
    AND public.is_classroom_teacher((storage.foldername(name))[1]::uuid)
  );

-- Storage Policy: teacher-feedback-audio
CREATE POLICY "storage_feedback_teacher_all" ON storage.objects
  FOR ALL USING (
    bucket_id = 'teacher-feedback-audio'
    AND public.is_classroom_teacher((storage.foldername(name))[1]::uuid)
  )
  WITH CHECK (
    bucket_id = 'teacher-feedback-audio'
    AND public.is_classroom_teacher((storage.foldername(name))[1]::uuid)
  );

CREATE POLICY "storage_feedback_student_read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'teacher-feedback-audio'
    AND public.is_active_student((storage.foldername(name))[1]::uuid)
  );


-- ============================================================================
-- 8. SECURITY HARDENING ADDENDUM (SYNCED WITH MIGRATION 008)
-- ============================================================================
-- Summary of live hardening enforced on project hsoxbtixwhzflamuccni:
--   1. Revoked EXECUTE on all public functions from PUBLIC, anon, authenticated.
--      Re-granted anon ONLY on lookup_classroom_by_invite_code(text).
--      Re-granted authenticated ONLY on required app RPCs, RLS helpers, and handle_updated_at().
--      Set ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon.
--   2. Revoked all table privileges from anon; restricted authenticated UPDATE on
--      public.profiles strictly to (full_name, avatar_url, default_portal, updated_at).
--   3. Updated clone_course() to require workspace_members.role = 'owner'.
--   4. Scoped all public & storage.objects RLS policies TO authenticated with
--      (SELECT auth.uid()) initplan caching and split overlapping FOR ALL policies
--      into explicit INSERT / UPDATE / DELETE policies.
--   5. Fixed enrollments_insert_student to require classrooms.is_active = TRUE for
--      both pending and active self-enrollments.
--   6. Added classroom/module ownership checks on student_bookmarks & flashcard_progress.
--   7. Added UUID regex guards before ::uuid casts on storage.foldername(name).
--
-- Migration 009 Addendum (`docs/migrations/009_fix_student_join_classroom_rls.sql`):
--   1. Replaced inline classrooms subquery in `enrollments_insert_student` with
--      SECURITY DEFINER `can_student_self_enroll(uuid, enrollment_status)` to
--      eliminate the circular RLS catch-22 against `classrooms_select`.
--   2. Added atomic SECURITY DEFINER RPC `join_classroom_by_invite_code(text)`
--      (authenticated only) supporting profile backfill, both approval modes,
--      and archived student re-application.
--
-- Migration 010 Addendum (`docs/migrations/010_teacher_approval_and_invite_codes.sql`):
--   1. Added `profiles.is_platform_admin` (default FALSE; locked from authenticated UPDATE).
--   2. Restricted direct `workspaces` INSERT to platform admins only.
--   3. Added `teacher_requests` & `teacher_invite_codes` with strict RLS and atomic
--      SECURITY DEFINER RPCs (`approve_teacher_request`, `reject_teacher_request`,
--      `redeem_teacher_invite_code`) auto-provisioning 1 workspace per approved teacher.
-- ============================================================================
