-- ============================================================================
-- MANABILMS — IDEMPOTENT JLPT N4 DEMO ENRICHMENT SEED (SPRINT 6 / T-048)
-- ============================================================================
-- Bổ sung đủ 6 dạng câu hỏi Quiz, Slide Canva mẫu, Nhật ký buổi học #1,
-- dữ liệu lỗi sai & câu "Hỏi Sensei" mẫu cho lớp demo `LAN-N4K05`.
-- Chạy an toàn nhiều lần nhờ ON CONFLICT DO NOTHING.
-- ============================================================================

-- 1. Bổ sung Tổng quan bài học vào Bài 1
INSERT INTO public.lesson_blocks (id, lesson_id, type, title, content_json, sort_order)
VALUES (
  '77777777-7777-4777-8777-777777777702',
  '66666666-6666-4666-8666-666666666601',
  'richtext',
  'Mục tiêu & Tóm tắt Bài 1',
  '{"markdown":"### Mục tiêu bài học\n- Nắm vững cách chia **thể khả năng (〜えます / 〜られます)** cho động từ nhóm 1, 2, 3.\n- Sử dụng đúng trợ từ **が** đi kèm với động từ thể khả năng.\n- Luyện tập từ vựng và đọc hiểu ngắn chủ đề năng lực bản thân.\n\n> Giáo viên có thể thay block này bằng link Slide Canva / Google Slides thực tế của lớp."}'::jsonb,
  0
)
ON CONFLICT (id) DO NOTHING;

-- 2. Bổ sung 3 dạng câu hỏi còn thiếu (multi_choice, ordering, matching) vào Quiz Bài 1
INSERT INTO public.questions (
  id, assignment_id, group_id, type, prompt, options_json, correct_answer_json, explanation, knowledge_tags, points, sort_order
)
VALUES
  (
    '99999999-9999-4999-8999-999999999905',
    '88888888-8888-4888-8888-888888888801',
    NULL,
    'multi_choice',
    'Chọn TẤT CẢ các câu dùng đúng trợ từ với thể khả năng:',
    '[{"id":"a","text":"[漢字](かんじ)が[読](よ)めます。"},{"id":"b","text":"[日本語](にほんご)が[話](はな)せます。"},{"id":"c","text":"[車](くるま)に[運転](うんてん)できます。"}]'::jsonb,
    '{"option_ids":["a","b"]}'::jsonb,
    'Với thể khả năng (〜ます -> 〜えます/〜られます), tân ngữ thường đi với trợ từ が.',
    ARRAY['Ngữ pháp', 'Trợ từ'],
    2,
    5
  ),
  (
    '99999999-9999-4999-8999-999999999906',
    '88888888-8888-4888-8888-888888888801',
    NULL,
    'ordering',
    'Sắp xếp các mảnh sau thành câu đúng: 「Tôi có thể nói tiếng Nhật」',
    '{"items":[{"id":"i1","text":"[私](わたし)は"},{"id":"i2","text":"[日本語](にほんご)が"},{"id":"i3","text":"[話](はな)せます"}],"star_position_index":1}'::jsonb,
    '{"ordered_ids":["i1","i2","i3"]}'::jsonb,
    'Thứ tự đúng: 私は → 日本語が → 話せます。',
    ARRAY['Ngữ pháp'],
    2,
    6
  ),
  (
    '99999999-9999-4999-8999-999999999907',
    '88888888-8888-4888-8888-888888888801',
    NULL,
    'matching',
    'Nối từ tiếng Nhật với nghĩa tiếng Việt tương ứng:',
    '{"left_items":[{"id":"l1","text":"[運転](うんてん)"},{"id":"l2","text":"[予約](よやく)"},{"id":"l3","text":"[料理](りょうり)"}],"right_items":[{"id":"r1","text":"Đặt trước"},{"id":"r2","text":"Nấu ăn"},{"id":"r3","text":"Lái xe"}]}'::jsonb,
    '{"pairs":{"l1":"r3","l2":"r1","l3":"r2"}}'::jsonb,
    '運転 = lái xe, 予約 = đặt trước, 料理 = nấu ăn.',
    ARRAY['Từ vựng'],
    2,
    7
  )
ON CONFLICT (id) DO NOTHING;

-- 3. Nhật ký Buổi học #1 mẫu (Điểm danh student@manabilms.dev = present)
INSERT INTO public.class_sessions (
  id, classroom_id, session_number, session_date, title, summary, linked_lesson_ids, linked_assignment_ids, attendance_json
)
VALUES (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  1,
  CURRENT_DATE,
  'Buổi 1: Khai giảng & Ngữ pháp thể Khả năng',
  'Làm quen lớp, ôn cách chia thể khả năng nhóm 1/2/3 và luyện đọc đoạn ngắn. Dặn dò: hoàn thành Quiz Bài 1 và nộp ghi âm Kaiwa trước buổi tới.',
  ARRAY['66666666-6666-4666-8666-666666666601'::uuid],
  ARRAY['88888888-8888-4888-8888-888888888801'::uuid, '88888888-8888-4888-8888-888888888802'::uuid],
  '{"22222222-2222-4222-8222-222222222222":{"status":"present","note":"Phát âm tốt, tích cực giơ tay"}}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

-- 4. Lỗi sai mẫu để test trang Phân tích lỗi sai & Trình chiếu chữa bài Zoom
INSERT INTO public.student_mistakes (
  id, classroom_id, student_id, question_id, wrong_count, consecutive_correct, is_mastered
)
VALUES (
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '22222222-2222-4222-8222-222222222222',
  '99999999-9999-4999-8999-999999999905',
  2,
  0,
  false
)
ON CONFLICT (student_id, classroom_id, question_id) DO NOTHING;

-- 5. Câu "Hỏi Sensei" mẫu
INSERT INTO public.student_bookmarks (
  id, classroom_id, student_id, question_id, note_for_teacher, is_resolved
)
VALUES (
  'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '22222222-2222-4222-8222-222222222222',
  '99999999-9999-4999-8999-999999999905',
  'Sensei ơi, vì sao câu C không dùng trợ từ に được ạ?',
  false
)
ON CONFLICT (student_id, classroom_id, question_id) DO NOTHING;
