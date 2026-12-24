-- ============================================================================
-- MIGRATION 013: 2-LAYER RBAC & OWNERSHIP, MULTI-WORKSPACE ADMIN,
--                ADMIN FULL CRUD RPCS, TEACHER STUDENT CRM & PROGRESS REPORTS
-- ============================================================================
-- Idempotent / an toàn khi chạy lại nhiều lần trong Supabase SQL Editor.
-- ============================================================================

-- 1. Mở rộng enum workspace_role thêm 'co_teacher' (owner | co_teacher | ta)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'workspace_role'
      AND e.enumlabel = 'co_teacher'
  ) THEN
    ALTER TYPE public.workspace_role ADD VALUE 'co_teacher';
  END IF;
END
$$;

-- 2. Thêm cột system_role ('student' | 'teacher' | 'admin') vào public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS system_role TEXT NOT NULL DEFAULT 'student';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_system_role_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_system_role_check
      CHECK (system_role IN ('student', 'teacher', 'admin'));
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_profiles_system_role
  ON public.profiles (system_role);

-- Backfill dữ liệu hiện có sang system_role một cách an toàn
DO $$
BEGIN
  PERFORM set_config('manabi.bypass_profile_guard', '1', true);

  UPDATE public.profiles
  SET
    system_role = 'admin',
    is_platform_admin = TRUE,
    default_portal = 'admin'
  WHERE is_platform_admin = TRUE OR system_role = 'admin';

  UPDATE public.profiles p
  SET
    system_role = 'teacher',
    default_portal = 'studio'
  WHERE p.system_role = 'student'
    AND p.is_platform_admin = FALSE
    AND EXISTS (
      SELECT 1 FROM public.workspace_members wm WHERE wm.user_id = p.id
    );
END
$$;

-- 3. Cập nhật trigger bảo vệ cột nhạy cảm trên public.profiles
--    Chặn tuyệt đối người dùng thường tự sửa system_role, is_platform_admin,
--    is_suspended, xp_total; đồng thời giữ đồng bộ 2 chiều system_role <-> is_platform_admin.
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bypass boolean := current_setting('manabi.bypass_profile_guard', true) = '1';
  v_is_service boolean := COALESCE(current_setting('role', true), '') IN ('service_role', 'postgres', 'supabase_admin');
BEGIN
  IF NOT v_bypass AND NOT v_is_service THEN
    IF NEW.system_role IS DISTINCT FROM OLD.system_role
       OR NEW.is_platform_admin IS DISTINCT FROM OLD.is_platform_admin
       OR NEW.is_suspended IS DISTINCT FROM OLD.is_suspended
       OR NEW.suspended_reason IS DISTINCT FROM OLD.suspended_reason
       OR NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
       OR NEW.xp_total IS DISTINCT FROM OLD.xp_total THEN
      RAISE EXCEPTION 'FORBIDDEN_PROFILE_COLUMN_UPDATE' USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Đồng bộ 2 chiều khi được cập nhật từ SQL Editor / service_role / RPC
  IF NEW.system_role IS DISTINCT FROM OLD.system_role THEN
    NEW.is_platform_admin := (NEW.system_role = 'admin');
    IF NEW.system_role = 'admin' THEN
      NEW.default_portal := 'admin';
    ELSIF NEW.system_role = 'teacher' THEN
      NEW.default_portal := 'studio';
    ELSE
      NEW.default_portal := 'learn';
    END IF;
  ELSIF NEW.is_platform_admin IS DISTINCT FROM OLD.is_platform_admin THEN
    IF NEW.is_platform_admin = TRUE THEN
      NEW.system_role := 'admin';
      NEW.default_portal := 'admin';
    ELSIF OLD.system_role = 'admin' THEN
      IF EXISTS (SELECT 1 FROM public.workspace_members wm WHERE wm.user_id = NEW.id) THEN
        NEW.system_role := 'teacher';
        NEW.default_portal := 'studio';
      ELSE
        NEW.system_role := 'student';
        NEW.default_portal := 'learn';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_sensitive_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_sensitive_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_sensitive_columns();

-- 4. Cập nhật helper kiểm tra quyền hệ thống
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND (is_platform_admin = TRUE OR system_role = 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.get_my_system_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    (SELECT system_role FROM public.profiles WHERE id = auth.uid()),
    'student'
  );
$$;

REVOKE ALL ON FUNCTION public.get_my_system_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_system_role() TO authenticated;

-- 5. Ràng buộc hạn mức Workspace: Admin không giới hạn, Teacher sở hữu tối đa 1 Workspace
CREATE OR REPLACE FUNCTION public.enforce_workspace_owner_quota()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_owner_role TEXT;
  v_owner_admin BOOLEAN;
  v_owned_count INT;
BEGIN
  SELECT system_role, is_platform_admin
  INTO v_owner_role, v_owner_admin
  FROM public.profiles
  WHERE id = NEW.owner_id;

  IF COALESCE(v_owner_admin, FALSE) = TRUE OR v_owner_role = 'admin' THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*)
  INTO v_owned_count
  FROM public.workspaces
  WHERE owner_id = NEW.owner_id
    AND id <> NEW.id;

  IF v_owned_count >= 1 THEN
    RAISE EXCEPTION 'TEACHER_WORKSPACE_LIMIT_REACHED' USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_workspace_owner_quota ON public.workspaces;
CREATE TRIGGER trg_enforce_workspace_owner_quota
  BEFORE INSERT OR UPDATE OF owner_id ON public.workspaces
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_workspace_owner_quota();

-- 6. Cập nhật RPC approve_teacher_request & redeem_teacher_invite_code để nâng system_role = 'teacher'
CREATE OR REPLACE FUNCTION public.approve_teacher_request(
  p_request_id UUID,
  p_admin_note TEXT DEFAULT NULL
)
RETURNS TABLE (
  workspace_id UUID,
  workspace_slug TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
  v_admin_id UUID := auth.uid();
  v_req RECORD;
  v_existing_ws RECORD;
  v_slug TEXT;
  v_workspace_id UUID;
  v_attempt INT := 0;
BEGIN
  IF v_admin_id IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'ADMIN_REQUIRED' USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO v_req
  FROM public.teacher_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF v_req IS NULL THEN
    RAISE EXCEPTION 'REQUEST_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'REQUEST_ALREADY_PROCESSED' USING ERRCODE = 'P0001';
  END IF;

  SELECT w.id, w.slug
  INTO v_existing_ws
  FROM public.workspace_members wm
  JOIN public.workspaces w ON w.id = wm.workspace_id
  WHERE wm.user_id = v_req.user_id
  ORDER BY wm.created_at ASC
  LIMIT 1;

  IF v_existing_ws IS NOT NULL THEN
    v_workspace_id := v_existing_ws.id;
    v_slug := v_existing_ws.slug;
  ELSE
    v_slug := v_req.workspace_slug;
    WHILE EXISTS (SELECT 1 FROM public.workspaces w WHERE w.slug = v_slug) LOOP
      v_attempt := v_attempt + 1;
      v_slug := left(v_req.workspace_slug, 52) || '-' || substr(md5(gen_random_uuid()::text), 1, 5);
      IF v_attempt > 10 THEN
        RAISE EXCEPTION 'SLUG_ALLOCATION_FAILED' USING ERRCODE = 'P0001';
      END IF;
    END LOOP;

    INSERT INTO public.workspaces (
      owner_id, name, slug, bio, default_subject, branding_config_json
    )
    VALUES (
      v_req.user_id,
      v_req.workspace_name,
      v_slug,
      NULLIF(TRIM(COALESCE(v_req.bio, '')), ''),
      v_req.default_subject,
      public.default_branding_for_subject(v_req.default_subject)
    )
    RETURNING id INTO v_workspace_id;
  END IF;

  PERFORM set_config('manabi.bypass_profile_guard', '1', true);

  UPDATE public.profiles
  SET
    system_role = CASE WHEN system_role = 'admin' THEN 'admin' ELSE 'teacher' END,
    default_portal = CASE WHEN system_role = 'admin' THEN 'admin' ELSE 'studio' END
  WHERE id = v_req.user_id;

  UPDATE public.teacher_requests
  SET
    status = 'approved',
    admin_note = NULLIF(TRIM(COALESCE(p_admin_note, '')), ''),
    reviewed_by = v_admin_id,
    reviewed_at = NOW(),
    created_workspace_id = v_workspace_id
  WHERE id = v_req.id;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_admin_id,
    'approve_teacher',
    'teacher_request',
    v_req.id::text,
    'Duyệt đơn Giáo viên và tạo Workspace "' || v_req.workspace_name || '"',
    jsonb_build_object('user_id', v_req.user_id, 'workspace_id', v_workspace_id)
  );

  RETURN QUERY SELECT v_workspace_id, v_slug;
END;
$$;

CREATE OR REPLACE FUNCTION public.redeem_teacher_invite_code(
  p_code TEXT,
  p_workspace_name TEXT,
  p_workspace_slug TEXT,
  p_default_subject public.subject_type DEFAULT 'japanese',
  p_bio TEXT DEFAULT NULL
)
RETURNS TABLE (
  workspace_id UUID,
  workspace_slug TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
  v_user_id UUID := auth.uid();
  v_code TEXT := UPPER(TRIM(COALESCE(p_code, '')));
  v_name TEXT := TRIM(COALESCE(p_workspace_name, ''));
  v_slug TEXT := LOWER(TRIM(COALESCE(p_workspace_slug, '')));
  v_invite RECORD;
  v_workspace_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'AUTHENTICATION_REQUIRED' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_name) < 2 OR char_length(v_name) > 100 THEN
    RAISE EXCEPTION 'INVALID_WORKSPACE_NAME' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_slug) < 2 OR char_length(v_slug) > 60 OR v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' THEN
    RAISE EXCEPTION 'INVALID_WORKSPACE_SLUG' USING ERRCODE = '22023';
  END IF;

  IF public.user_has_any_workspace(v_user_id) THEN
    RAISE EXCEPTION 'ALREADY_HAS_WORKSPACE' USING ERRCODE = 'P0001';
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

  SELECT *
  INTO v_invite
  FROM public.teacher_invite_codes
  WHERE UPPER(code) = v_code
    AND is_active = TRUE
    AND (expires_at IS NULL OR expires_at > NOW())
    AND used_count < max_uses
  FOR UPDATE;

  IF v_invite IS NULL THEN
    RAISE EXCEPTION 'INVALID_INVITE_CODE' USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (SELECT 1 FROM public.workspaces w WHERE w.slug = v_slug) THEN
    RAISE EXCEPTION 'SLUG_ALREADY_TAKEN' USING ERRCODE = '23505';
  END IF;

  UPDATE public.teacher_invite_codes
  SET
    used_count = used_count + 1,
    is_active = CASE WHEN used_count + 1 >= max_uses THEN FALSE ELSE is_active END
  WHERE id = v_invite.id;

  INSERT INTO public.workspaces (
    owner_id, name, slug, bio, default_subject, branding_config_json
  )
  VALUES (
    v_user_id,
    v_name,
    v_slug,
    NULLIF(TRIM(COALESCE(p_bio, '')), ''),
    COALESCE(p_default_subject, 'japanese'::public.subject_type),
    public.default_branding_for_subject(COALESCE(p_default_subject, 'japanese'::public.subject_type))
  )
  RETURNING id INTO v_workspace_id;

  PERFORM set_config('manabi.bypass_profile_guard', '1', true);

  UPDATE public.profiles
  SET
    system_role = CASE WHEN system_role = 'admin' THEN 'admin' ELSE 'teacher' END,
    default_portal = CASE WHEN system_role = 'admin' THEN 'admin' ELSE 'studio' END
  WHERE id = v_user_id;

  UPDATE public.teacher_requests
  SET
    status = 'approved',
    admin_note = 'Kích hoạt bằng mã mời ' || v_invite.code,
    reviewed_at = NOW(),
    created_workspace_id = v_workspace_id
  WHERE user_id = v_user_id
    AND status = 'pending';

  RETURN QUERY SELECT v_workspace_id, v_slug;
END;
$$;

-- ============================================================================
-- 7. BẢNG HỒ SƠ HỌC VIÊN & PHỤ HUYNH NỘI BỘ (CHỈ GIÁO VIÊN / ADMIN THẤY)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.classroom_student_profiles (
  enrollment_id UUID PRIMARY KEY REFERENCES public.enrollments(id) ON DELETE CASCADE,
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_alias TEXT,
  parent_name TEXT,
  parent_phone TEXT,
  behavior_tags TEXT[] NOT NULL DEFAULT '{}'::text[],
  private_notes TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_classroom_student_profiles_classroom
  ON public.classroom_student_profiles (classroom_id, student_id);

DROP TRIGGER IF EXISTS trg_classroom_student_profiles_updated_at ON public.classroom_student_profiles;
CREATE TRIGGER trg_classroom_student_profiles_updated_at
  BEFORE UPDATE ON public.classroom_student_profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.classroom_student_profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.classroom_student_profiles FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classroom_student_profiles TO authenticated;

DROP POLICY IF EXISTS "classroom_student_profiles_teacher_all" ON public.classroom_student_profiles;
CREATE POLICY "classroom_student_profiles_teacher_all"
  ON public.classroom_student_profiles
  FOR ALL
  TO authenticated
  USING (
    public.is_classroom_teacher(classroom_id)
    OR public.is_platform_admin()
  )
  WITH CHECK (
    public.is_classroom_teacher(classroom_id)
    OR public.is_platform_admin()
  );

-- ============================================================================
-- 8. BẢNG PHIẾU NHẬN XÉT HỌC VIÊN GỬI ZALO PHỤ HUYNH (`student_progress_reports`)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.student_progress_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  enrollment_id UUID REFERENCES public.enrollments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  period_label TEXT NOT NULL CHECK (char_length(trim(period_label)) BETWEEN 2 AND 120),
  report_date DATE NOT NULL DEFAULT CURRENT_DATE,
  overall_rating SMALLINT NOT NULL DEFAULT 4 CHECK (overall_rating BETWEEN 1 AND 5),
  attendance_summary TEXT,
  skill_ratings_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  strengths TEXT,
  improvements TEXT,
  parent_message TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'finalized', 'sent')),
  sent_via TEXT CHECK (sent_via IS NULL OR sent_via IN ('zalo', 'print')),
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_progress_reports_classroom_date
  ON public.student_progress_reports (classroom_id, report_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_progress_reports_student
  ON public.student_progress_reports (classroom_id, student_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_student_progress_reports_updated_at ON public.student_progress_reports;
CREATE TRIGGER trg_student_progress_reports_updated_at
  BEFORE UPDATE ON public.student_progress_reports
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.student_progress_reports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.student_progress_reports FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_progress_reports TO authenticated;

DROP POLICY IF EXISTS "student_progress_reports_teacher_all" ON public.student_progress_reports;
CREATE POLICY "student_progress_reports_teacher_all"
  ON public.student_progress_reports
  FOR ALL
  TO authenticated
  USING (
    public.is_classroom_teacher(classroom_id)
    OR public.is_platform_admin()
  )
  WITH CHECK (
    public.is_classroom_teacher(classroom_id)
    OR public.is_platform_admin()
  );

-- RPC: Giáo viên thêm học viên trực tiếp vào lớp bằng email
CREATE OR REPLACE FUNCTION public.teacher_add_student_by_email(
  p_classroom_id UUID,
  p_email TEXT,
  p_student_alias TEXT DEFAULT NULL,
  p_parent_name TEXT DEFAULT NULL,
  p_parent_phone TEXT DEFAULT NULL
)
RETURNS TABLE (
  enrollment_id UUID,
  student_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_clean_email TEXT := LOWER(TRIM(COALESCE(p_email, '')));
  v_student RECORD;
  v_enrollment_id UUID;
BEGIN
  IF v_actor IS NULL OR NOT (public.is_classroom_teacher(p_classroom_id) OR public.is_platform_admin()) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT id, system_role
  INTO v_student
  FROM public.profiles
  WHERE LOWER(email) = v_clean_email
  LIMIT 1;

  IF v_student IS NULL THEN
    RAISE EXCEPTION 'STUDENT_EMAIL_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_student.system_role <> 'student' THEN
    RAISE EXCEPTION 'TARGET_IS_NOT_STUDENT' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.enrollments (classroom_id, student_id, status, approved_at)
  VALUES (p_classroom_id, v_student.id, 'active', NOW())
  ON CONFLICT (classroom_id, student_id)
  DO UPDATE SET status = 'active', approved_at = COALESCE(public.enrollments.approved_at, NOW())
  RETURNING id INTO v_enrollment_id;

  IF NULLIF(TRIM(COALESCE(p_student_alias, '')), '') IS NOT NULL
     OR NULLIF(TRIM(COALESCE(p_parent_name, '')), '') IS NOT NULL
     OR NULLIF(TRIM(COALESCE(p_parent_phone, '')), '') IS NOT NULL THEN
    INSERT INTO public.classroom_student_profiles (
      enrollment_id, classroom_id, student_id, student_alias, parent_name, parent_phone, updated_by
    )
    VALUES (
      v_enrollment_id,
      p_classroom_id,
      v_student.id,
      NULLIF(TRIM(COALESCE(p_student_alias, '')), ''),
      NULLIF(TRIM(COALESCE(p_parent_name, '')), ''),
      NULLIF(TRIM(COALESCE(p_parent_phone, '')), ''),
      v_actor
    )
    ON CONFLICT (enrollment_id)
    DO UPDATE SET
      student_alias = COALESCE(EXCLUDED.student_alias, public.classroom_student_profiles.student_alias),
      parent_name = COALESCE(EXCLUDED.parent_name, public.classroom_student_profiles.parent_name),
      parent_phone = COALESCE(EXCLUDED.parent_phone, public.classroom_student_profiles.parent_phone),
      updated_by = v_actor;
  END IF;

  RETURN QUERY SELECT v_enrollment_id, v_student.id;
END;
$$;

REVOKE ALL ON FUNCTION public.teacher_add_student_by_email(UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.teacher_add_student_by_email(UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- Cho phép Admin đọc toàn bộ workspace_members & quản trị linh hoạt trong Studio
DROP POLICY IF EXISTS "workspace_members_select_admin" ON public.workspace_members;
CREATE POLICY "workspace_members_select_admin"
  ON public.workspace_members FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "workspaces_admin_all" ON public.workspaces;
CREATE POLICY "workspaces_admin_all"
  ON public.workspaces FOR ALL TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "courses_admin_all" ON public.courses;
CREATE POLICY "courses_admin_all"
  ON public.courses FOR ALL TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "classrooms_admin_all" ON public.classrooms;
CREATE POLICY "classrooms_admin_all"
  ON public.classrooms FOR ALL TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- ============================================================================
-- 9. ADMIN FULL CRUD RPCS (TẤT CẢ ĐỀU KIỂM TRA ADMIN & GHI AUDIT LOG)
-- ============================================================================

-- 9.1 Cập nhật hồ sơ & vai trò hệ thống của User
CREATE OR REPLACE FUNCTION public.admin_update_user_profile(
  p_target_user_id UUID,
  p_full_name TEXT,
  p_system_role TEXT,
  p_xp_total INTEGER DEFAULT NULL,
  p_selected_pet_id TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_target RECORD;
  v_clean_name TEXT := TRIM(COALESCE(p_full_name, ''));
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF p_system_role NOT IN ('student', 'teacher', 'admin') THEN
    RAISE EXCEPTION 'INVALID_SYSTEM_ROLE' USING ERRCODE = '22023';
  END IF;

  IF p_target_user_id = v_actor AND p_system_role <> 'admin' THEN
    RAISE EXCEPTION 'CANNOT_DEMOTE_SELF' USING ERRCODE = 'P0001';
  END IF;

  SELECT id, email, full_name, system_role
  INTO v_target
  FROM public.profiles
  WHERE id = p_target_user_id;

  IF v_target IS NULL THEN
    RAISE EXCEPTION 'USER_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  PERFORM set_config('manabi.bypass_profile_guard', '1', true);

  UPDATE public.profiles
  SET
    full_name = CASE WHEN char_length(v_clean_name) >= 1 THEN v_clean_name ELSE full_name END,
    system_role = p_system_role,
    is_platform_admin = (p_system_role = 'admin'),
    default_portal = CASE
      WHEN p_system_role = 'admin' THEN 'admin'
      WHEN p_system_role = 'teacher' THEN 'studio'
      ELSE 'learn'
    END,
    xp_total = COALESCE(GREATEST(0, p_xp_total), xp_total),
    selected_pet_id = COALESCE(NULLIF(TRIM(p_selected_pet_id), ''), selected_pet_id)
  WHERE id = p_target_user_id;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    'update_user',
    'profile',
    p_target_user_id::text,
    'Cập nhật tài khoản ' || v_target.email || ' (vai trò: ' || p_system_role || ')',
    jsonb_build_object(
      'email', v_target.email,
      'old_role', v_target.system_role,
      'new_role', p_system_role
    )
  );

  RETURN TRUE;
END;
$$;

-- 9.2 Xóa hồ sơ người dùng (không cho tự xóa chính mình)
CREATE OR REPLACE FUNCTION public.admin_delete_user_profile(
  p_target_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_email TEXT;
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF p_target_user_id = v_actor THEN
    RAISE EXCEPTION 'CANNOT_DELETE_SELF' USING ERRCODE = 'P0001';
  END IF;

  SELECT email INTO v_email FROM public.profiles WHERE id = p_target_user_id;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'USER_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.profiles WHERE id = p_target_user_id;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    'delete_user',
    'profile',
    p_target_user_id::text,
    'Xóa hồ sơ người dùng ' || v_email,
    jsonb_build_object('email', v_email)
  );

  RETURN TRUE;
END;
$$;

-- 9.3 Tạo Workspace (Admin tạo không giới hạn, có thể gán owner)
CREATE OR REPLACE FUNCTION public.admin_create_workspace(
  p_owner_id UUID,
  p_name TEXT,
  p_slug TEXT,
  p_default_subject public.subject_type DEFAULT 'japanese',
  p_bio TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_owner_id UUID := COALESCE(p_owner_id, auth.uid());
  v_name TEXT := TRIM(COALESCE(p_name, ''));
  v_slug TEXT := LOWER(TRIM(COALESCE(p_slug, '')));
  v_workspace_id UUID;
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_name) < 2 OR char_length(v_name) > 100 THEN
    RAISE EXCEPTION 'INVALID_WORKSPACE_NAME' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_slug) < 2 OR char_length(v_slug) > 60 OR v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' THEN
    RAISE EXCEPTION 'INVALID_WORKSPACE_SLUG' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.workspaces (
    owner_id, name, slug, bio, default_subject, branding_config_json
  )
  VALUES (
    v_owner_id,
    v_name,
    v_slug,
    NULLIF(TRIM(COALESCE(p_bio, '')), ''),
    COALESCE(p_default_subject, 'japanese'::public.subject_type),
    public.default_branding_for_subject(COALESCE(p_default_subject, 'japanese'::public.subject_type))
  )
  RETURNING id INTO v_workspace_id;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (v_workspace_id, v_owner_id, 'owner')
  ON CONFLICT (workspace_id, user_id) DO UPDATE SET role = 'owner';

  -- Tự động nâng chủ sở hữu lên teacher nếu đang là student
  PERFORM set_config('manabi.bypass_profile_guard', '1', true);
  UPDATE public.profiles
  SET
    system_role = CASE WHEN system_role = 'admin' THEN 'admin' ELSE 'teacher' END,
    default_portal = CASE WHEN system_role = 'admin' THEN 'admin' ELSE 'studio' END
  WHERE id = v_owner_id
    AND system_role = 'student';

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    'create_workspace',
    'workspace',
    v_workspace_id::text,
    'Tạo Workspace "' || v_name || '"',
    jsonb_build_object('slug', v_slug, 'owner_id', v_owner_id)
  );

  RETURN v_workspace_id;
END;
$$;

-- 9.4 Cập nhật Workspace & chuyển quyền sở hữu
CREATE OR REPLACE FUNCTION public.admin_update_workspace(
  p_workspace_id UUID,
  p_name TEXT,
  p_slug TEXT,
  p_default_subject public.subject_type,
  p_owner_id UUID,
  p_bio TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_old_owner UUID;
  v_name TEXT := TRIM(COALESCE(p_name, ''));
  v_slug TEXT := LOWER(TRIM(COALESCE(p_slug, '')));
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT owner_id INTO v_old_owner FROM public.workspaces WHERE id = p_workspace_id;
  IF v_old_owner IS NULL THEN
    RAISE EXCEPTION 'WORKSPACE_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.workspaces
  SET
    name = v_name,
    slug = v_slug,
    default_subject = p_default_subject,
    owner_id = p_owner_id,
    bio = NULLIF(TRIM(COALESCE(p_bio, '')), '')
  WHERE id = p_workspace_id;

  IF p_owner_id IS DISTINCT FROM v_old_owner THEN
    UPDATE public.workspace_members
    SET role = 'co_teacher'
    WHERE workspace_id = p_workspace_id AND user_id = v_old_owner AND role = 'owner';

    INSERT INTO public.workspace_members (workspace_id, user_id, role)
    VALUES (p_workspace_id, p_owner_id, 'owner')
    ON CONFLICT (workspace_id, user_id) DO UPDATE SET role = 'owner';

    PERFORM set_config('manabi.bypass_profile_guard', '1', true);
    UPDATE public.profiles
    SET system_role = 'teacher', default_portal = 'studio'
    WHERE id = p_owner_id AND system_role = 'student';
  END IF;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    'update_workspace',
    'workspace',
    p_workspace_id::text,
    'Cập nhật Workspace "' || v_name || '"',
    jsonb_build_object('slug', v_slug, 'owner_id', p_owner_id)
  );

  RETURN TRUE;
END;
$$;

-- 9.5 Xóa Workspace
CREATE OR REPLACE FUNCTION public.admin_delete_workspace(
  p_workspace_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_name TEXT;
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT name INTO v_name FROM public.workspaces WHERE id = p_workspace_id;
  IF v_name IS NULL THEN
    RAISE EXCEPTION 'WORKSPACE_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.workspaces WHERE id = p_workspace_id;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    'delete_workspace',
    'workspace',
    p_workspace_id::text,
    'Xóa Workspace "' || v_name || '"',
    jsonb_build_object('workspace_name', v_name)
  );

  RETURN TRUE;
END;
$$;

-- 9.6 Quản lý thành viên Workspace (owner / co_teacher / ta)
CREATE OR REPLACE FUNCTION public.admin_upsert_workspace_member(
  p_workspace_id UUID,
  p_user_email TEXT,
  p_role public.workspace_role
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_target RECORD;
  v_ws_name TEXT;
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT name INTO v_ws_name FROM public.workspaces WHERE id = p_workspace_id;
  IF v_ws_name IS NULL THEN
    RAISE EXCEPTION 'WORKSPACE_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  SELECT id, email, system_role
  INTO v_target
  FROM public.profiles
  WHERE LOWER(email) = LOWER(TRIM(COALESCE(p_user_email, '')))
  LIMIT 1;

  IF v_target IS NULL THEN
    RAISE EXCEPTION 'USER_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (p_workspace_id, v_target.id, p_role)
  ON CONFLICT (workspace_id, user_id) DO UPDATE SET role = EXCLUDED.role;

  IF v_target.system_role = 'student' THEN
    PERFORM set_config('manabi.bypass_profile_guard', '1', true);
    UPDATE public.profiles
    SET system_role = 'teacher', default_portal = 'studio'
    WHERE id = v_target.id;
  END IF;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    'upsert_workspace_member',
    'workspace',
    p_workspace_id::text,
    'Gán ' || v_target.email || ' (' || p_role::text || ') vào Workspace "' || v_ws_name || '"',
    jsonb_build_object('user_id', v_target.id, 'role', p_role::text)
  );

  RETURN v_target.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_remove_workspace_member(
  p_workspace_id UUID,
  p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_owner_id UUID;
  v_ws_name TEXT;
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT owner_id, name INTO v_owner_id, v_ws_name FROM public.workspaces WHERE id = p_workspace_id;
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'WORKSPACE_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF p_user_id = v_owner_id THEN
    RAISE EXCEPTION 'CANNOT_REMOVE_WORKSPACE_OWNER' USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.workspace_members
  WHERE workspace_id = p_workspace_id AND user_id = p_user_id;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    'remove_workspace_member',
    'workspace',
    p_workspace_id::text,
    'Gỡ thành viên khỏi Workspace "' || v_ws_name || '"',
    jsonb_build_object('removed_user_id', p_user_id)
  );

  RETURN TRUE;
END;
$$;

-- 9.7 CRUD Khóa học (Courses) cho Admin
CREATE OR REPLACE FUNCTION public.admin_create_course(
  p_workspace_id UUID,
  p_title TEXT,
  p_subject_type public.subject_type DEFAULT 'japanese',
  p_level_tag TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_course_id UUID;
  v_title TEXT := TRIM(COALESCE(p_title, ''));
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.courses (workspace_id, title, subject_type, level_tag, description)
  VALUES (
    p_workspace_id,
    v_title,
    p_subject_type,
    NULLIF(TRIM(COALESCE(p_level_tag, '')), ''),
    NULLIF(TRIM(COALESCE(p_description, '')), '')
  )
  RETURNING id INTO v_course_id;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    'create_course',
    'course',
    v_course_id::text,
    'Tạo khóa học "' || v_title || '"',
    jsonb_build_object('workspace_id', p_workspace_id, 'subject_type', p_subject_type::text)
  );

  RETURN v_course_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_course(
  p_course_id UUID,
  p_workspace_id UUID,
  p_title TEXT,
  p_subject_type public.subject_type,
  p_level_tag TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_is_archived BOOLEAN DEFAULT FALSE
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_title TEXT := TRIM(COALESCE(p_title, ''));
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  UPDATE public.courses
  SET
    workspace_id = p_workspace_id,
    title = v_title,
    subject_type = p_subject_type,
    level_tag = NULLIF(TRIM(COALESCE(p_level_tag, '')), ''),
    description = NULLIF(TRIM(COALESCE(p_description, '')), ''),
    is_archived = COALESCE(p_is_archived, FALSE)
  WHERE id = p_course_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'COURSE_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  -- Đồng bộ workspace_id của các lớp thuộc khóa học nếu khóa học được chuyển Workspace
  UPDATE public.classrooms
  SET workspace_id = p_workspace_id
  WHERE course_id = p_course_id AND workspace_id <> p_workspace_id;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    'update_course',
    'course',
    p_course_id::text,
    'Cập nhật khóa học "' || v_title || '"',
    jsonb_build_object('workspace_id', p_workspace_id, 'is_archived', p_is_archived)
  );

  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_course(
  p_course_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_title TEXT;
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT title INTO v_title FROM public.courses WHERE id = p_course_id;
  IF v_title IS NULL THEN
    RAISE EXCEPTION 'COURSE_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.courses WHERE id = p_course_id;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    'delete_course',
    'course',
    p_course_id::text,
    'Xóa khóa học "' || v_title || '"',
    jsonb_build_object('course_title', v_title)
  );

  RETURN TRUE;
END;
$$;

-- 9.8 CRUD Lớp học (Classrooms) cho Admin
CREATE OR REPLACE FUNCTION public.admin_create_classroom(
  p_course_id UUID,
  p_name TEXT,
  p_invite_code TEXT,
  p_require_approval BOOLEAN DEFAULT TRUE,
  p_is_active BOOLEAN DEFAULT TRUE
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_workspace_id UUID;
  v_classroom_id UUID;
  v_name TEXT := TRIM(COALESCE(p_name, ''));
  v_code TEXT := UPPER(TRIM(COALESCE(p_invite_code, '')));
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT workspace_id INTO v_workspace_id FROM public.courses WHERE id = p_course_id;
  IF v_workspace_id IS NULL THEN
    RAISE EXCEPTION 'COURSE_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.classrooms (workspace_id, course_id, name, invite_code, require_approval, is_active)
  VALUES (v_workspace_id, p_course_id, v_name, v_code, COALESCE(p_require_approval, TRUE), COALESCE(p_is_active, TRUE))
  RETURNING id INTO v_classroom_id;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    'create_classroom',
    'classroom',
    v_classroom_id::text,
    'Tạo lớp học "' || v_name || '" (' || v_code || ')',
    jsonb_build_object('course_id', p_course_id, 'invite_code', v_code)
  );

  RETURN v_classroom_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_classroom(
  p_classroom_id UUID,
  p_name TEXT,
  p_invite_code TEXT,
  p_require_approval BOOLEAN,
  p_is_active BOOLEAN
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_name TEXT := TRIM(COALESCE(p_name, ''));
  v_code TEXT := UPPER(TRIM(COALESCE(p_invite_code, '')));
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  UPDATE public.classrooms
  SET
    name = v_name,
    invite_code = v_code,
    require_approval = COALESCE(p_require_approval, TRUE),
    is_active = COALESCE(p_is_active, TRUE)
  WHERE id = p_classroom_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'CLASSROOM_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    'update_classroom',
    'classroom',
    p_classroom_id::text,
    'Cập nhật lớp học "' || v_name || '"',
    jsonb_build_object('invite_code', v_code, 'is_active', p_is_active)
  );

  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_classroom(
  p_classroom_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_name TEXT;
BEGIN
  IF v_actor IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT name INTO v_name FROM public.classrooms WHERE id = p_classroom_id;
  IF v_name IS NULL THEN
    RAISE EXCEPTION 'CLASSROOM_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.classrooms WHERE id = p_classroom_id;

  INSERT INTO public.admin_audit_logs (actor_id, action, target_type, target_id, summary, metadata_json)
  VALUES (
    v_actor,
    'delete_classroom',
    'classroom',
    p_classroom_id::text,
    'Xóa lớp học "' || v_name || '"',
    jsonb_build_object('classroom_name', v_name)
  );

  RETURN TRUE;
END;
$$;

-- 9.9 Cấp quyền EXECUTE an toàn cho toàn bộ RPC mới (chỉ authenticated)
REVOKE ALL ON FUNCTION public.admin_update_user_profile(UUID, TEXT, TEXT, INTEGER, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_user_profile(UUID, TEXT, TEXT, INTEGER, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_delete_user_profile(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_user_profile(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_create_workspace(UUID, TEXT, TEXT, public.subject_type, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_workspace(UUID, TEXT, TEXT, public.subject_type, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_update_workspace(UUID, TEXT, TEXT, public.subject_type, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_workspace(UUID, TEXT, TEXT, public.subject_type, UUID, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_delete_workspace(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_workspace(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_upsert_workspace_member(UUID, TEXT, public.workspace_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_upsert_workspace_member(UUID, TEXT, public.workspace_role) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_remove_workspace_member(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_remove_workspace_member(UUID, UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_create_course(UUID, TEXT, public.subject_type, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_course(UUID, TEXT, public.subject_type, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_update_course(UUID, UUID, TEXT, public.subject_type, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_course(UUID, UUID, TEXT, public.subject_type, TEXT, TEXT, BOOLEAN) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_delete_course(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_course(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_create_classroom(UUID, TEXT, TEXT, BOOLEAN, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_classroom(UUID, TEXT, TEXT, BOOLEAN, BOOLEAN) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_update_classroom(UUID, TEXT, TEXT, BOOLEAN, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_classroom(UUID, TEXT, TEXT, BOOLEAN, BOOLEAN) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_delete_classroom(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_classroom(UUID) TO authenticated;
