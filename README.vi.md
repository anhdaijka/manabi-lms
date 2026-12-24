[English](./README.md) | Tiếng Việt | [日本語](./README.ja.md)

# ManabiLMS

ManabiLMS là micro-LMS dành cho giáo viên ngoại ngữ độc lập và lớp học quy mô nhỏ. Hệ thống hỗ trợ chuyên sâu cho tiếng Nhật (phân tích cú pháp Furigana, flashcard, nhóm câu đọc/nghe hiểu, quiz tự chấm 6 dạng, sổ lỗi sai ôn tập ngắt quãng) cùng cơ chế mở khóa bài theo lịch, chấm bài nói/viết thủ công và theo dõi tiến độ từng lớp.

## Công nghệ sử dụng

- **Framework:** Next.js 16.5 (App Router, Turbopack, Cache Components), React 19, TypeScript
- **UI:** Tailwind CSS v4, shadcn/ui (`@base-ui/react`), Lucide icons, `@dnd-kit`, Sonner
- **Backend:** Supabase (PostgreSQL, Auth, Storage, Row-Level Security, `SECURITY DEFINER` RPCs)
- **Dữ liệu & Tiện ích:** Zod v4, React Hook Form, PapaParse, SheetJS (`xlsx`), `browser-image-compression`

## Phạm vi đã triển khai

### Teacher Studio (`/studio`)

- **Soạn giáo trình:** Khóa học, module và bài học hỗ trợ kéo thả sắp xếp thứ tự và nhân bản khóa học.
- **Block bài học:** Markdown kèm cú pháp Furigana `[Kanji](cách đọc)` (không dùng `dangerouslySetInnerHTML`), nhúng Canva / Google Slides / PowerPoint Online / YouTube / Vimeo / Loom / Drive, PDF và audio.
- **Flashcard & Quiz:** Trình biên tập bộ thẻ, 6 dạng câu hỏi (`single_choice`, `multi_choice`, `true_false`, `fill_blank`, `ordering`, `matching`), nhóm ngữ cảnh đọc/nghe (`question_groups`) và import hàng loạt từ CSV/XLSX.
- **Quản lý lớp học:** Mã mời, bật/tắt duyệt học viên thủ công, khôi phục học viên đã lưu trữ, mở khóa module theo từng lớp (`is_unlocked` / `unlock_at`), đặt hạn nộp và quy tắc ẩn đáp án tới sau hạn.
- **Vận hành & Chấm bài:** Nhật ký buổi học và điểm danh, hàng đợi chấm bài nói/viết (tab `Chờ chấm` / `Đã chấm / Làm lại`, ghi âm nhận xét, yêu cầu làm lại), bảng điểm tiến độ kèm xuất Excel (`.xlsx`), mẫu báo cáo/nhắc bài Zalo, phân tích lỗi sai và chế độ trình chiếu chữa bài trên Zoom.

### Cổng Học sinh (`/learn`)

- **Lộ trình & Bài học:** Thực thi khóa module theo lịch, điều hướng Trước/Sau xuyên suốt các module đã mở khóa, ghi chú cá nhân và nút bật/tắt Furigana.
- **Flashcard:** Thẻ lật 3D, đổi chiều học (`Từ → Nghĩa` / `Nghĩa → Từ`), phát âm TTS/audio, phím tắt bàn phím và chế độ kiểm tra nhanh.
- **Làm Quiz:** Đủ 6 dạng câu hỏi kèm đoạn văn/audio nhóm, giới hạn số lượt kiểm tra câu luyện tập (`max_practice_checks`), đồng hồ lưu trạng thái, xáo trộn câu hỏi/đáp án theo seed, khôi phục bài nháp, xem chữa bài và đánh dấu câu "Hỏi Sensei".
- **Nộp bài Nói/Viết:** Ghi âm trực tiếp trên trình duyệt, tải ảnh (tự nén) kèm xem phóng to và gửi link video. Tự điền sẵn văn bản/video cũ khi giáo viên yêu cầu làm lại.
- **Sổ lỗi sai (`/learn/mistakes`):** Luyện lại tương tác đủ 6 dạng câu hỏi kèm ngữ cảnh nhóm, thời gian chờ 30 phút sau lần đúng đầu tiên, đánh dấu thành thạo sau 2 lần đúng liên tiếp và thống kê theo từng lớp. Chuỗi ngày học (streak) được cập nhật tự động bằng trigger DB.

### Bảo mật & Cô lập dữ liệu

- Bật Row-Level Security (RLS) trên toàn bộ bảng dữ liệu.
- Học sinh không thể truy vấn trực tiếp `questions`, `question_groups` hay `class_sessions`; mọi truy cập đi qua các hàm `SECURITY DEFINER` RPC (`get_student_quiz_questions`, `get_student_question_groups`, `check_practice_question`, `grade_and_submit_quiz`, `get_student_mistake_questions`, `review_mistake_question`, `get_student_class_sessions`).
- Đáp án và giải thích chỉ được trả về khi `are_assignment_answers_unlocked` hợp lệ.
- Module đang khóa được chặn ở cả RLS lẫn RPC phía server thông qua `can_student_access_assignment`.
- Storage policy giới hạn quyền đọc `teacher-feedback-audio` cho đúng học sinh sở hữu bài nộp và cho phép giáo viên xóa file trong `submission-media`.

## Cấu trúc thư mục

```text
src/
  app/          Các trang Next.js App Router (/studio, /learn, /join, /api, auth)
  components/   UI components (studio, learn, shared, auth, ui)
  lib/          Supabase client, server actions, parsers, grader, tiện ích
  types/        Kiểu dữ liệu database sinh từ Supabase
  proxy.ts      Route protection proxy (Next.js 16)
scripts/        Script kiểm thử bảo mật QA và SQL seed dữ liệu mẫu JLPT N4
docs/           Tài liệu đặc tả, SQL schema/RLS, kiến trúc và checklist triển khai
```

## Chạy môi trường Local

### Yêu cầu

- Node.js 20+
- Một project Supabase

### Cài đặt

1. Sao chép `.env.example` thành `.env.local` và điền:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (hoặc `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `SUPABASE_SERVICE_ROLE_KEY` (chỉ dùng phía server)
   - `NEXT_PUBLIC_APP_URL` (VD: `http://localhost:3000`)
2. Chạy các file SQL schema và RLS trên SQL Editor của Supabase:
   - `docs/05_DATABASE_SCHEMA_FULL.sql`
   - `docs/06_SUPABASE_RLS_AND_AUTH.sql`
   - Dữ liệu mẫu tùy chọn: `scripts/seed-demo-n4.sql`
3. Cài package và chạy server:

```bash
npm install
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000).

## Kiểm thử & Xác minh

```bash
npm run typecheck
npm run lint
npm run build
```

Chạy unit test (Node native test runner):

```bash
node --test src/lib/parsers/furigana.test.ts src/lib/parsers/embed-url.test.ts src/lib/grading/auto-grader.test.ts src/lib/grading/mistake-engine.test.ts src/lib/utils/zalo-report.test.ts src/lib/storage/hygiene.test.ts src/lib/utils/quiz-helpers.test.ts src/lib/utils/flashcard-quiz.test.ts
```

Chạy kiểm tra bảo mật RLS & RPC trên instance Supabase đã cấu hình:

```bash
node scripts/security-qa.mjs
```

## Tài liệu

- [docs/README.md](./docs/README.md) — Danh mục tài liệu đặc tả và kiến trúc
- [docs/DEPLOYMENT_CHECKLIST.md](./docs/DEPLOYMENT_CHECKLIST.md) — Checklist triển khai production
