"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { LessonBlockPayloadSchema } from "@/lib/schemas/contracts";
import { parseEmbedUrl } from "@/lib/parsers/embed-url";
import type { ActionResult } from "@/lib/actions/workspaces";
import type { Json } from "@/types/database";

const CreateBlockSchema = z.object({
  course_id: z.string().uuid(),
  lesson_id: z.string().uuid(),
  title: z.string().trim().max(200).optional(),
  sort_order: z.number().int().min(0).default(0),
  payload: LessonBlockPayloadSchema,
});

const UpdateBlockSchema = z.object({
  course_id: z.string().uuid(),
  lesson_id: z.string().uuid(),
  block_id: z.string().uuid(),
  title: z.string().trim().max(200).optional(),
  payload: LessonBlockPayloadSchema,
});

function toJsonContent(content: unknown): NonNullable<Json> {
  return JSON.parse(JSON.stringify(content)) as NonNullable<Json>;
}

function validateEmbedBlock(
  payload: z.infer<typeof LessonBlockPayloadSchema>
): ActionResult<z.infer<typeof LessonBlockPayloadSchema>> {
  if (payload.type === "slide_embed") {
    const res = parseEmbedUrl(payload.content.raw_url, "slide");
    if (!res.ok) return { ok: false, error: res.error };
    return {
      ok: true,
      data: {
        type: "slide_embed",
        content: {
          ...payload.content,
          raw_url: res.rawUrl,
          embed_url: res.embedUrl,
          provider: res.provider as "canva" | "google_slides" | "powerpoint" | "other_whitelisted",
        },
      },
    };
  }
  if (payload.type === "video_url") {
    const res = parseEmbedUrl(payload.content.raw_url, "video");
    if (!res.ok) return { ok: false, error: res.error };
    return {
      ok: true,
      data: {
        type: "video_url",
        content: {
          ...payload.content,
          raw_url: res.rawUrl,
          embed_url: res.embedUrl,
          provider: res.provider as "youtube" | "vimeo" | "google_drive" | "loom",
        },
      },
    };
  }
  return { ok: true, data: payload };
}

export async function createLessonBlockAction(
  rawInput: z.input<typeof CreateBlockSchema>
): Promise<ActionResult<{ id: string }>> {
  const parsed = CreateBlockSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Nội dung block không hợp lệ.",
    };
  }
  const embedCheck = validateEmbedBlock(parsed.data.payload);
  if (!embedCheck.ok) return embedCheck;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data, error } = await supabase
    .from("lesson_blocks")
    .insert({
      lesson_id: parsed.data.lesson_id,
      type: embedCheck.data.type,
      title: parsed.data.title || null,
      content_json: toJsonContent(embedCheck.data.content),
      sort_order: parsed.data.sort_order,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: "Không thể thêm khối nội dung." };
  }

  revalidatePath(
    `/studio/courses/${parsed.data.course_id}/lessons/${parsed.data.lesson_id}`
  );
  return { ok: true, data: { id: data.id } };
}

export async function updateLessonBlockAction(
  rawInput: z.input<typeof UpdateBlockSchema>
): Promise<ActionResult> {
  const parsed = UpdateBlockSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Nội dung block không hợp lệ.",
    };
  }
  const embedCheck = validateEmbedBlock(parsed.data.payload);
  if (!embedCheck.ok) return embedCheck;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("lesson_blocks")
    .update({
      title: parsed.data.title || null,
      content_json: toJsonContent(embedCheck.data.content),
    })
    .eq("id", parsed.data.block_id)
    .eq("lesson_id", parsed.data.lesson_id);

  if (error) {
    return { ok: false, error: "Không thể cập nhật khối nội dung." };
  }

  revalidatePath(
    `/studio/courses/${parsed.data.course_id}/lessons/${parsed.data.lesson_id}`
  );
  return { ok: true, data: undefined };
}

export async function deleteLessonBlockAction(
  courseId: string,
  lessonId: string,
  blockId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("lesson_blocks")
    .delete()
    .eq("id", blockId)
    .eq("lesson_id", lessonId);

  if (error) {
    return { ok: false, error: "Không thể xóa khối nội dung." };
  }

  revalidatePath(`/studio/courses/${courseId}/lessons/${lessonId}`);
  return { ok: true, data: undefined };
}

export async function reorderLessonBlocksAction(
  courseId: string,
  lessonId: string,
  orderedBlockIds: string[]
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const results = await Promise.all(
    orderedBlockIds.map((id, index) =>
      supabase
        .from("lesson_blocks")
        .update({ sort_order: index })
        .eq("id", id)
        .eq("lesson_id", lessonId)
    )
  );

  if (results.some((r) => r.error)) {
    return { ok: false, error: "Không thể cập nhật thứ tự khối nội dung." };
  }

  revalidatePath(`/studio/courses/${courseId}/lessons/${lessonId}`);
  return { ok: true, data: undefined };
}
