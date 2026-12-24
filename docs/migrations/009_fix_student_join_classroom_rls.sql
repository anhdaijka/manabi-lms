-- ============================================================================
-- MIGRATION 009: FIX STUDENT JOIN CLASSROOM RLS CATCH-22 & ATOMIC JOIN RPC
-- ============================================================================
-- Root Cause:
--   `enrollments_insert_student` ran `EXISTS (SELECT 1 FROM public.classrooms ...)`
--   under the caller's privileges. Because `classrooms_select` only allows
--   students to SELECT classrooms they are ALREADY enrolled in, any student
--   trying to self-enroll got 0 rows from `public.classrooms` -> RLS violation.
--   Additionally, archived students had no UPDATE policy to re-apply, and
--   accounts missing a `public.profiles` row failed the `student_id` FK check.
--
-- How to apply:
--   Copy and run this entire script in Supabase Dashboard -> SQL Editor.
--   Safe to re-run (idempotent).
-- ============================================================================

-- 1. SECURITY DEFINER helper so enrollments INSERT RLS does not deadlock on classrooms_select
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

-- 2. Replace enrollments_insert_student policy to use SECURITY DEFINER helper
DROP POLICY IF EXISTS "enrollments_insert_student" ON public.enrollments;
CREATE POLICY "enrollments_insert_student" ON public.enrollments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    student_id = (SELECT auth.uid())
    AND teacher_note IS NULL
    AND (status = 'active'::public.enrollment_status OR approved_at IS NULL)
    AND public.can_student_self_enroll(classroom_id, status)
  );

-- 3. Atomic SECURITY DEFINER RPC for student self-enrollment & archived re-apply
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

  -- Backfill public.profiles if missing so FK enrollments_student_id_fkey never fails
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

  -- Lock existing enrollment row if present to avoid concurrent double-submit races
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

    -- Already active or pending: keep existing status idempotently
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

-- 4. Lock down EXECUTE privileges (authenticated only; never anon/PUBLIC)
REVOKE ALL ON FUNCTION public.can_student_self_enroll(UUID, public.enrollment_status) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_student_self_enroll(UUID, public.enrollment_status) TO authenticated;

REVOKE ALL ON FUNCTION public.join_classroom_by_invite_code(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_classroom_by_invite_code(TEXT) TO authenticated;
