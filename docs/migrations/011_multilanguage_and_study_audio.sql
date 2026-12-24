-- ============================================================================
-- MIGRATION 011: MULTI-LANGUAGE EXPANSION (CHINESE & KOREAN) + STUDY AUDIO PRESETS
-- ============================================================================
-- Chạy file này trong Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)
-- sau Migration 010. An toàn để chạy lại nhiều lần (Idempotent).
-- ============================================================================

-- 1. Mở rộng enum `subject_type` hỗ trợ 5 ngôn ngữ: Nhật, Anh, Trung, Hàn, Đa môn
ALTER TYPE public.subject_type ADD VALUE IF NOT EXISTS 'chinese';
ALTER TYPE public.subject_type ADD VALUE IF NOT EXISTS 'korean';

-- 2. Bảng lưu danh sách nhạc học tập / Lo-fi / Mùa lễ hội do Admin quản lý
CREATE TABLE IF NOT EXISTS public.study_audio_presets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 120),
  provider text NOT NULL CHECK (provider IN ('youtube', 'spotify', 'soundcloud')),
  source_url text NOT NULL CHECK (source_url LIKE 'https://%'),
  embed_url text NOT NULL CHECK (embed_url LIKE 'https://%'),
  mood_tag text NOT NULL DEFAULT 'Chill Lo-fi' CHECK (char_length(trim(mood_tag)) BETWEEN 1 AND 40),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_study_audio_presets_active_order
  ON public.study_audio_presets (is_active, sort_order ASC, created_at DESC);

-- Trigger tự động cập nhật updated_at (dùng hàm chung của hệ thống)
DROP TRIGGER IF EXISTS set_study_audio_presets_updated_at ON public.study_audio_presets;
CREATE TRIGGER set_study_audio_presets_updated_at
  BEFORE UPDATE ON public.study_audio_presets
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 3. Bật RLS chặt chẽ cho `study_audio_presets`
ALTER TABLE public.study_audio_presets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "study_audio_presets_select_authenticated" ON public.study_audio_presets;
CREATE POLICY "study_audio_presets_select_authenticated"
  ON public.study_audio_presets
  FOR SELECT
  TO authenticated
  USING (is_active = true OR public.is_platform_admin());

DROP POLICY IF EXISTS "study_audio_presets_insert_admin" ON public.study_audio_presets;
CREATE POLICY "study_audio_presets_insert_admin"
  ON public.study_audio_presets
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "study_audio_presets_update_admin" ON public.study_audio_presets;
CREATE POLICY "study_audio_presets_update_admin"
  ON public.study_audio_presets
  FOR UPDATE
  TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "study_audio_presets_delete_admin" ON public.study_audio_presets;
CREATE POLICY "study_audio_presets_delete_admin"
  ON public.study_audio_presets
  FOR DELETE
  TO authenticated
  USING (public.is_platform_admin());
