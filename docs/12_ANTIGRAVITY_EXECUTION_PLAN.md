# 12. ANTIGRAVITY AGENT EXECUTION PLAN & SPRINT BACKLOG (v1.0 MVP)

> **Hướng dẫn sử dụng cho người vận hành (Human) & Antigravity Coding Agent:**
> - Toàn bộ Phase 1 (`v1.0 MVP`) được chia thành **6 Sprint — 54 Tickets nguyên tử (`T-001` → `T-054`)** xếp theo đúng thứ tự phụ thuộc kỹ thuật.
> - **Mẹo tiết kiệm Context Window trên Antigravity:** Mỗi phiên làm việc, chỉ giao cho Agent **2–4 Ticket liên tiếp trong cùng một Sprint**, và chỉ đính kèm file `00_ANTIGRAVITY_INSTRUCTIONS.md` + các file được liệt kê ở cột `Refs` của Ticket đó.

---

## Prompt Mẫu để Giao việc cho Antigravity Agent

```text
Đọc `manabi-lms-docs/00_ANTIGRAVITY_INSTRUCTIONS.md` và các file được ghi trong cột Refs của các ticket sau trong `12_ANTIGRAVITY_EXECUTION_PLAN.md`:
- Thực hiện tuần tự các ticket: [T-001, T-002, T-003].
- Tuân thủ tuyệt đối Tech Stack, Naming, RLS Security Rules và Data Contracts trong file 10.
- Sau khi hoàn thành từng ticket, chạy `npm run typecheck`, `npm run lint`, và `npm run build` để kiểm chứng Definition of Done trước khi báo cáo kết quả.
```

---

## SPRINT 1 (Tuần 1–2): Foundation, Auth, Multi-Tenant & Layout Shells

| Ticket | Tên công việc | Refs | Dependencies | Acceptance Criteria (AC) |
| :--- | :--- | :--- | :--- | :--- |
| `T-001` | Khởi tạo Next.js 15 + TS + Tailwind + `shadcn/ui` + Fonts | `00`, `04`, `09` | — | Project chạy sạch; cấu hình `Inter` + `Noto Sans JP` trong `layout.tsx`; có `manifest.json` PWA cơ bản; cài sẵn các shadcn primitives (`button`, `card`, `dialog`, `tabs`, `accordion`, `badge`, `input`, `textarea`, `select`, `table`, `toast/sonner`, `sheet`). |
| `T-002` | Thiết lập Supabase Client/Server/Middleware & Env | `00`, `04` | `T-001` | Tạo `src/lib/supabase/client.ts`, `server.ts`, `middleware.ts` dùng `@supabase/ssr`; refresh session cookie tự động; chặn route `/studio/*` và `/learn/*` nếu chưa đăng nhập; có `.env.example`. |
| `T-003` | Áp dụng SQL Migrations & Sinh Database Types | `05`, `06` | `T-002` | Chạy thành công `05_DATABASE_SCHEMA_FULL.sql` và `06_SUPABASE_RLS_AND_AUTH.sql` trên Supabase; tạo `src/types/database.ts`; copy `10_DATA_CONTRACTS_AND_JSON_SCHEMAS.ts` vào `src/lib/schemas/contracts.ts`. |
| `T-004` | Luồng Đăng nhập / Đăng ký (Email + Google OAuth) | `03`, `04`, `09` | `T-002`, `T-003` | Hoàn thiện `/login`, `/register`, `/auth/callback/route.ts`; giữ nguyên query `?redirect=` sau khi login Google; verify trigger tạo bản ghi `profiles` tự động. |
| `T-005` | Luồng Onboarding Dual-Role & Tạo Workspace Giáo viên | `03`, `07`, `09` | `T-004` | Màn hình `/onboarding`: chọn "Tạo Workspace Giáo viên" (tạo `workspaces` với slug tự sinh + preset `skill_tags` theo môn) hoặc "Nhập mã lớp để học" (redirect `/join/[code]`). |
| `T-006` | Dựng App Shell cho Teacher Studio (`/studio`) | `04`, `09` | `T-005` | Sidebar desktop + Drawer mobile, Workspace Switcher, nút chuyển nhanh sang Student Portal (`/learn`), bảo vệ route chỉ cho user có `workspace_members`. |
| `T-007` | Dựng App Shell cho Student Portal (`/learn`) | `04`, `09` | `T-004` | Topbar desktop + Bottom Tab Bar 3 mục trên mobile (`Lớp học`, `Sổ lỗi sai`, `Hồ sơ`), nút chuyển sang Teacher Studio nếu user có Workspace. |
| `T-008` | Trang Cài đặt Workspace (`/studio/settings`) | `07`, `10` | `T-006` | Cho phép giáo viên sửa tên Workspace, bio, chọn môn mặc định, thêm/xóa danh sách `skill_tags` gợi ý. |

---

## SPRINT 2 (Tuần 3–4): Core Utilities, Course Builder & Lesson Delivery

| Ticket | Tên công việc | Refs | Dependencies | Acceptance Criteria (AC) |
| :--- | :--- | :--- | :--- | :--- |
| `T-009` | Xây dựng Safe Furigana Parser & `<FuriganaText />` + Context | `04`, `09` | `T-001` | Parse `[漢字](かんじ)` sang AST không dùng `dangerouslySetInnerHTML`; `<rt className="select-none">`; có `FuriganaProvider` lưu trạng thái bật/tắt vào `localStorage`; viết unit test cho các trường hợp chuỗi thường, nhiều kanji, ký tự đặc biệt `<script>`. |
| `T-010` | Xây dựng Embed URL Whitelist Normalizer & `<EmbedPlayer />` | `04`, `10` | `T-001` | Hỗ trợ chuẩn hóa link share của Canva, Google Slides, PowerPoint Online, YouTube, Vimeo, Google Drive, Loom; từ chối domain lạ; có nút phóng to toàn màn hình & nút "Mở tab mới ↗". |
| `T-011` | Tầng `StorageAdapter` & Upload Media (PDF, Audio, Ảnh nén WebP) | `04`, `06` | `T-003` | Helper upload đúng quy ước path của 3 bucket private (`course-assets`, `submission-media`, `teacher-feedback-audio`), nén ảnh client-side về WebP `<= 300KB`, tạo Signed URL xem an toàn. |
| `T-012` | CRUD Khóa học (`/studio/courses`) & Tính năng Clone Course | `05`, `07`, `10` | `T-006` | Danh sách Grid Card khóa học, tạo/sửa/lưu trữ khóa học kèm cờ `enable_furigana` & `tts_lang`; nút Nhân bản gọi RPC `clone_course` hoạt động trọn vẹn. |
| `T-013` | Course Tree Builder (`/studio/courses/[courseId]`) | `07`, `09` | `T-012` | CRUD `Modules` & `Lessons` inline, gắn `skill_tag`, kéo thả đổi `sort_order` (`@dnd-kit`), cập nhật batch thứ tự lên Supabase. |
| `T-014` | Lesson Blocks Editor (Tab 1 của Lesson Studio) | `07`, `10` | `T-009`, `T-010`, `T-011`, `T-013` | Thêm/sửa/xóa/kéo thả 5 loại block (`slide_embed`, `video_url`, `richtext` có nút chèn nhanh Furigana `Ctrl+Shift+F` + live preview, `pdf`, `audio`). |
| `T-015` | Student Preview Mode cho Course & Lesson | `07`, `08` | `T-014` | Nút "Xem trước như học sinh" hiển thị chính xác giao diện Lesson Viewer (Slide/Video/Furigana/PDF/Audio) mà không cần tạo tài khoản học sinh phụ. |
| `T-016` | Lesson Viewer phía Học sinh & Ghi chú Cá nhân | `08`, `09` | `T-007`, `T-014` | Hoàn thiện `/learn/classrooms/[id]/lessons/[lessonId]`: render tuần tự blocks, nút gạt Furigana toàn cục, audio chỉnh tốc độ `0.75x–1.25x`, Quick Notes auto-save debounce `1.5s` vào `lesson_notes`, nút "Đánh dấu hoàn thành". |

---

## SPRINT 3 (Tuần 5–7): 4-Skill Assignment Engine, Flashcards & Bulk Import

| Ticket | Tên công việc | Refs | Dependencies | Acceptance Criteria (AC) |
| :--- | :--- | :--- | :--- | :--- |
| `T-017` | Flashcard Deck Editor (Tab 2 của Lesson Studio) | `07`, `10` | `T-013` | Thêm/sửa/xóa thẻ inline (`front_text`, `reading_text`, `han_viet`, `back_meaning`, `example_sentence`, `example_translation`, `audio_url`); nghe thử Web Speech TTS. |
| `T-018` | Bulk Import Excel/CSV cho Flashcard | `07`, `10` | `T-017` | Tải `flashcard-template.csv`, upload & parse bằng `papaparse`/`xlsx`, validate bằng `CsvFlashcardRowSchema`, hiện bảng preview xanh/đỏ theo dòng, bulk insert qua `/api/import`. |
| `T-019` | Assignment Manager & Manual Task Editor (Tab 3) | `07`, `10` | `T-013` | Tạo/sửa danh sách bài tập của bài học; cấu hình `manual_task` (tick `allowed_submission_types`: Text, Video URL, Audio Record, Image Upload; nhập `rubric_text` & `sample_answer`). |
| `T-020` | Question Groups Editor (Đọc hiểu & Nghe hiểu) | `07`, `10` | `T-019`, `T-011` | Tạo/sửa/xóa `question_groups` (đoạn văn Furigana, upload Audio MP3 nghe hiểu, nhập Audio Transcript, ảnh minh họa) và gán câu hỏi con vào nhóm. |
| `T-021` | Quiz Question Builder hỗ trợ đủ 6 dạng câu hỏi | `07`, `10` | `T-020` | Form tạo/sửa validation chặt bằng `QuestionPayloadSchema` cho đủ 6 loại: `single_choice`, `multi_choice`, `true_false`, `fill_blank`, `ordering` (hỗ trợ ô `★`), `matching`; có nhập `explanation` và `knowledge_tags[]`. |
| `T-022` | Bulk Import Excel/CSV cho Câu hỏi Quiz (có gom nhóm Đọc hiểu) | `07`, `10` | `T-021` | Tải `quiz-template.csv`, parse & validate bằng `CsvQuizRowSchema`, tự tạo `question_groups` theo cột `group_key`, preview lỗi từng dòng, bulk insert atomic. |
| `T-023` | Server-Side Auto-Grader Engine (`src/lib/grading/auto-grader.ts`) | `04`, `10` | `T-003`, `T-021` | Chấm chính xác 6 dạng câu hỏi (normalize fullwidth/halfwidth/trim cho `fill_blank`, so khớp tập hợp cho `multi_choice`, so khớp mảng thứ tự cho `ordering`, so khớp map cho `matching`); viết đầy đủ Unit Tests cho cả 6 dạng. |
| `T-024` | Anti-Leak Quiz API & Server Actions (Practice & Homework) | `04`, `06`, `08` | `T-023` | `getAssignmentForStudent` lấy câu hỏi qua RPC `get_student_quiz_questions` (không lộ đáp án); `checkSingleQuestionAction` cho chế độ `practice`; `submitQuizAction` chấm toàn bài trên Server, lưu `graded_details_json` và gọi Mistake Engine. |
| `T-025` | Quiz Player UI (6 dạng câu hỏi + Split-View Đọc/Nghe hiểu) | `08`, `09` | `T-024` | PC Split-view 50/50 cuộn độc lập cho `question_group`; Mobile Sticky Collapsible Drawer; đếm ngược tự nộp; Navigator Grid + Flag câu; tự động lưu nháp LocalStorage + debounce 10s lên DB. |
| `T-026` | Màn hình Review Kết quả Quiz & Nút "Hỏi Sensei" | `08`, `09` | `T-025` | Tôn trọng cờ `show_answers_after_due`; hiển thị điểm, câu đúng/sai, Audio Transcript, lời giải chi tiết; nút gắn cờ `student_bookmarks` kèm `note_for_teacher`. |
| `T-027` | Widget Ghi âm Trình duyệt (`<AudioRecorder />` hỗ trợ iOS Safari) | `04`, `08` | `T-011` | `MediaRecorder` tự chọn codec `audio/webm;codecs=opus` hoặc fallback `audio/mp4` (iOS), bitrate 32kbps, đếm giờ tối đa `180s` (HS) / `90s` (GV), nghe lại & ghi lại, upload lên Supabase Storage. |
| `T-028` | Student Manual Task Submission UI (Nói Kaiwa / Viết / Chụp vở) | `08`, `10` | `T-010`, `T-011`, `T-027` | Hiển thị chỉ các input được phép (`text`, `video_url` kèm nút preview iframe kiểm tra link, `audio_record`, `image_upload` tối đa 5 ảnh nén WebP); hiển thị phản hồi + audio sửa phát âm của giáo viên và mở lại form khi `redo_requested`. |
| `T-029` | Student Flashcard Viewer (`/lessons/[lessonId]/flashcards`) | `08`, `09` | `T-017` | Lật thẻ 3D (`Space`), phát âm Audio/Web Speech TTS, phím tắt `1`/`2` đánh dấu `learning`/`known` lưu bảng `flashcard_progress`, lọc "Chỉ thẻ chưa thuộc" & nút xáo trộn. |

---

## SPRINT 4 (Tuần 8–9): Classroom Operations, Grading Queue & Mistake Loop

| Ticket | Tên công việc | Refs | Dependencies | Acceptance Criteria (AC) |
| :--- | :--- | :--- | :--- | :--- |
| `T-030` | Quản lý Lớp học (`/studio/classrooms`) & Mã mời | `07`, `06` | `T-012` | Tạo lớp gắn với 1 `course_id`, tự sinh `invite_code` duy nhất (có thể tùy chỉnh), cấu hình `require_approval`, copy nhanh link `/join/[inviteCode]`. |
| `T-031` | Luồng Học sinh Tham gia Lớp (`/join/[inviteCode]` & Modal) | `03`, `06`, `08` | `T-030` | Tra cứu lớp qua RPC `lookup_classroom_by_invite_code`; gửi yêu cầu vào lớp (`pending` hoặc `active` nếu lớp tắt duyệt tay); xử lý thông báo nếu đã tham gia trước đó. |
| `T-032` | Quản lý Học sinh & Duyệt tay (`/studio/classrooms/[id]/students`) | `07` | `T-031` | Danh sách `Pending` (nút Duyệt / Từ chối) và `Active` (xem % tiến độ, chỉnh sửa `teacher_note` riêng tư, nút Archive học sinh nghỉ). |
| `T-033` | Điều tiết Lộ trình (Drip Unlock) & Deadlines (`/schedule`) | `07`, `06` | `T-030` | Bật/tắt `is_unlocked` và đặt `unlock_at` cho từng Module của lớp; đặt `due_at` và cờ `show_answers_after_due` cho từng Assignment; kiểm chứng RLS chặn học sinh truy cập bài của module đang khóa. |
| `T-034` | Trang Chủ Học sinh (`/learn`) & Lộ trình Accordion (`/learn/classrooms/[id]`) | `08`, `09` | `T-031`, `T-033` | Trang `/learn` hiện thẻ các lớp active (kèm badge sắp hết hạn / cần làm lại) & pending; trang chi tiết lớp hiện thanh % tổng, Resume Card "Tiếp tục học", Accordion từng Module (mở/khóa đúng rule) và trạng thái từng bài. |
| `T-035` | Hàng đợi Chấm bài Siêu tốc (`/studio/grading`) | `07`, `09`, `10` | `T-027`, `T-028`, `T-030` | Split-pane chấm bài `submitted` FIFO; lọc theo lớp/bài tập; xem Video embed, nghe Audio chỉnh tốc độ, Gallery ảnh có **Zoom + Xoay 90°**; nhập điểm, chọn `Đạt`/`Làm lại`, nhận xét mẫu bấm nhanh, ghi âm phản hồi <=90s; phím tắt **`Ctrl+Enter` Lưu & Bài kế tiếp**. |
| `T-036` | Smart Mistake Engine (`src/lib/grading/mistake-engine.ts`) | `03`, `08` | `T-024` | Tự động upsert `student_mistakes` khi làm sai quiz (`wrong_count += 1, consecutive_correct = 0, is_mastered = false`); khi ôn lại đúng tăng `consecutive_correct` (chỉ tính nếu cách `last_reviewed_at >= 30 phút`); đạt `>= 2` chuyển `is_mastered = true`. |
| `T-037` | Trang Sổ tay Lỗi sai & Luyện theo Điểm yếu (`/learn/mistakes`) | `08`, `09` | `T-036` | Thống kê câu chưa khắc phục vs đã làm chủ; bảng Bản đồ điểm yếu theo `knowledge_tags`; phiên luyện nhanh 10 câu hay sai nhất hoặc luyện riêng theo 1 tag, hiển thị tiến trình thoát lỗi `1/2 → 2/2 Mastered`. |

---

## SPRINT 5 (Tuần 10–11): Teacher Analytics, Session Log & Zalo Report

| Ticket | Tên công việc | Refs | Dependencies | Acceptance Criteria (AC) |
| :--- | :--- | :--- | :--- | :--- |
| `T-038` | Studio Dashboard Tổng quan (`/studio`) | `07` | `T-032`, `T-035` | Hiển thị chính xác 4 KPI Cards clickable (`Bài chờ chấm`, `HS chờ duyệt`, `Câu Hỏi Sensei`, `Lớp đang chạy`) và danh sách lớp kèm tỷ lệ hoàn thành bài gần nhất. |
| `T-039` | Ma trận Tiến độ Lớp học (`Progress Matrix`) | `07`, `09` | `T-034`, `T-035` | Bảng Sticky-left tên học sinh × cột các bài tập của module đã mở; tô đủ 5 màu trạng thái (`Xanh lá`, `Xanh dương`, `Cam`, `Đỏ quá hạn`, `Xám`); click ô xanh dương mở ngay bài đó ở Grading Queue; click tên HS mở Side Drawer chi tiết cá nhân. |
| `T-040` | Tab Phân tích Lỗi sai Lớp & Chế độ Trình chiếu Zoom (`/analytics`) | `07` | `T-026`, `T-036` | Tổng hợp Top câu cả lớp sai nhiều nhất (lọc theo Module/Quiz) + nút **Trình chiếu chữa bài** (modal chữ to rõ để share Zoom); danh sách câu học sinh gắn cờ **"Hỏi Sensei"** kèm nút "Đánh dấu đã giải đáp". |
| `T-041` | Nhật ký Buổi học & Điểm danh 1 chạm (`/sessions` — Teacher & Student) | `07`, `08`, `10` | `T-032` | Giáo viên tạo buổi học (ngày, nội dung, gắn link bài học/BTVN, điểm danh mặc định toàn bộ `present`, bấm 1 chạm đổi trạng thái nghỉ/muộn); Học sinh xem Timeline buổi học tại `/learn/classrooms/[id]/sessions` để tự học bù khi nghỉ. |
| `T-042` | Tính năng "Copy Báo cáo nhanh ra Zalo" (Cá nhân & Cả lớp) | `07` | `T-039`, `T-040` | Modal chọn mẫu báo cáo cá nhân (gửi phụ huynh) hoặc nhắc bài tập cả lớp; cho phép sửa nhẹ lời nhận xét trước khi bấm **Copy to Clipboard** (đúng format chuẩn đẹp trong `07_FEATURE_SPEC_TEACHER_STUDIO.md`). |

---

## SPRINT 6 (Tuần 12): Hardening, Mobile UX Polish, Security QA & Launch

| Ticket | Tên công việc | Refs | Dependencies | Acceptance Criteria (AC) |
| :--- | :--- | :--- | :--- | :--- |
| `T-043` | Kiểm thử Chéo Bảo mật Multi-Tenant & Anti-Leak | `00`, `06` | All Sprint 1–5 | Viết script/checklist kiểm chứng thực tế: (1) Teacher A không đọc/sửa/xóa được Course/Classroom/Submission của Teacher B; (2) Học sinh không truy cập được Module đang khóa; (3) Kiểm tra DevTools Network Tab xác nhận `correct_answer_json` & `explanation` hoàn toàn không xuất hiện khi đang làm Homework; (4) Storage Signed URL hết hạn đúng chuẩn. |
| `T-044` | Kiểm thử & Tối ưu Mobile Viewport (375px) + iOS Safari Audio | `04`, `08`, `09` | All Sprint 1–5 | Test thực tế trên iPhone Safari & Android Chrome: ghi âm giọng nói phát lại mượt trên cả 2 HĐH, Sticky Passage đọc hiểu không bị tràn màn hình, mọi nút >= 44px, không lỗi horizontal scroll. |
| `T-045` | Loading Skeletons, Empty States & Error Boundaries Toàn App | `00`, `09` | All Sprint 1–5 | Mọi route đều có `loading.tsx`, `error.tsx`, trạng thái trống có nút CTA hướng dẫn rõ ràng, toast thông báo lỗi mạng thân thiện bằng tiếng Việt. |
| `T-046` | Tiện ích Dọn dẹp Media hết hạn (Storage Hygiene) | `04`, `05` | `T-011`, `T-035` | Server Action / Scheduled Cron kiểm tra các submission có `media_expires_at < NOW()`, xóa file trong `submission-media` và `teacher-feedback-audio` nhưng giữ nguyên điểm & nhận xét text. |
| `T-047` | Landing Page Tối giản (`/`) & Tài liệu Hướng dẫn Nhanh | `01`, `09` | `T-004` | Trang chủ `/` giới thiệu gọn lợi ích cho Giáo viên độc lập & Học sinh, nút Đăng nhập / Tạo Workspace / Nhập mã lớp. |
| `T-048` | Seed Data Mẫu Tiếng Nhật N4 & Deploy Production | `00`, `04` | `T-043..T-047` | Script seed 1 khóa mẫu *JLPT N4 Demo* (2 tuần, Slide Canva mẫu, Flashcard, Quiz đủ 6 dạng + bài đọc hiểu + bài Kaiwa) để giáo viên mới vào thử nghiệm ngay; cấu hình Vercel Production + Domain + Supabase Auth Redirect URLs + Backup DB. |

---

## Backlog Tham chiếu cho các Phase Tiếp theo (Post-MVP Roadmap Tickets)

*Chỉ kích hoạt sau khi Phase 1 đã chạy thực tế ổn định với lớp học:*
- **Phase 2 (v1.5):** `T-049` SRS 5 cấp độ & Dashboard Thời điểm vàng | `T-050` KanjiVG Stroke Practice Canvas | `T-051` Question Bank + Phòng thi thử JLPT & Biểu đồ Radar | `T-052` Từ điển tĩnh 1 chạm trong bài đọc | `T-053` Gamification nội bộ lớp (Streak, Quests, Weekly Leaderboard).
- **Phase 3 (v2.0):** `T-054` Quản lý Học phí & VietQR Webhook đối soát | `T-055` Phân quyền Trợ giảng (TA) | `T-056` Cổng Phụ huynh (Link + PIN) & Custom Branding Subdomain.
- **Phase 4 (v3.0):** `T-057` AI Adapter Layer (Giải thích ngữ pháp có cache + AI sinh câu hỏi nháp + Chấm phát âm Shadowing) | `T-058` Đóng gói Mobile App (Capacitor/RN) + Push Notification + Offline Mode + Live Battle Quiz.
