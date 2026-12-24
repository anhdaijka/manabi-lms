# 00. ANTIGRAVITY AGENT MASTER GUIDE & CODING STANDARDS

> **Mục đích tài liệu:** Đây là tài liệu định hướng gốc (Master Context) dành cho Coding Agent trên Antigravity trước khi viết bất kỳ dòng code nào cho dự án **ManabiLMS**. Agent BẮT BUỘC đọc file này đầu tiên, sau đó chỉ nạp thêm các file spec liên quan đến Ticket đang thực thi để tối ưu context window.

---

## 1. Tóm tắt dự án (Project Elevator Pitch)
- **Tên mã dự án:** `ManabiLMS` (Micro-LMS & Interactive Homework Platform cho Giáo viên / Gia sư độc lập).
- **Mô hình:** Multi-tenant SaaS (Workspace-based). Mỗi giáo viên sở hữu 1 Workspace riêng để quản lý giáo trình, lớp học và học sinh; 1 tài khoản email có thể vừa là `Teacher` ở Workspace của mình vừa là `Student` ở lớp của giáo viên khác.
- **Chiến lược chuyên môn:** **Subject-Agnostic Core + Language Feature Flags**. Lõi dùng chung cho mọi môn học (Tiếng Nhật, Tiếng Anh, Toán, Tin học...), nhưng có bộ tiện ích chuyên sâu bậc nhất cho **Tiếng Nhật (JLPT N5–N1, 4 kỹ năng Nghe-Nói-Đọc-Viết, Furigana, Question Groups)**.
- **Nguyên tắc chi phí MVP:** Vận hành gần như `$0/tháng` lúc khởi đầu.
  - **KHÔNG tích hợp AI API ở Phase 1 (v1.0)** — chỉ thiết kế sẵn slot dữ liệu/interface cho Phase 4 (v3.0).
  - **KHÔNG tự host Video Streaming Server** — sử dụng Embed URL (Canva, Google Slides, PowerPoint Online, YouTube Unlisted, Google Drive, Loom).
  - **KHÔNG làm cổng thanh toán tự động ở Phase 1** — giáo viên thu học phí ngoài và duyệt học sinh bằng Invite Code / Manual Approval.

---

## 2. Tech Stack Cố Định (Do NOT Deviate)

| Tầng | Công nghệ chuẩn | Ghi chú bắt buộc |
| :--- | :--- | :--- |
| **Framework** | Next.js 15+ (App Router, TypeScript strict mode) | Ưu tiên React Server Components (RSC) cho đọc dữ liệu, Server Actions cho mutations đơn giản, Route Handlers cho Upload/CSV/Webhooks. |
| **Styling & UI** | Tailwind CSS + `shadcn/ui` + `lucide-react` | Thiết kế Mobile-first Responsive + PWA manifest. Font hỗ trợ tốt tiếng Việt & tiếng Nhật (`Inter` + `Noto Sans JP`). |
| **Backend & DB** | Supabase (PostgreSQL + Auth + Storage + RLS) | Sử dụng `@supabase/ssr` cho Server/Client components. Mọi query phải tuân thủ RLS; chỉ dùng `service_role` trong các tác vụ admin/webhook có kiểm soát chặt. |
| **Validation** | `zod` + `react-hook-form` | Dùng chung schema trong `src/lib/schemas/` cho cả Client Form và Server Action. |
| **Media & Files** | Supabase Storage (MVP) / Cloudflare R2 (v1.5+) | Ảnh upload từ học sinh PHẢI nén phía Client về WebP (`<= 300KB`) trước khi đẩy lên Storage. Audio ghi âm giới hạn thời lượng (`<= 180s`). |
| **Data Tables & Charts** | `@tanstack/react-table`, `recharts` (v1.5+) | Dùng cho Progress Matrix, Grading Queue và Analytics. |
| **CSV / Excel Import** | `papaparse` hoặc `xlsx` (SheetJS) | Parse & preview lỗi validation trước khi bulk insert vào DB. |

---

## 3. Bản đồ Tài liệu Dự án (Documentation Map)

| File | Nội dung chính | Khi nào Agent cần đọc |
| :--- | :--- | :--- |
| `00_ANTIGRAVITY_INSTRUCTIONS.md` | Quy tắc kiến trúc, Coding rules, DoD | Luôn đọc đầu tiên |
| `01_PRODUCT_VISION_AND_PRD.md` | Tầm nhìn, định vị, chức năng MVP & Future, NFRs | Khi cần hiểu bối cảnh nghiệp vụ |
| `02_PHASE_ROADMAP_V1_TO_V3.md` | Phân chia Phase v1.0 → v3.0, giới hạn scope | Trước khi thiết kế hoặc tránh làm lố scope |
| `03_USER_PERSONAS_AND_FLOWS.md` | Vai trò người dùng, End-to-End flows, Edge cases | Khi build luồng màn hình & kiểm thử UX |
| `04_SYSTEM_ARCHITECTURE.md` | Kiến trúc Next.js, Media pipeline, Furigana parser | Khi setup dự án & viết core utilities |
| `05_DATABASE_SCHEMA_FULL.sql` | Toàn bộ bảng SQL (MVP + Future markers) | Khi tạo migration DB |
| `06_SUPABASE_RLS_AND_AUTH.sql` | RLS policies Multi-tenant, Auth & Storage rules | Khi cấu hình bảo mật & phân quyền |
| `07_FEATURE_SPEC_TEACHER_STUDIO.md` | Spec chi tiết phân hệ Giáo viên | Khi code route `/studio/*` |
| `08_FEATURE_SPEC_STUDENT_PORTAL.md` | Spec chi tiết phân hệ Học sinh | Khi code route `/learn/*` |
| `09_UI_UX_SITEMAP_AND_DESIGN_SYSTEM.md` | Sitemap routes, wireframe, design tokens | Khi dựng layout & UI components |
| `10_DATA_CONTRACTS_AND_JSON_SCHEMAS.ts` | TypeScript types & Zod schemas cho JSONB | Khi code form, API, Quiz Engine |
| `11_FUTURE_VISION_DETAILED_SPECS.md` | Spec kỹ thuật cho v1.5 → v3.0 (SRS, Kanji, VietQR, AI) | Khi mở rộng sau MVP hoặc chuẩn bị extension point |
| `12_ANTIGRAVITY_EXECUTION_PLAN.md` | Sprint backlog & Tickets `T-001`..`T-060` | Làm việc theo đúng thứ tự Ticket |

---

## 4. Quy tắc Vàng khi Code (Strict Engineering Rules)

### 4.1. Bảo mật Multi-Tenant & Phân quyền
1. **KHÔNG BAO GIỜ** tin tưởng `workspace_id` hoặc `role` gửi từ Client nếu chưa xác thực lại qua Supabase Auth + RLS hoặc kiểm tra quyền sở hữu trong Server Action.
2. **Tách biệt Giáo trình (Content Template) và Lớp học (Classroom):**
   - `courses`, `modules`, `lessons`, `assignments`, `questions` thuộc về `workspace_id` (tái sử dụng cho nhiều lớp).
   - `classrooms`, `enrollments`, `classroom_module_rules`, `submissions` thuộc về từng lớp vận hành cụ thể.
   - Không bao giờ gắn cứng `due_at` hay `student_id` vào bảng `lessons` hoặc `courses`.
3. **Bảo vệ đáp án bài kiểm tra (Anti-Leak):**
   - Khi học sinh đang làm bài (`status = 'in_progress'`) ở chế độ `homework` / `exam` có cờ `show_answers_after_due = true`, Server **TUYỆT ĐỐI KHÔNG** trả trường `correct_answer_json` và `explanation` về Client network payload.

### 4.2. Đặc thù Tiếng Nhật & Đa Môn Học
1. **Không hardcode UI cho riêng Tiếng Nhật:** Mọi tên kỹ năng (`Kanji`, `Ngữ pháp`, `Đọc hiểu`, `Nghe hiểu`, `Kaiwa`) đều là `skill_tag` tùy biến hoặc preset gợi ý theo `subject_type`.
2. **Cú pháp Furigana thống nhất toàn hệ thống:**
   - Giáo viên nhập: `[漢字](かんじ)` hoặc `[勉強](べんきょう)`.
   - Component `<FuriganaText text={...} showFurigana={boolean} />` tự parse an toàn (không dùng `dangerouslySetInnerHTML` chưa sanitize để chống XSS) thành thẻ HTML `<ruby>勉強<rt>べんきょう</rt></ruby>`.
   - Khi `showFurigana = false`, ẩn phần `<rt>` để học sinh luyện đọc không cần phiên âm.
3. **URL Embed an toàn (Whitelist Only):**
   - Chỉ chấp nhận iframe từ danh sách domain hợp lệ (`canva.com`, `docs.google.com`, `onedrive.live.com`, `youtube.com`, `youtu.be`, `vimeo.com`, `drive.google.com`, `loom.com`). Luôn chuyển đổi link share thông thường sang link embed chuẩn bằng helper `parseEmbedUrl()`.

### 4.3. Chất lượng Code & Cấu trúc Thư mục
- Cấu trúc thư mục chuẩn:
  - `src/app/` — Routes (Server Components mặc định).
  - `src/components/ui/` — shadcn/ui components.
  - `src/components/shared/` — FuriganaText, EmbedPlayer, AudioRecorder, FileUploader.
  - `src/components/studio/` — Components riêng cho phân hệ Giáo viên.
  - `src/components/learn/` — Components riêng cho phân hệ Học sinh.
  - `src/lib/supabase/` — `client.ts`, `server.ts`, `middleware.ts`.
  - `src/lib/schemas/` — Zod schemas & TypeScript contracts.
  - `src/lib/actions/` — Server Actions chia theo domain (`courses.ts`, `classrooms.ts`, `submissions.ts`, `grading.ts`).
- Luôn xử lý đủ 4 trạng thái UI cho mọi màn hình: **Loading (Skeleton)**, **Empty State (kèm CTA rõ ràng)**, **Error State (thông báo dễ hiểu)**, và **Success/Data State**.
- Không cài thêm thư viện nặng khi chưa có trong spec.

---

## 5. Quy trình Thực thi Mỗi Ticket (Definition of Done)
Trước khi đánh dấu 1 Ticket trong `12_ANTIGRAVITY_EXECUTION_PLAN.md` là hoàn thành, Agent PHẢI kiểm tra:
1. `npm run typecheck` (hoặc `tsc --noEmit`) trả về 0 lỗi.
2. `npm run lint` không có lỗi nghiêm trọng.
3. `npm run build` thành công.
4. Giao diện hoạt động tốt trên cả **Mobile viewport (375px)** và **Desktop (1280px)**.
5. Kiểm tra quyền truy cập chéo (Teacher A không thấy dữ liệu Teacher B; Student không vào được route `/studio/*` của Teacher).
6. Không để lại `console.log` debug, hardcoded API keys, hoặc dữ liệu mock tạm thời trong luồng production.
