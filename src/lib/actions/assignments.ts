"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  AssignmentConfigSchema,
  QuestionPayloadSchema,
} from "@/lib/schemas/contracts";
import type { ActionResult } from "@/lib/actions/workspaces";
import type { Json } from "@/types/database";

function asNonNullJson(value: unknown): NonNullable<Json> {
  return JSON.parse(JSON.stringify(value)) as NonNullable<Json>;
}

const AssignmentInputSchema = z.object({
  course_id: z.string().uuid(),
  lesson_id: z.string().uuid(),
  title: z.string().trim().min(1, "Vui lòng nhập tên bài tập.").max(200),
  instructions: z.string().trim().max(5000).optional(),
  type: z.enum(["quiz", "manual_task"]),
  quiz_mode: z.enum(["practice", "homework", "exam"]).default("practice"),
  max_score: z.coerce.number().positive().max(1000).default(10),
  config: AssignmentConfigSchema,
  sort_order: z.number().int().min(0).default(0),
});

const QuestionGroupInputSchema = z.object({
  course_id: z.string().uuid(),
  lesson_id: z.string().uuid(),
  assignment_id: z.string().uuid(),
  title: z.string().trim().max(200).optional(),
  passage_text: z.string().trim().max(15000).optional(),
  audio_url: z.string().trim().max(500).optional(),
  audio_transcript: z.string().trim().max(15000).optional(),
  image_url: z.string().trim().max(500).optional(),
  sort_order: z.number().int().min(0).default(0),
});

const QuestionInputSchema = z.object({
  course_id: z.string().uuid(),
  lesson_id: z.string().uuid(),
  assignment_id: z.string().uuid(),
  group_id: z.string().uuid().nullable().optional(),
  prompt: z.string().trim().min(1, "Vui lòng nhập nội dung câu hỏi.").max(5000),
  explanation: z.string().trim().max(5000).optional(),
  points: z.coerce.number().positive().max(100).default(1),
  knowledge_tags: z.array(z.string().trim().min(1).max(40)).default([]),
  sort_order: z.number().int().min(0).default(0),
  payload: QuestionPayloadSchema,
});

export async function createAssignmentAction(
  rawInput: z.input<typeof AssignmentInputSchema>
): Promise<ActionResult<{ id: string }>> {
  const parsed = AssignmentInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu bài tập không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data, error } = await supabase
    .from("assignments")
    .insert({
      course_id: parsed.data.course_id,
      lesson_id: parsed.data.lesson_id,
      title: parsed.data.title,
      instructions: parsed.data.instructions || null,
      type: parsed.data.type,
      quiz_mode: parsed.data.quiz_mode,
      max_score: parsed.data.max_score,
      config_json: asNonNullJson(parsed.data.config),
      sort_order: parsed.data.sort_order,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: "Không thể tạo bài tập." };
  }

  revalidatePath(
    `/studio/courses/${parsed.data.course_id}/lessons/${parsed.data.lesson_id}`
  );
  return { ok: true, data: { id: data.id } };
}

export async function updateAssignmentAction(
  assignmentId: string,
  rawInput: z.input<typeof AssignmentInputSchema>
): Promise<ActionResult> {
  const parsed = AssignmentInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu bài tập không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("assignments")
    .update({
      title: parsed.data.title,
      instructions: parsed.data.instructions || null,
      quiz_mode: parsed.data.quiz_mode,
      max_score: parsed.data.max_score,
      config_json: asNonNullJson(parsed.data.config),
    })
    .eq("id", assignmentId);

  if (error) {
    return { ok: false, error: "Không thể cập nhật bài tập." };
  }

  revalidatePath(
    `/studio/courses/${parsed.data.course_id}/lessons/${parsed.data.lesson_id}`
  );
  return { ok: true, data: undefined };
}

export async function deleteAssignmentAction(
  courseId: string,
  lessonId: string,
  assignmentId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("assignments")
    .delete()
    .eq("id", assignmentId);
  if (error) return { ok: false, error: "Không thể xóa bài tập." };

  revalidatePath(`/studio/courses/${courseId}/lessons/${lessonId}`);
  return { ok: true, data: undefined };
}

export async function createQuestionGroupAction(
  rawInput: z.input<typeof QuestionGroupInputSchema>
): Promise<ActionResult<{ id: string }>> {
  const parsed = QuestionGroupInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu nhóm không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data, error } = await supabase
    .from("question_groups")
    .insert({
      assignment_id: parsed.data.assignment_id,
      title: parsed.data.title || null,
      passage_text: parsed.data.passage_text || null,
      audio_url: parsed.data.audio_url || null,
      audio_transcript: parsed.data.audio_transcript || null,
      image_url: parsed.data.image_url || null,
      sort_order: parsed.data.sort_order,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: "Không thể tạo nhóm câu hỏi." };
  }

  revalidatePath(
    `/studio/courses/${parsed.data.course_id}/lessons/${parsed.data.lesson_id}`
  );
  return { ok: true, data: { id: data.id } };
}

export async function updateQuestionGroupAction(
  groupId: string,
  rawInput: z.input<typeof QuestionGroupInputSchema>
): Promise<ActionResult> {
  const parsed = QuestionGroupInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu nhóm không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("question_groups")
    .update({
      title: parsed.data.title || null,
      passage_text: parsed.data.passage_text || null,
      audio_url: parsed.data.audio_url || null,
      audio_transcript: parsed.data.audio_transcript || null,
      image_url: parsed.data.image_url || null,
    })
    .eq("id", groupId);

  if (error) return { ok: false, error: "Không thể cập nhật nhóm câu hỏi." };

  revalidatePath(
    `/studio/courses/${parsed.data.course_id}/lessons/${parsed.data.lesson_id}`
  );
  return { ok: true, data: undefined };
}

export async function deleteQuestionGroupAction(
  courseId: string,
  lessonId: string,
  groupId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("question_groups")
    .delete()
    .eq("id", groupId);
  if (error) return { ok: false, error: "Không thể xóa nhóm câu hỏi." };

  revalidatePath(`/studio/courses/${courseId}/lessons/${lessonId}`);
  return { ok: true, data: undefined };
}

export async function createQuestionAction(
  rawInput: z.input<typeof QuestionInputSchema>
): Promise<ActionResult<{ id: string }>> {
  const parsed = QuestionInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu câu hỏi không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data, error } = await supabase
    .from("questions")
    .insert({
      assignment_id: parsed.data.assignment_id,
      group_id: parsed.data.group_id ?? null,
      type: parsed.data.payload.type,
      prompt: parsed.data.prompt,
      options_json: asNonNullJson(parsed.data.payload.options_json),
      correct_answer_json: asNonNullJson(
        parsed.data.payload.correct_answer_json
      ),
      explanation: parsed.data.explanation || null,
      points: parsed.data.points,
      knowledge_tags: parsed.data.knowledge_tags,
      sort_order: parsed.data.sort_order,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: "Không thể thêm câu hỏi." };
  }

  revalidatePath(
    `/studio/courses/${parsed.data.course_id}/lessons/${parsed.data.lesson_id}`
  );
  return { ok: true, data: { id: data.id } };
}

export async function updateQuestionAction(
  questionId: string,
  rawInput: z.input<typeof QuestionInputSchema>
): Promise<ActionResult> {
  const parsed = QuestionInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu câu hỏi không hợp lệ.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("questions")
    .update({
      group_id: parsed.data.group_id ?? null,
      type: parsed.data.payload.type,
      prompt: parsed.data.prompt,
      options_json: asNonNullJson(parsed.data.payload.options_json),
      correct_answer_json: asNonNullJson(
        parsed.data.payload.correct_answer_json
      ),
      explanation: parsed.data.explanation || null,
      points: parsed.data.points,
      knowledge_tags: parsed.data.knowledge_tags,
    })
    .eq("id", questionId);

  if (error) {
    return { ok: false, error: "Không thể cập nhật câu hỏi." };
  }

  revalidatePath(
    `/studio/courses/${parsed.data.course_id}/lessons/${parsed.data.lesson_id}`
  );
  return { ok: true, data: undefined };
}

export async function deleteQuestionAction(
  courseId: string,
  lessonId: string,
  questionId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("questions")
    .delete()
    .eq("id", questionId);
  if (error) return { ok: false, error: "Không thể xóa câu hỏi." };

  revalidatePath(`/studio/courses/${courseId}/lessons/${lessonId}`);
  return { ok: true, data: undefined };
}
