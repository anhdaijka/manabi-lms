# 04. SYSTEM ARCHITECTURE & CORE TECHNICAL PIPELINES

Tài liệu này mô tả kiến trúc kỹ thuật chi tiết của **ManabiLMS** trên nền tảng **Next.js 15+ (App Router) + Supabase + Tailwind/shadcn/ui**, được thiết kế tối ưu cho **1 Solo Dev** vận hành Multi-tenant ở chi phí khởi đầu gần `$0/tháng`, đồng thời mở rộng mượt sang v1.5 → v3.0.

---

## 1. Sơ đồ Kiến trúc Tổng thể (High-Level Architecture)

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                        CLIENT (Browser / Mobile PWA)                       │
│  Next.js React UI (Tailwind + shadcn/ui)                                   │
│  ├── Teacher Studio (/studio/*)       ├── Student Portal (/learn/*)        │
│  ├── Client Image Compressor (WebP)   ├── Web MediaRecorder (Audio <=3m)   │
│  ├── Furigana AST Renderer (<ruby>)   ├── LocalStorage Draft Auto-Save     │
└───────────────────┬───────────────────────────────────────┬────────────────┘
                    │ HTTPS (RSC / Server Actions)          │ Direct Signed Upload
                    ▼                                       ▼
┌─────────────────────────────────────────┐   ┌──────────────────────────────┐
│     NEXT.JS APP SERVER (Vercel/Node)    │   │   SUPABASE STORAGE / R2      │
│  ├── Auth Middleware (@supabase/ssr)    │   │  ├── course-assets (PDF/MP3) │
│  ├── Anti-Leak Quiz Filter Layer        │   │  ├── submission-media        │
│  ├── Auto-Grading & Mistake Engine      │   │  │   (WebP <=300KB, Audio)   │
│  ├── Embed URL Whitelist Normalizer     │   │  └── teacher-feedback-audio  │
│  ├── CSV/Excel Bulk Import Validator    │   └──────────────────────────────┘
│  └── Future: AI Adapter & Webhook API   │
└───────────────────┬─────────────────────┘
                    │ Postgres Wire / PostgREST (JWT-scoped)
                    ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                       SUPABASE PLATFORM (Backend)                          │
│  ├── Supabase Auth (Email/Pass + Google OAuth 2.0)                         │
│  ├── PostgreSQL 15+ (Multi-Tenant Schema + Row Level Security 100%)        │
│  ├── SQL RPC Functions (clone_course, submit_quiz_attempt, analytics)      │
│  └── External Embeds (Zero Storage Cost): Canva, Google Slides, YouTube,   │
│      Google Drive, PowerPoint Online, Loom                                 │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Cấu trúc Thư mục Next.js App Router Chuẩn

```text
src/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx                # Email/Password + Google OAuth
│   │   ├── register/page.tsx
│   │   ├── auth/callback/route.ts        # Supabase OAuth code exchange
│   │   └── onboarding/page.tsx           # Chọn tạo Workspace Teacher hoặc nhập Invite Code
│   ├── (public)/
│   │   ├── page.tsx                      # Landing page giới thiệu gọn
│   │   └── join/[inviteCode]/page.tsx    # Link mời từ Zalo -> Đăng nhập -> Xin vào lớp
│   ├── studio/                           # PHÂN HỆ GIÁO VIÊN (Protected: Workspace Owner/TA)
│   │   ├── layout.tsx                    # Sidebar Studio + Workspace Switcher + Role Switcher
│   │   ├── page.tsx                      # Dashboard tổng quan (Pending approvals, Grading count)
│   │   ├── courses/
│   │   │   ├── page.tsx                  # Danh sách khóa học + Clone Course
│   │   │   └── [courseId]/
│   │   │       ├── page.tsx              # Course & Module/Lesson Builder (Drag-Drop)
│   │   │       └── lessons/[lessonId]/page.tsx  # Lesson Blocks + Flashcards + Assignments Editor
│   │   ├── classrooms/
│   │   │   ├── page.tsx                  # Danh sách lớp học
│   │   │   └── [classroomId]/
│   │   │       ├── page.tsx              # Progress Matrix + Quick Zalo Report
│   │   │       ├── students/page.tsx     # Duyệt học sinh + Invite Code
│   │   │       ├── schedule/page.tsx     # Drip Unlock Modules + Deadlines
│   │   │       ├── analytics/page.tsx    # Top câu sai nhiều nhất + Câu "Hỏi Sensei"
│   │   │       └── sessions/page.tsx     # Nhật ký buổi học & Điểm danh
│   │   ├── grading/page.tsx              # Hàng đợi chấm bài siêu tốc (All Classrooms)
│   │   └── settings/page.tsx             # Cấu hình Workspace, Subject presets
│   ├── learn/                            # PHÂN HỆ HỌC SINH (Protected: Authenticated)
│   │   ├── layout.tsx                    # Mobile Bottom Nav + Desktop Topbar + Role Switcher
│   │   ├── page.tsx                      # Danh sách lớp đang học + Nút nhập Mã lớp
│   │   ├── classrooms/[classroomId]/
│   │   │   ├── page.tsx                  # Lộ trình Accordion kiểu Dungmori + Tiếp tục học
│   │   │   ├── sessions/page.tsx         # Nhật ký buổi học (xem lại bài buổi nghỉ)
│   │   │   └── lessons/[lessonId]/
│   │   │       ├── page.tsx              # Lesson Viewer (Slide/Video/PDF/Text/Notes)
│   │   │       ├── flashcards/page.tsx   # Trình lật Flashcard gắn theo bài
│   │   │       └── assignments/[assignmentId]/page.tsx  # Quiz Player / Manual Submission
│   │   └── mistakes/page.tsx             # Sổ tay Lỗi sai thông minh + Luyện theo Knowledge Tags
│   └── api/
│       ├── import/route.ts               # Xử lý bulk import CSV/Excel đã validate
│       └── health/route.ts               # Health check
├── components/
│   ├── ui/                               # shadcn/ui primitives
│   ├── shared/                           # FuriganaText, EmbedPlayer, AudioRecorder, ImageUploader
│   ├── studio/                           # CourseTree, QuizBuilder, GradingSplitView, ZaloReportModal
│   └── learn/                            # CourseAccordion, QuizPlayer, SplitReadingLayout, FlashcardDeck
├── lib/
│   ├── supabase/
│   │   ├── client.ts                     # Browser client (createBrowserClient)
│   │   ├── server.ts                     # Server client (createServerClient with cookies)
│   │   └── middleware.ts                 # Session refresh & route protection
│   ├── schemas/                          # Zod schemas & TypeScript contracts (file 10)
│   ├── parsers/
│   │   ├── furigana.ts                   # Safe AST parser cho [漢字](かんじ)
│   │   ├── embed-url.ts                  # Whitelist & URL normalizer cho Slide/Video
│   │   └── csv-import.ts                 # Parser & row validator cho Quiz/Flashcard
│   ├── grading/
│   │   ├── auto-grader.ts                # Logic chấm điểm 6 dạng câu hỏi trên Server
│   │   └── mistake-engine.ts             # Logic cập nhật student_mistakes (2-streak mastery)
│   └── actions/                          # Next.js Server Actions theo domain
└── middleware.ts                         # Next.js root middleware
```

---

## 3. Các Pipeline Kỹ thuật Cốt lõi (Core Technical Pipelines)

### 3.1. Bộ Parse Furigana An Toàn (Zero-XSS AST Parser)
**Yêu cầu:** Không bao giờ dùng `dangerouslySetInnerHTML` trên chuỗi gốc để tránh XSS. Chuyển đổi chuỗi text sang mảng Token (AST) rồi render trực tiếp bằng React Elements.

- **Cú pháp đầu vào:** `毎日[日本語](にほんご)を[勉強](べんきょう)します。`
- **Regex chuẩn:** `/\[([^\[\]]+)\]\(([^()]+)\)/g`
- **Cấu trúc Token đầu ra:**
  ```ts
  type FuriganaToken =
    | { type: 'text'; value: string }
    | { type: 'ruby'; base: string; reading: string };
  ```
- **Quy tắc render `<FuriganaText />`:**
  - Khi `showFurigana === true`: Render `<ruby className="mx-[1px]">{t.base}<rt className="text-[0.65em] select-none text-muted-foreground">{t.reading}</rt></ruby>`. Lưu ý dùng `select-none` trên `<rt>` để khi học sinh copy chữ tiếng Nhật không bị dính phiên âm!
  - Khi `showFurigana === false`: Chỉ render `<span>{t.base}</span>` (ẩn hoàn toàn `<rt>`).
  - Hỗ trợ phím tắt hoặc nút gạt toàn cục (`FuriganaContext`) để học sinh bật/tắt Furigana trên toàn bài đọc hoặc toàn bài Quiz chỉ bằng 1 chạm.

### 3.2. Bộ Chuẩn hóa & Bảo mật Embed URL (Slide & Video Whitelist)
Giáo viên và học sinh thường dán **link chia sẻ thông thường (Share URL)** thay vì link nhúng (`<iframe>`). Hàm `parseEmbedUrl(rawUrl: string)` phải làm 2 việc: **kiểm tra Whitelist domain** và **tự động chuyển đổi sang URL nhúng hợp lệ**.

| Nền tảng | Dạng Link Share người dùng dán | URL Embed sau khi chuẩn hóa | Mục đích |
| :--- | :--- | :--- | :--- |
| **Canva** | `https://www.canva.com/design/DAF.../view` hoặc `/edit` | `https://www.canva.com/design/DAF.../view?embed` | Slide bài giảng |
| **Google Slides** | `https://docs.google.com/presentation/d/{ID}/edit...` | `https://docs.google.com/presentation/d/{ID}/embed?start=false&loop=false` | Slide bài giảng |
| **PowerPoint Online** | Link OneDrive/SharePoint có `/embed` hoặc `action=embedview` | Giữ nguyên URL chuẩn hóa qua hostname whitelist `onedrive.live.com` / `*.sharepoint.com` | Slide bài giảng |
| **YouTube** | `youtube.com/watch?v={ID}`, `youtu.be/{ID}`, `youtube.com/shorts/{ID}` | `https://www.youtube-nocookie.com/embed/{ID}?rel=0` | Video giảng / Bài nộp Kaiwa |
| **Google Drive** | `https://drive.google.com/file/d/{ID}/view...` | `https://drive.google.com/file/d/{ID}/preview` | Video nộp bài / PDF lớn |
| **Vimeo** | `https://vimeo.com/{ID}` | `https://player.vimeo.com/video/{ID}` | Video giảng |
| **Loom** | `https://www.loom.com/share/{ID}` | `https://www.loom.com/embed/{ID}` | Video giảng / Kaiwa |

- **Bảo mật Iframe:** Luôn gắn thuộc tính `sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"`, `referrerPolicy="strict-origin-when-cross-origin"`, `loading="lazy"`.
- **Fallback UX:** Luôn kèm một nút nhỏ **"Mở trong tab mới ↗"** bên dưới khung player phòng trường hợp trình duyệt chặn cookie bên thứ 3 hoặc file Drive cần xác thực tài khoản Google.

### 3.3. Media Pipeline Tối ưu Chi phí ($0 Storage Budget)
Để gói Supabase Free (1GB Storage, 2GB Bandwidth/tháng) hoặc Pro (100GB) chạy bền bỉ không bị quá tải:

1. **Ảnh chụp vở / bài viết học sinh (Client-side Compression):**
   - Dùng thư viện nhẹ `browser-image-compression` (hoặc HTML5 Canvas resize) ngay trên trình duyệt học sinh **trước khi upload**.
   - Cấu hình bắt buộc: `maxWidthOrHeight: 1600`, `fileType: 'image/webp'`, `maxSizeMB: 0.3` (~150KB–300KB/ảnh, vẫn đọc rất rõ chữ viết tay Kanji).
   - Giới hạn tối đa `5 ảnh / 1 lần nộp bài`.
2. **Ghi âm trực tiếp trên trình duyệt (Speaking / Teacher Voice Feedback):**
   - Dùng chuẩn Web API `MediaRecorder` với ưu tiên codec nhẹ: `audio/webm;codecs=opus` (Chrome/Android/Desktop) và fallback `audio/mp4` (Safari/iOS — **cực kỳ quan trọng** vì iOS Safari không phát được WebM!).
   - Cấu hình bitrate: `audioBitsPerSecond: 32000` (32kbps là cực rõ cho giọng nói, 1 phút chỉ tốn ~240KB!).
   - Giới hạn cứng: Học sinh tối đa **180 giây (3 phút)**; Giáo viên phản hồi tối đa **90 giây**.
3. **Chính sách Dọn dẹp Media (Storage Retention):**
   - Đánh dấu trường `media_expires_at` (mặc định +90 ngày cho audio/ảnh bài nộp).
   - Cung cấp 1 cron job / Edge Function (hoặc nút dọn dẹp thủ công trong Settings) xóa file media đã hết hạn nhưng **giữ nguyên điểm số & nhận xét text** trong Database.
   - Thiết kế tầng `StorageAdapter` (`uploadFile`, `getSignedUrl`, `deleteFile`) để khi vượt 500 học sinh, chỉ cần đổi 1 file adapter sang **Cloudflare R2** (10GB free, **$0 egress bandwidth**) mà không sửa code UI.

### 3.4. Luồng Chống Lộ Đáp án & Chấm điểm Server-side (Anti-Leak Architecture)
Một lỗi phổ biến ở các web học tập làm vội là tải toàn bộ bảng `questions` (kèm đáp án) xuống React Client rồi chấm điểm ở Frontend → Học sinh chỉ cần mở DevTools (F12) là thấy hết đáp án.

**Kiến trúc bắt buộc của ManabiLMS:**
1. **Khi Học sinh mở bài Quiz (GET / Server Component):**
   - Truy vấn qua hàm Server (`getAssignmentForStudent`) kiểm tra quyền lớp học và trạng thái bài nộp.
   - Nếu chế độ là `homework` / `exam` và bài chưa nộp (hoặc chưa qua `due_at` khi `show_answers_after_due = true`), **STRIP (loại bỏ hoàn toàn)** các cột `correct_answer_json` và `explanation` trước khi serialize xuống Client Component.
   - Nếu là chế độ `practice` (luyện tập xem đáp án từng câu), học sinh gửi `checkSingleQuestionAction(questionId, studentAnswer)` lên Server để Server kiểm tra và trả về `{ isCorrect, correctAnswer, explanation }` cho **duy nhất câu đó**.
2. **Khi Học sinh bấm Nộp bài (`submitQuizAction`):**
   - Client chỉ gửi `answers_json` (map `questionId -> userAnswer`).
   - Server Action đọc `correct_answer_json` trực tiếp từ DB (bằng quyền Server đã xác thực enrollment), chạy `auto-grader.ts`, tính điểm chính xác trên Server, lưu snapshot chấm điểm (`graded_details`) vào `submissions`, đồng thời cập nhật hàng loạt `student_mistakes`.
3. **Tính toàn vẹn Lịch sử (Snapshot Protection):**
   - Khi lưu `submissions`, lưu kèm `max_score` và `graded_details` (chứa `question_id`, `is_correct`, `points_earned`, `student_answer`) để nếu sau này giáo viên sửa hoặc xóa câu hỏi trong giáo trình gốc, điểm lịch sử của học sinh cũ không bị sai lệch.

### 3.5. Luồng Tự động lưu Nháp Bài làm (Auto-save Draft)
- Mỗi khi học sinh chọn đáp án hoặc gõ bài tự luận:
  - Lưu ngay lập tức vào `localStorage` theo key `manabi_draft_${classroomId}_${assignmentId}_${userId}`.
  - Debounce `10 giây` đồng bộ 1 lần lên bảng `submissions` (`status = 'in_progress'`) để học sinh chuyển từ điện thoại sang laptop vẫn làm tiếp được.
- Khi nộp bài thành công, xóa key draft trong `localStorage`.

---

## 4. Biến Môi trường Chuẩn (`.env.example`)

```env
# Supabase Core (Bắt buộc cho v1.0)
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-server-only

# App Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME=ManabiLMS

# [Phase 2/3 - Optional] Cloudflare R2 Storage Migration
# R2_ACCOUNT_ID=
# R2_ACCESS_KEY_ID=
# R2_SECRET_ACCESS_KEY=
# R2_BUCKET_NAME=

# [Phase 3 - v2.0] VietQR / Payment Webhook
# PAYMENT_WEBHOOK_SECRET=

# [Phase 4 - v3.0] AI Adapter (Chưa dùng ở v1.0)
# AI_PROVIDER=gemini
# GEMINI_API_KEY=
```
