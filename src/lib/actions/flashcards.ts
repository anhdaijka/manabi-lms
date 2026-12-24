"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/workspaces";

const FlashcardInputSchema = z.object({
  front_text: z.string().trim().min(1, "Thiếu mặt trước.").max(300),
  reading_text: z.string().trim().max(300).optional(),
  han_viet: z.string().trim().max(150).optional(),
  back_meaning: z.string().trim().min(1, "Thiếu nghĩa của từ.").max(500),
  example_sentence: z.string().trim().max(1000).optional(),
  example_translation: z.string().trim().max(1000).optional(),
  audio_url: z.string().trim().max(500).optional(),
});

export async function ensureFlashcardDeckAction(
  courseId: string,
  lessonId: string
): Promise<ActionResult<{ deckId: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data: existing } = await supabase
    .from("flashcard_decks")
    .select("id")
    .eq("lesson_id", lessonId)
    .limit(1)
    .maybeSingle();

  if (existing) {
    return { ok: true, data: { deckId: existing.id } };
  }

  const { data: created, error } = await supabase
    .from("flashcard_decks")
    .insert({ lesson_id: lessonId, title: "Từ vựng bài học" })
    .select("id")
    .single();

  if (error || !created) {
    return { ok: false, error: "Không thể tạo bộ Flashcard." };
  }

  revalidatePath(`/studio/courses/${courseId}/lessons/${lessonId}`);
  return { ok: true, data: { deckId: created.id } };
}

export async function createFlashcardAction(
  courseId: string,
  lessonId: string,
  deckId: string,
  sortOrder: number,
  rawInput: z.input<typeof FlashcardInputSchema>
): Promise<ActionResult<{ id: string }>> {
  const parsed = FlashcardInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu thẻ không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data, error } = await supabase
    .from("flashcards")
    .insert({
      deck_id: deckId,
      front_text: parsed.data.front_text,
      reading_text: parsed.data.reading_text || null,
      han_viet: parsed.data.han_viet || null,
      back_meaning: parsed.data.back_meaning,
      example_sentence: parsed.data.example_sentence || null,
      example_translation: parsed.data.example_translation || null,
      audio_url: parsed.data.audio_url || null,
      sort_order: sortOrder,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: "Không thể thêm thẻ Flashcard." };
  }

  revalidatePath(`/studio/courses/${courseId}/lessons/${lessonId}`);
  return { ok: true, data: { id: data.id } };
}

export async function updateFlashcardAction(
  courseId: string,
  lessonId: string,
  cardId: string,
  rawInput: z.input<typeof FlashcardInputSchema>
): Promise<ActionResult> {
  const parsed = FlashcardInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu thẻ không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("flashcards")
    .update({
      front_text: parsed.data.front_text,
      reading_text: parsed.data.reading_text || null,
      han_viet: parsed.data.han_viet || null,
      back_meaning: parsed.data.back_meaning,
      example_sentence: parsed.data.example_sentence || null,
      example_translation: parsed.data.example_translation || null,
      audio_url: parsed.data.audio_url || null,
    })
    .eq("id", cardId);

  if (error) {
    return { ok: false, error: "Không thể cập nhật thẻ Flashcard." };
  }

  revalidatePath(`/studio/courses/${courseId}/lessons/${lessonId}`);
  return { ok: true, data: undefined };
}

export async function deleteFlashcardAction(
  courseId: string,
  lessonId: string,
  cardId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase.from("flashcards").delete().eq("id", cardId);
  if (error) {
    return { ok: false, error: "Không thể xóa thẻ Flashcard." };
  }

  revalidatePath(`/studio/courses/${courseId}/lessons/${lessonId}`);
  return { ok: true, data: undefined };
}

export async function saveFlashcardProgressAction(
  flashcardId: string,
  status: "learning" | "known"
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase.from("flashcard_progress").upsert(
    {
      student_id: user.id,
      flashcard_id: flashcardId,
      status,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "student_id,flashcard_id" }
  );

  if (error) {
    return { ok: false, error: "Không thể lưu tiến độ thẻ." };
  }

  return { ok: true, data: undefined };
}
