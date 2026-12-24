"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { StudyAudioPresetInputSchema } from "@/lib/schemas/contracts";
import { parseStudyAudioUrl } from "@/lib/parsers/audio-embed-url";

type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

async function assertPlatformAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false as const, error: "Bạn cần đăng nhập để thực hiện thao tác này." };
  }

  const { data: isAdmin, error } = await supabase.rpc("is_platform_admin");
  if (error || isAdmin !== true) {
    return { ok: false as const, error: "Chỉ Quản trị viên nền tảng mới có quyền quản lý âm thanh học tập." };
  }

  return { ok: true as const, supabase, user };
}

export async function createStudyAudioPresetAction(input: {
  title: string;
  source_url: string;
  mood_tag: string;
  sort_order?: number;
}): Promise<ActionResult<{ id: string }>> {
  const auth = await assertPlatformAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const validated = StudyAudioPresetInputSchema.safeParse(input);
  if (!validated.success) {
    return {
      ok: false,
      error: validated.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    };
  }

  const parsedUrl = parseStudyAudioUrl(validated.data.source_url);
  if (!parsedUrl.ok) {
    return { ok: false, error: parsedUrl.error };
  }

  const { data, error } = await auth.supabase
    .from("study_audio_presets")
    .insert({
      title: validated.data.title,
      provider: parsedUrl.data.provider,
      source_url: parsedUrl.data.sourceUrl,
      embed_url: parsedUrl.data.embedUrl,
      mood_tag: validated.data.mood_tag,
      sort_order: validated.data.sort_order,
      is_active: true,
      created_by: auth.user.id,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "42P01" || error.message.includes("study_audio_presets")) {
      return {
        ok: false,
        error:
          "Bảng study_audio_presets chưa tồn tại. Vui lòng chạy Migration 011 trong Supabase SQL Editor trước.",
      };
    }
    return { ok: false, error: "Không thể thêm kênh nhạc. Vui lòng thử lại." };
  }

  revalidatePath("/admin");
  return { ok: true, data: { id: data.id } };
}

export async function toggleStudyAudioPresetAction(input: {
  id: string;
  isActive: boolean;
}): Promise<ActionResult> {
  const auth = await assertPlatformAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("study_audio_presets")
    .update({ is_active: input.isActive })
    .eq("id", input.id);

  if (error) {
    return { ok: false, error: "Không thể cập nhật trạng thái kênh nhạc." };
  }

  revalidatePath("/admin");
  return { ok: true, data: null };
}

export async function updateStudyAudioPresetAction(input: {
  id: string;
  title: string;
  source_url: string;
  mood_tag: string;
  sort_order?: number;
  is_active: boolean;
}): Promise<ActionResult> {
  const auth = await assertPlatformAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const validated = StudyAudioPresetInputSchema.safeParse({
    title: input.title,
    source_url: input.source_url,
    mood_tag: input.mood_tag,
    sort_order: input.sort_order ?? 0,
  });
  if (!validated.success) {
    return {
      ok: false,
      error: validated.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    };
  }

  const parsedUrl = parseStudyAudioUrl(validated.data.source_url);
  if (!parsedUrl.ok) {
    return { ok: false, error: parsedUrl.error };
  }

  const { error } = await auth.supabase
    .from("study_audio_presets")
    .update({
      title: validated.data.title,
      provider: parsedUrl.data.provider,
      source_url: parsedUrl.data.sourceUrl,
      embed_url: parsedUrl.data.embedUrl,
      mood_tag: validated.data.mood_tag,
      sort_order: validated.data.sort_order,
      is_active: input.is_active,
    })
    .eq("id", input.id);

  if (error) {
    return { ok: false, error: "Không thể cập nhật kênh nhạc." };
  }

  revalidatePath("/admin");
  return { ok: true, data: null };
}

export async function deleteStudyAudioPresetAction(input: {
  id: string;
}): Promise<ActionResult> {
  const auth = await assertPlatformAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("study_audio_presets")
    .delete()
    .eq("id", input.id);

  if (error) {
    return { ok: false, error: "Không thể xóa kênh nhạc." };
  }

  revalidatePath("/admin");
  return { ok: true, data: null };
}

