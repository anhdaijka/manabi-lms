import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  CsvFlashcardRowSchema,
  CsvQuizRowSchema,
} from "@/lib/schemas/contracts";
import { convertCsvQuizRowToDbPayload } from "@/lib/parsers/csv-import";
import type { Json } from "@/types/database";

const ImportFlashcardsBodySchema = z.object({
  kind: z.literal("flashcards"),
  courseId: z.string().uuid(),
  lessonId: z.string().uuid(),
  deckId: z.string().uuid(),
  rows: z.array(CsvFlashcardRowSchema).min(1).max(500),
});

const ImportQuizBodySchema = z.object({
  kind: z.literal("quiz"),
  courseId: z.string().uuid(),
  lessonId: z.string().uuid(),
  assignmentId: z.string().uuid(),
  rows: z.array(CsvQuizRowSchema).min(1).max(300),
});

const ImportBodySchema = z.discriminatedUnion("kind", [
  ImportFlashcardsBodySchema,
  ImportQuizBodySchema,
]);

function asNonNullJson(value: unknown): NonNullable<Json> {
  return JSON.parse(JSON.stringify(value)) as NonNullable<Json>;
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Payload JSON không hợp lệ." },
      { status: 400 }
    );
  }

  const parsed = ImportBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Dữ liệu import không hợp lệ.",
      },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  // Xác thực user là owner của workspace chứa courseId
  const { data: course } = await supabase
    .from("courses")
    .select("workspace_id")
    .eq("id", parsed.data.courseId)
    .maybeSingle();

  if (!course) {
    return NextResponse.json(
      { error: "Không tìm thấy khóa học." },
      { status: 404 }
    );
  }

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", course.workspace_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "owner") {
    return NextResponse.json(
      { error: "Bạn không có quyền nhập dữ liệu vào khóa học này." },
      { status: 403 }
    );
  }

  if (parsed.data.kind === "flashcards") {
    const { deckId, lessonId, courseId, rows } = parsed.data;
    // Verify deck belongs to the authorized course
    const { data: deckRow } = await supabase
      .from("flashcard_decks")
      .select("id, lesson_id, lessons ( modules ( course_id ) )")
      .eq("id", deckId)
      .maybeSingle();
    const deckLesson =
      deckRow?.lessons && !Array.isArray(deckRow.lessons)
        ? deckRow.lessons
        : null;
    const deckMod =
      deckLesson?.modules && !Array.isArray(deckLesson.modules)
        ? deckLesson.modules
        : null;
    if (!deckRow || deckRow.lesson_id !== lessonId || deckMod?.course_id !== courseId) {
      return NextResponse.json(
        { error: "Bộ Flashcard không thuộc khóa học này." },
        { status: 403 }
      );
    }

    const { count: existingCount } = await supabase
      .from("flashcards")
      .select("id", { count: "exact", head: true })
      .eq("deck_id", deckId);

    const startOrder = existingCount ?? 0;
    const insertPayload = rows.map((r, idx) => ({
      deck_id: deckId,
      front_text: r.front_text,
      reading_text: r.reading_text || null,
      han_viet: r.han_viet || null,
      back_meaning: r.back_meaning,
      example_sentence: r.example_sentence || null,
      example_translation: r.example_translation || null,
      sort_order: startOrder + idx,
    }));

    const { data: inserted, error } = await supabase
      .from("flashcards")
      .insert(insertPayload)
      .select("*");
    if (error) {
      return NextResponse.json(
        { error: "Không thể lưu danh sách Flashcard." },
        { status: 500 }
      );
    }

    revalidatePath(`/studio/courses/${courseId}/lessons/${lessonId}`);
    return NextResponse.json({
      importedCount: rows.length,
      insertedCards: inserted ?? [],
    });
  }

  // Import Quiz (có gom nhóm question_groups theo group_key)
  const { assignmentId, lessonId, courseId, rows } = parsed.data;
  const { data: asgRow } = await supabase
    .from("assignments")
    .select("id, course_id")
    .eq("id", assignmentId)
    .maybeSingle();
  if (!asgRow || asgRow.course_id !== courseId) {
    return NextResponse.json(
      { error: "Bài tập Quiz không thuộc khóa học này." },
      { status: 403 }
    );
  }
  const { count: existingGroupCount } = await supabase
    .from("question_groups")
    .select("id", { count: "exact", head: true })
    .eq("assignment_id", assignmentId);
  const { count: existingQuestionCount } = await supabase
    .from("questions")
    .select("id", { count: "exact", head: true })
    .eq("assignment_id", assignmentId);

  const groupMap = new Map<string, string>();
  let nextGroupOrder = existingGroupCount ?? 0;

  // Thu thập các group_key duy nhất
  const uniqueGroups: Array<{ key: string; passage: string }> = [];
  for (const row of rows) {
    const key = row.group_key.trim();
    if (!key) continue;
    const existing = uniqueGroups.find((g) => g.key === key);
    if (!existing) {
      uniqueGroups.push({ key, passage: row.group_passage.trim() });
    } else if (!existing.passage && row.group_passage.trim()) {
      existing.passage = row.group_passage.trim();
    }
  }

  for (const grp of uniqueGroups) {
    const { data: insertedGrp, error: grpErr } = await supabase
      .from("question_groups")
      .insert({
        assignment_id: assignmentId,
        title: grp.key,
        passage_text: grp.passage || null,
        sort_order: nextGroupOrder,
      })
      .select("id")
      .single();

    if (grpErr || !insertedGrp) {
      return NextResponse.json(
        { error: `Không thể tạo nhóm câu hỏi "${grp.key}".` },
        { status: 500 }
      );
    }
    groupMap.set(grp.key, insertedGrp.id);
    nextGroupOrder += 1;
  }

  const startQOrder = existingQuestionCount ?? 0;
  const questionsPayload = rows.map((row, idx) => {
    const converted = convertCsvQuizRowToDbPayload(row);
    const groupId = row.group_key.trim()
      ? groupMap.get(row.group_key.trim()) ?? null
      : null;

    return {
      assignment_id: assignmentId,
      group_id: groupId,
      type: converted.type,
      prompt: row.prompt,
      options_json: asNonNullJson(converted.options_json),
      correct_answer_json: asNonNullJson(converted.correct_answer_json),
      explanation: row.explanation || null,
      points: row.points,
      knowledge_tags: converted.knowledge_tags,
      sort_order: startQOrder + idx,
    };
  });

  const { error: qErr } = await supabase
    .from("questions")
    .insert(questionsPayload);

  if (qErr) {
    return NextResponse.json(
      { error: "Không thể lưu danh sách câu hỏi Quiz." },
      { status: 500 }
    );
  }

  if (lessonId) {
    revalidatePath(`/studio/courses/${courseId}/lessons/${lessonId}`);
  }
  revalidatePath(`/studio/courses/${courseId}/assignments/${assignmentId}`);

  return NextResponse.json({
    importedCount: rows.length,
    groupsCreated: uniqueGroups.length,
  });
}
