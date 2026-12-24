"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { QuestionPayloadSchema } from "@/lib/schemas/contracts";
import type { ActionResult } from "@/lib/actions/workspaces";
import type { Json } from "@/types/database";

function asNonNullJson(value: unknown): NonNullable<Json> {
  return JSON.parse(JSON.stringify(value)) as NonNullable<Json>;
}

/**
 * Tạo nhanh 1 khóa học mẫu JLPT N4 (2 tuần, Slide Canva mẫu, Flashcard,
 * Quiz đủ 6 dạng câu hỏi + bài đọc hiểu + bài tập Kaiwa) để giáo viên trải nghiệm ngay.
 */
export async function seedDemoN4CourseAction(
  workspaceId: string
): Promise<ActionResult<{ courseId: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "owner") {
    return {
      ok: false,
      error: "Chỉ chủ Workspace mới có thể nạp khóa học mẫu.",
    };
  }

  // 1. Course
  const { data: course, error: courseErr } = await supabase
    .from("courses")
    .insert({
      workspace_id: workspaceId,
      title: "JLPT N4 — Khóa học mẫu (Demo 4 kỹ năng)",
      description:
        "Khóa mẫu 2 tuần tích hợp sẵn Slide Canva, Flashcard từ vựng, Quiz đủ 6 dạng câu hỏi (có đoạn đọc hiểu) và bài tập nói Kaiwa.",
      subject_type: "japanese",
      level_tag: "N4",
      settings_json: asNonNullJson({
        enable_furigana: true,
        enable_tts: true,
        tts_lang: "ja-JP",
      }),
    })
    .select("id")
    .single();

  if (courseErr || !course) {
    return { ok: false, error: "Không thể tạo khóa học mẫu." };
  }

  // 2. Modules
  const { data: modRows, error: modErr } = await supabase
    .from("modules")
    .insert([
      {
        course_id: course.id,
        title: "Tuần 1: Ngữ pháp thể Khả năng & Đọc hiểu",
        description: "Nắm chắc cấu trúc 〜ことができる, đọc hiểu đoạn văn ngắn.",
        sort_order: 1,
      },
      {
        course_id: course.id,
        title: "Tuần 2: Luyện nghe & Kaiwa thực chiến",
        description: "Ứng dụng mẫu câu giao tiếp hàng ngày và phản xạ nói.",
        sort_order: 2,
      },
    ])
    .select("id, sort_order")
    .order("sort_order", { ascending: true });

  if (modErr || !modRows || modRows.length < 2) {
    return { ok: false, error: "Không thể tạo module mẫu." };
  }

  const [mod1, mod2] = modRows;

  // 3. Lessons
  const { data: lessonRows, error: lessonErr } = await supabase
    .from("lessons")
    .insert([
      {
        module_id: mod1.id,
        title: "Bài 1: Ngữ pháp thể Khả năng & Từ vựng N4",
        skill_tag: "Ngữ pháp",
        estimated_minutes: 30,
        sort_order: 1,
      },
      {
        module_id: mod1.id,
        title: "Bài 2: Thực hành Đọc hiểu & Nói Kaiwa",
        skill_tag: "Kaiwa",
        estimated_minutes: 25,
        sort_order: 2,
      },
      {
        module_id: mod2.id,
        title: "Bài 3: Tổng hợp nghe hiểu đời sống",
        skill_tag: "Nghe hiểu",
        estimated_minutes: 35,
        sort_order: 1,
      },
    ])
    .select("id, sort_order, module_id");

  if (lessonErr || !lessonRows || lessonRows.length < 3) {
    return { ok: false, error: "Không thể tạo bài học mẫu." };
  }

  const lesson1 = lessonRows.find(
    (l) => l.module_id === mod1.id && l.sort_order === 1
  )!;
  const lesson2 = lessonRows.find(
    (l) => l.module_id === mod1.id && l.sort_order === 2
  )!;
  const lesson3 = lessonRows.find((l) => l.module_id === mod2.id)!;

  // 4. Lesson blocks (Overview + Furigana RichText)
  await supabase.from("lesson_blocks").insert([
    {
      lesson_id: lesson1.id,
      type: "richtext",
      title: "Mục tiêu & Giới thiệu Bài 1",
      content_json: asNonNullJson({
        markdown:
          "### Mục tiêu bài học\n- Nắm vững cách chia **thể Khả năng ([可能形](かのうけい))** cho động từ nhóm 1, 2, 3.\n- Đọc hiểu đoạn văn ngắn về sở thích & năng lực.\n- Ôn 5 từ vựng cốt lõi qua **Flashcard** và **Trắc nghiệm nhanh**.\n\n> Mẹo: Bạn có thể thay block này bằng **Slide Canva / Google Slides** hoặc **Video YouTube** thật trong Teacher Studio.",
      }),
      sort_order: 1,
    },
    {
      lesson_id: lesson1.id,
      type: "richtext",
      title: "Tóm tắt ngữ pháp thể Khả năng",
      content_json: asNonNullJson({
        markdown:
          "### 1. Cấu trúc [可能形](かのうけい) (Thể khả năng)\n\nDùng để diễn tả năng lực hoặc khả năng làm một việc gì đó:\n- [私](わたし)は[日本語](にほんご)を[話](はな)すことができます。\n- [漢字](かんじ)が[読](よ)めます。\n\n### 2. Lưu ý trợ từ\nKhi chuyển sang thể khả năng, trợ từ **を** thường được chuyển thành **が**.",
      }),
      sort_order: 2,
    },
    {
      lesson_id: lesson3.id,
      type: "richtext",
      title: "Hướng dẫn luyện nghe tuần 2",
      content_json: asNonNullJson({
        markdown:
          "Hãy nghe tối thiểu 2 lần: lần 1 bắt ý chính, lần 2 bật transcript để đối chiếu từ mới như [約束](やくそく), [準備](じゅんび).",
      }),
      sort_order: 1,
    },
  ]);

  // 5. Flashcard deck & 5 cards
  const { data: deck } = await supabase
    .from("flashcard_decks")
    .insert({
      lesson_id: lesson1.id,
      title: "Từ vựng N4 — Bài 1 (Thể Khả năng)",
      description: "5 từ vựng cơ bản có phiên âm Hán Việt & câu ví dụ.",
    })
    .select("id")
    .single();

  if (deck) {
    await supabase.from("flashcards").insert([
      {
        deck_id: deck.id,
        front_text: "勉強する",
        reading_text: "べんきょうする",
        han_viet: "MIỄN CƯỜNG",
        back_meaning: "Học tập",
        example_sentence: "[毎日](まいにち)[日本語](にほんご)を[勉強](べんきょう)します。",
        example_translation: "Mỗi ngày tôi học tiếng Nhật.",
        sort_order: 1,
      },
      {
        deck_id: deck.id,
        front_text: "運転する",
        reading_text: "うんてんする",
        han_viet: "VẬN CHUYỂN",
        back_meaning: "Lái xe",
        example_sentence: "[車](くるま)を[運転](うんてん)できます。",
        example_translation: "Tôi có thể lái xe ô tô.",
        sort_order: 2,
      },
      {
        deck_id: deck.id,
        front_text: "料理",
        reading_text: "りょうり",
        han_viet: "LIỆU LÝ",
        back_meaning: "Món ăn / Nấu ăn",
        example_sentence: "[日本](にほん)[料理](りょうり)が[作](つく)れます。",
        example_translation: "Tôi có thể nấu món Nhật.",
        sort_order: 3,
      },
      {
        deck_id: deck.id,
        front_text: "予約する",
        reading_text: "よやくする",
        han_viet: "DỰ ƯỚC",
        back_meaning: "Đặt trước",
        example_sentence: "レストランを[予約](よやく)しました。",
        example_translation: "Tôi đã đặt trước nhà hàng.",
        sort_order: 4,
      },
      {
        deck_id: deck.id,
        front_text: "約束",
        reading_text: "やくそく",
        han_viet: "ƯỚC THÚC",
        back_meaning: "Cuộc hẹn / Lời hứa",
        example_sentence: "[友達](ともだち)と[約束](やくそく)があります。",
        example_translation: "Tôi có hẹn với bạn.",
        sort_order: 5,
      },
    ]);
  }

  // 6. Quiz Assignment with 1 reading group + all 6 question types
  const { data: quizAsg } = await supabase
    .from("assignments")
    .insert({
      course_id: course.id,
      lesson_id: lesson1.id,
      title: "Quiz Mẫu: Đủ 6 dạng câu hỏi JLPT N4",
      instructions: "Bài kiểm tra minh họa đủ 6 dạng câu hỏi & đoạn văn đọc hiểu.",
      type: "quiz",
      quiz_mode: "homework",
      max_score: 10,
      sort_order: 1,
      config_json: asNonNullJson({
        shuffle_questions: false,
        shuffle_options: false,
        time_limit_minutes: 15,
        max_attempts: 3,
      }),
    })
    .select("id")
    .single();

  if (quizAsg) {
    const { data: group } = await supabase
      .from("question_groups")
      .insert({
        assignment_id: quizAsg.id,
        title: "Đoạn văn đọc hiểu ngắn",
        passage_text:
          "[田中](たなか)さんは[先週](せんしゅう)から[日本](にほん)[料理](りょうり)の[教室](きょうしつ)に[通](かよ)っています。[今](いま)はすしとラーメンが[作](つく)れます。[来月](らいげつ)、[家族](かぞく)のために[料理](りょうり)を[作](つく)る[予定](よてい)です。",
        sort_order: 1,
      })
      .select("id")
      .single();

    const rawQuestions = [
      {
        group_id: group?.id ?? null,
        prompt: "[田中](たなか)さんは[今](いま)、[何](なに)が[作](つく)れますか。",
        explanation: "Trong đoạn văn có câu: 今はすしとラーメンが作れます。",
        knowledge_tags: ["Đọc hiểu"],
        points: 2,
        sort_order: 1,
        payload: QuestionPayloadSchema.parse({
          type: "single_choice",
          options_json: [
            { id: "a", text: "すしとラーメン" },
            { id: "b", text: "カレーとうどん" },
            { id: "c", text: "てんぷらだけ" },
            { id: "d", text: "まだ[何](なに)も[作](つく)れません" },
          ],
          correct_answer_json: { option_id: "a" },
        }),
      },
      {
        group_id: null,
        prompt: "Chọn TẤT CẢ các câu dùng đúng trợ từ với thể khả năng:",
        explanation: "Với thể khả năng, tân ngữ thường đi với trợ từ が.",
        knowledge_tags: ["Ngữ pháp", "Trợ từ"],
        points: 2,
        sort_order: 2,
        payload: QuestionPayloadSchema.parse({
          type: "multi_choice",
          options_json: [
            { id: "a", text: "[漢字](かんじ)が[読](よ)めます。" },
            { id: "b", text: "[日本語](にほんご)が[話](はな)せます。" },
            { id: "c", text: "[車](くるま)に[運転](うんてん)できます。" },
          ],
          correct_answer_json: { option_ids: ["a", "b"] },
        }),
      },
      {
        group_id: group?.id ?? null,
        prompt: "[田中](たなか)さんは[先週](せんしゅう)から[料理](りょうり)[教室](きょうしつ)に[通](かよ)っています。",
        explanation: "Đúng với câu đầu tiên của đoạn đọc hiểu.",
        knowledge_tags: ["Đọc hiểu"],
        points: 1,
        sort_order: 3,
        payload: QuestionPayloadSchema.parse({
          type: "true_false",
          correct_answer_json: { value: true },
        }),
      },
      {
        group_id: null,
        prompt: "Điền cách đọc Hiragana của [約束](やくそく):",
        explanation: "約束 đọc là やくそく (Hán Việt: ƯỚC THÚC).",
        knowledge_tags: ["Từ vựng", "Kanji"],
        points: 1,
        sort_order: 4,
        payload: QuestionPayloadSchema.parse({
          type: "fill_blank",
          options_json: { placeholder: "Nhập hiragana...", case_sensitive: false },
          correct_answer_json: { accepted_answers: ["やくそく", "約束"] },
        }),
      },
      {
        group_id: null,
        prompt: "Sắp xếp các mảnh sau thành câu đúng: 「Tôi có thể nói tiếng Nhật」",
        explanation: "Thứ tự đúng: 私は → 日本語が → 話せます。",
        knowledge_tags: ["Ngữ pháp"],
        points: 2,
        sort_order: 5,
        payload: QuestionPayloadSchema.parse({
          type: "ordering",
          options_json: {
            items: [
              { id: "i1", text: "[私](わたし)は" },
              { id: "i2", text: "[日本語](にほんご)が" },
              { id: "i3", text: "[話](はな)せます" },
            ],
            star_position_index: 1,
          },
          correct_answer_json: { ordered_ids: ["i1", "i2", "i3"] },
        }),
      },
      {
        group_id: null,
        prompt: "Nối từ tiếng Nhật với nghĩa tiếng Việt tương ứng:",
        explanation: "運転=lái xe, 予約=đặt trước, 料理=nấu ăn.",
        knowledge_tags: ["Từ vựng"],
        points: 2,
        sort_order: 6,
        payload: QuestionPayloadSchema.parse({
          type: "matching",
          options_json: {
            left_items: [
              { id: "l1", text: "[運転](うんてん)" },
              { id: "l2", text: "[予約](よやく)" },
              { id: "l3", text: "[料理](りょうり)" },
            ],
            right_items: [
              { id: "r1", text: "Đặt trước" },
              { id: "r2", text: "Nấu ăn" },
              { id: "r3", text: "Lái xe" },
            ],
          },
          correct_answer_json: {
            pairs: { l1: "r3", l2: "r1", l3: "r2" },
          },
        }),
      },
    ];

    await supabase.from("questions").insert(
      rawQuestions.map((q) => ({
        assignment_id: quizAsg.id,
        group_id: q.group_id,
        type: q.payload.type,
        prompt: q.prompt,
        options_json: asNonNullJson(q.payload.options_json),
        correct_answer_json: asNonNullJson(q.payload.correct_answer_json),
        explanation: q.explanation,
        knowledge_tags: q.knowledge_tags,
        points: q.points,
        sort_order: q.sort_order,
      }))
    );
  }

  // 7. Manual Kaiwa Task
  await supabase.from("assignments").insert({
    course_id: course.id,
    lesson_id: lesson2.id,
    title: "Kaiwa Tuần 1: Giới thiệu khả năng bản thân",
    instructions: "Ghi âm 30–60 giây nói về 2 việc bạn có thể làm bằng tiếng Nhật.",
    type: "manual_task",
    quiz_mode: "homework",
    max_score: 10,
    sort_order: 1,
    config_json: asNonNullJson({
      allowed_submission_types: ["audio_record", "text", "image_upload"],
      rubric_text: "Đúng ngữ pháp thể khả năng (3đ), phát âm rõ (4đ), trôi chảy (3đ).",
      sample_answer: "私は日本語が少し話せます。日本料理も作れます。",
    }),
  });

  revalidatePath("/studio/courses");
  revalidatePath("/studio");
  return { ok: true, data: { courseId: course.id } };
}
