-- ============================================================================
-- MIGRATION 010: DEFAULT STUDENT ROLE, TEACHER APPROVAL & TEACHER INVITE CODES
-- ============================================================================
-- Mục đích:
--   1. Mọi tài khoản đăng ký mới mặc định là Học sinh (vào thẳng /learn).
--   2. Khóa quyền tự tạo Workspace trực tiếp trên `public.workspaces` đối với
--      tài khoản thường — chỉ Admin hệ thống hoặc các hàm RPC được kiểm soát
--      mới cấp phát Workspace (tự động tạo đúng 1 Workspace khi duyệt/đổi mã).
--   3. Thêm bảng `teacher_requests` (đơn đăng ký làm Giáo viên) và
--      `teacher_invite_codes` (mã mời Giáo viên giới hạn lượt dùng).
--   4. Tương thích ngược 100%: toàn bộ giáo viên đang sở hữu Workspace và học
--      sinh hiện tại giữ nguyên dữ liệu & quyền truy cập.
--
-- Hướng dẫn áp dụng (Zero-Downtime, an toàn chạy lại nhiều lần):
--   Bước 1: Copy và chạy toàn bộ script này trong Supabase Dashboard -> SQL Editor.
--   Bước 2: Gán quyền Admin hệ thống cho email quản trị của bạn (xem mẫu cuối file).
--   Bước 3: Deploy bản Next.js mới.
-- ============================================================================

-- 1. Thêm cờ Platform Admin vào public.profiles (mặc định FALSE)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_platform_admin BOOLEAN NOT NULL DEFAULT FALSE;

-- Đảm bảo authenticated KHÔNG thể tự sửa cột is_platform_admin qua PostgREST
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (full_name, avatar_url, default_portal, updated_at)
  ON public.profiles TO authenticated;

-- 2. Helper functions (SECURITY DEFINER)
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
      AND is_platform_admin = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.user_has_any_workspace(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members
    WHERE user_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.default_branding_for_subject(
  p_subject public.subject_type
)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_subject
    WHEN 'english'::public.subject_type THEN
      '{"skill_tags": ["Vocabulary", "Grammar", "Reading", "Listening", "Speaking", "Writing"]}'::jsonb
    WHEN 'general'::public.subject_type THEN
      '{"skill_tags": ["Lý thuyết", "Bài tập", "Thực hành", "Kiểm tra", "Ôn tập"]}'::jsonb
    ELSE
      '{"skill_tags": ["Kanji", "Từ vựng", "Ngữ pháp", "Đọc hiểu", "Nghe hiểu", "Kaiwa"]}'::jsonb
  END;
$$;

-- 3. Khóa policy INSERT trên public.workspaces (chỉ Admin hệ thống được chèn trực tiếp)
--    Giáo viên hiện tại vẫn giữ nguyên SELECT / UPDATE / DELETE trên Workspace của họ.
DROP POLICY IF EXISTS "workspaces_insert_auth" ON public.workspaces;
DROP POLICY IF EXISTS "workspaces_insert_admin_only" ON public.workspaces;
CREATE POLICY "workspaces_insert_admin_only" ON public.workspaces
  FOR INSERT
  TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND public.is_platform_admin()
  );

-- 4. Bảng đơn đăng ký làm Giáo viên (public.teacher_requests)
CREATE TABLE IF NOT EXISTS public.teacher_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workspace_name TEXT NOT NULL CHECK (char_length(workspace_name) BETWEEN 2 AND 100),
  workspace_slug TEXT NOT NULL CHECK (workspace_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  default_subject public.subject_type NOT NULL DEFAULT 'japanese',
  bio TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_teacher_requests_updated_at ON public.teacher_requests;
CREATE TRIGGER trg_teacher_requests_updated_at
  BEFORE UPDATE ON public.teacher_requests
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE UNIQUE INDEX IF NOT EXISTS idx_teacher_requests_one_pending_per_user
  ON public.teacher_requests(user_id)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_teacher_requests_status_created
  ON public.teacher_requests(status, created_at DESC);

ALTER TABLE public.teacher_requests ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.teacher_requests FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_requests TO authenticated;

DROP POLICY IF EXISTS "teacher_requests_select" ON public.teacher_requests;
CREATE POLICY "teacher_requests_select" ON public.teacher_requests
  FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS "teacher_requests_insert_student" ON public.teacher_requests;
CREATE POLICY "teacher_requests_insert_student" ON public.teacher_requests
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND status = 'pending'
    AND admin_note IS NULL
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
    AND created_workspace_id IS NULL
    AND NOT public.user_has_any_workspace((SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "teacher_requests_update_admin" ON public.teacher_requests;
CREATE POLICY "teacher_requests_update_admin" ON public.teacher_requests
  FOR UPDATE
  TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "teacher_requests_delete_admin" ON public.teacher_requests;
CREATE POLICY "teacher_requests_delete_admin" ON public.teacher_requests
  FOR DELETE
  TO authenticated
  USING (public.is_platform_admin());

-- 5. Bảng Mã mời Giáo viên (public.teacher_invite_codes — chỉ Admin quản lý trực tiếp)
CREATE TABLE IF NOT EXISTS public.teacher_invite_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (char_length(code) BETWEEN 6 AND 32),
  note TEXT,
  max_uses INT NOT NULL DEFAULT 1 CHECK (max_uses >= 1),
  used_count INT NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_teacher_invite_codes_updated_at ON public.teacher_invite_codes;
CREATE TRIGGER trg_teacher_invite_codes_updated_at
  BEFORE UPDATE ON public.teacher_invite_codes
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_teacher_invite_codes_active
  ON public.teacher_invite_codes(is_active, created_at DESC);

ALTER TABLE public.teacher_invite_codes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.teacher_invite_codes FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_invite_codes TO authenticated;

DROP POLICY IF EXISTS "teacher_invite_codes_select_admin" ON public.teacher_invite_codes;
CREATE POLICY "teacher_invite_codes_select_admin" ON public.teacher_invite_codes
  FOR SELECT
  TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "teacher_invite_codes_insert_admin" ON public.teacher_invite_codes;
CREATE POLICY "teacher_invite_codes_insert_admin" ON public.teacher_invite_codes
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "teacher_invite_codes_update_admin" ON public.teacher_invite_codes;
CREATE POLICY "teacher_invite_codes_update_admin" ON public.teacher_invite_codes
  FOR UPDATE
  TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "teacher_invite_codes_delete_admin" ON public.teacher_invite_codes;
CREATE POLICY "teacher_invite_codes_delete_admin" ON public.teacher_invite_codes
  FOR DELETE
  TO authenticated
  USING (public.is_platform_admin());

-- Cho phép Admin xem hồ sơ (tên/email) của người nộp đơn đăng ký giáo viên
DROP POLICY IF EXISTS "profiles_select_platform_admin" ON public.profiles;
CREATE POLICY "profiles_select_platform_admin" ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.is_platform_admin());

-- 6. RPC: Admin duyệt đơn đăng ký Giáo viên & tự động tạo sẵn 1 Workspace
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

  -- Nếu học viên đã có Workspace rồi (ví dụ vừa đổi mã mời), tái sử dụng thay vì tạo trùng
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
      owner_id,
      name,
      slug,
      bio,
      default_subject,
      branding_config_json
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

  UPDATE public.profiles
  SET default_portal = 'studio'
  WHERE id = v_req.user_id;

  UPDATE public.teacher_requests
  SET
    status = 'approved',
    admin_note = NULLIF(TRIM(COALESCE(p_admin_note, '')), ''),
    reviewed_by = v_admin_id,
    reviewed_at = NOW(),
    created_workspace_id = v_workspace_id
  WHERE id = v_req.id;

  RETURN QUERY SELECT v_workspace_id, v_slug;
END;
$$;

-- 7. RPC: Admin từ chối đơn đăng ký Giáo viên
CREATE OR REPLACE FUNCTION public.reject_teacher_request(
  p_request_id UUID,
  p_admin_note TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
  v_admin_id UUID := auth.uid();
  v_req_status TEXT;
BEGIN
  IF v_admin_id IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'ADMIN_REQUIRED' USING ERRCODE = '42501';
  END IF;

  SELECT status
  INTO v_req_status
  FROM public.teacher_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF v_req_status IS NULL THEN
    RAISE EXCEPTION 'REQUEST_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_req_status <> 'pending' THEN
    RAISE EXCEPTION 'REQUEST_ALREADY_PROCESSED' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.teacher_requests
  SET
    status = 'rejected',
    admin_note = NULLIF(TRIM(COALESCE(p_admin_note, '')), ''),
    reviewed_by = v_admin_id,
    reviewed_at = NOW()
  WHERE id = p_request_id;

  RETURN TRUE;
END;
$$;

-- 8. RPC: Học sinh kích hoạt quyền Giáo viên bằng Mã mời & tự động tạo sẵn 1 Workspace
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

  -- Backfill profile nếu tài khoản bị thiếu bản ghi public.profiles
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

  -- Khóa mã mời chống kích hoạt song song vượt quá max_uses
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

  -- Kiểm tra trùng slug trước khi trừ lượt sử dụng mã mời
  IF EXISTS (SELECT 1 FROM public.workspaces w WHERE w.slug = v_slug) THEN
    RAISE EXCEPTION 'SLUG_ALREADY_TAKEN' USING ERRCODE = '23505';
  END IF;

  UPDATE public.teacher_invite_codes
  SET
    used_count = used_count + 1,
    is_active = CASE WHEN used_count + 1 >= max_uses THEN FALSE ELSE is_active END
  WHERE id = v_invite.id;

  INSERT INTO public.workspaces (
    owner_id,
    name,
    slug,
    bio,
    default_subject,
    branding_config_json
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

  UPDATE public.profiles
  SET default_portal = 'studio'
  WHERE id = v_user_id;

  -- Tự động đóng đơn pending (nếu trước đó học sinh từng gửi đơn)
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

-- 9. Khóa quyền EXECUTE: chỉ authenticated, tuyệt đối không cấp anon/PUBLIC
REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;

REVOKE ALL ON FUNCTION public.user_has_any_workspace(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_has_any_workspace(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.default_branding_for_subject(public.subject_type) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.default_branding_for_subject(public.subject_type) TO authenticated;

REVOKE ALL ON FUNCTION public.approve_teacher_request(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_teacher_request(UUID, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.reject_teacher_request(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reject_teacher_request(UUID, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.redeem_teacher_invite_code(TEXT, TEXT, TEXT, public.subject_type, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_teacher_invite_code(TEXT, TEXT, TEXT, public.subject_type, TEXT) TO authenticated;

-- ============================================================================
-- BƯỚC GÁN ADMIN HỆ THỐNG ĐẦU TIÊN (chạy riêng sau khi chạy script trên):
-- Thay email bên dưới bằng email tài khoản quản trị của bạn:
--
--   UPDATE public.profiles
--   SET is_platform_admin = TRUE
--   WHERE LOWER(email) = LOWER('your-admin-email@example.com');
-- ============================================================================
