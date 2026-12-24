# 02. PRODUCT RELEASE ROADMAP (PHASE 1 → PHASE 4)

Tài liệu này phân ranh giới tuyệt đối giữa **những gì cần làm ở MVP (Phase 1 — 12 tuần cho Solo Dev)** và **tầm nhìn các phiên bản hoàn thiện sau này (v1.5 → v3.0)**. Mục tiêu là ra sản phẩm dùng được ngay sau 3 tháng mà không bị vỡ scope, đồng thời đảm bảo kiến trúc Database & Code không phải đập đi xây lại ở các phase sau.

---

## Tổng quan Lộ trình Sản phẩm

| Phiên bản | Tên gọi | Thời lượng dự kiến | Trọng tâm chính | Điều kiện chuyển Phase |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 1 (v1.0)** | **MVP — Core Classroom & 4-Skill Homework** | 12 tuần (3 tháng) | Multi-tenant Workspace, Giáo trình Slide/PDF/Video URL, 4 kỹ năng (Auto + Manual), Sổ lỗi sai, Grading Queue, Báo cáo Zalo. | 1–3 giáo viên dùng thật với lớp học trong ít nhất 4 tuần liên tục. |
| **Phase 2 (v1.5)** | **Retention & Japanese Mastery Suite** | 6–8 tuần | SRS 5 cấp độ, Kanji Canvas, Phòng thi thử JLPT + Radar Chart, Tra từ 1 chạm, Gamification lớp học, Question Bank. | Tỷ lệ học sinh quay lại làm bài hàng tuần (WAU) > 70%. |
| **Phase 3 (v2.0)** | **Monetization, Team & Parent Portal** | 6–8 tuần | Thanh toán học phí VietQR tự động, Trợ giảng (TA), Cổng Phụ huynh, Custom Branding, Chợ chia sẻ/bán giáo trình. | Có trên 20 giáo viên độc lập sẵn sàng trả phí SaaS hoặc dùng thường xuyên. |
| **Phase 4 (v3.0)** | **AI Copilot & Multi-Platform Ecosystem** | 8–12 tuần | AI Tutor giải thích ngữ pháp, Chấm phát âm Shadowing, AI sinh câu hỏi cho giáo viên, Mobile App (Capacitor/RN), Offline Mode & Battle Quiz. | Doanh thu đủ bù chi phí AI API & duy trì App Store/Play Store. |

---

## Chi tiết từng Phase & Phân rã Sprint

### PHASE 1 (v1.0 — MVP): 12 Tuần cho 1 Solo Dev

#### Sprint 1 (Tuần 1–2): Foundation, Multi-tenant Auth & Workspace
- Khởi tạo Next.js App Router + TypeScript + Tailwind CSS + `shadcn/ui` + PWA cơ bản.
- Thiết lập Supabase Project, chạy SQL Migration (`05_DATABASE_SCHEMA_FULL.sql` phần MVP) + RLS Policies (`06_SUPABASE_RLS_AND_AUTH.sql`).
- Luồng Auth: Đăng nhập/Đăng ký Email & Google OAuth, tự tạo `profiles`, màn hình Onboarding chọn "Tạo Workspace Giáo viên" hoặc "Nhập mã lớp để học".
- Layout chính cho 2 khu vực: **Teacher Studio (`/studio`)** và **Student Portal (`/learn`)**, kèm nút chuyển vai trò mượt mà (Role Switcher).

#### Sprint 2 (Tuần 3–4): Course Builder & Content Delivery Engine
- CRUD `Courses`, `Modules`, `Lessons` (kéo thả thứ tự, gắn `skill_tag`, cấu hình `subject_type` & cờ `enable_furigana`).
- Tính năng **Clone Course** (nhân bản toàn bộ module, lesson, blocks, flashcards, assignments).
- Trình soạn **Lesson Blocks**: Slide Embed (Canva, Google Slides, PPT Online), Video URL (YouTube, Vimeo, Drive), Rich Text + bộ parse **Furigana** `[漢字](かんじ)`, PDF Upload/Link, Audio Upload.
- Màn hình **Lesson Viewer** cho học sinh + chế độ **Student Preview** cho giáo viên + Ghi chú nhanh cá nhân theo bài.

#### Sprint 3 (Tuần 5–7): 4-Skill Assignment Engine & Bulk Import
- **Auto-graded Quiz Builder & Player:** Đủ 6 dạng câu hỏi (Single Choice, Multi Choice/True-False, Fill-in-the-blank, Ordering/`★`, Matching, và **Question Group** cho Đọc/Nghe hiểu có Audio & Split-view).
- **2 chế độ làm bài:** Practice (chấm & giải thích tức thì) và Homework/Exam (đếm ngược, Flag câu, ẩn đáp án đến khi qua hạn).
- **Bulk Import CSV/Excel:** Tải template mẫu, upload & validate từng dòng để nhập nhanh hàng chục câu hỏi Quiz hoặc thẻ Flashcard.
- **Manual Submission (Nói/Kaiwa & Viết):** Form nộp bài hỗ trợ Text, Video URL (auto-preview player), Ghi âm trình duyệt (`MediaRecorder API` <= 3 phút), Upload ảnh chụp vở (nén WebP client-side).

#### Sprint 4 (Tuần 8–9): Classroom Ops, Grading Queue & Mistake Loop
- Quản lý Lớp học (`Classrooms`): Sinh mã mời (`invite_code`), duyệt học sinh (`Pending -> Active`), khóa/mở Module theo lớp (`Drip Unlock`), đặt Deadline từng bài tập.
- **Grading Queue (Hàng đợi chấm bài):** Chấm hàng loạt bài Nói/Viết, chấm điểm, ghi nhận xét text hoặc ghi âm phản hồi 30–60s, trạng thái `Đạt` / `Yêu cầu làm lại (Redo)`.
- **Flashcard Viewer** gắn theo bài (lật thẻ, phát âm Audio/TTS, lọc thẻ chưa thuộc).
- **Smart Mistake Loop & Weak Topic Practice:** Tự động gom câu sai vào `student_mistakes` (thoát lỗi khi đúng 2 lần liên tiếp), thống kê theo `knowledge_tags`, nút đánh dấu **"Cần hỏi Sensei"**.

#### Sprint 5 (Tuần 10–11): Teacher Analytics, Session Log & Zalo Report
- **Progress Matrix (Ma trận lớp học):** Bảng Học sinh × Bài tập với trạng thái màu trực quan & điểm số.
- **Top câu cả lớp sai nhiều nhất** & Danh sách câu học sinh đánh dấu "Cần hỏi Sensei" (giáo viên bấm chiếu lên chữa đầu giờ).
- **Class Session Log:** Nhật ký buổi học + điểm danh nhanh (Có mặt / Đi muộn / Nghỉ phép) gắn bài học & bài tập bù của buổi đó.
- **Nút "Copy báo cáo nhanh ra Zalo":** 1 click tạo báo cáo chuẩn format cho cả lớp hoặc gửi riêng phụ huynh từng em.

#### Sprint 6 (Tuần 12): Hardening, Mobile UX Polish & Real-Class Pilot
- Rà soát toàn bộ bảo mật RLS (viết checklist test cô lập tenant & chống lộ đáp án).
- Tối ưu trải nghiệm Mobile (touch targets, sticky reading passage, tốc độ load audio/slide, cài PWA).
- Dọn dẹp Storage policy, cấu hình backup DB, triển khai lên Vercel Production.
- Đưa 1 lớp học thật vào dùng thử và sửa bug thực tế.

---

### PHASE 2 (v1.5): Retention & Chiều sâu Tiếng Nhật (6–8 Tuần)
- **SRS "Thời điểm vàng" (5 cấp độ):** Nâng cấp bảng `flashcard_progress` với thuật toán giãn cách (`next_review_at`, `interval_days`, `ease_factor`, `memory_level 1..5`), dashboard đếm số từ đến giờ ôn.
- **Luyện viết chữ Hán (Kanji Canvas):** Tích hợp dữ liệu nét chữ SVG (KanjiVG / HanziWriter), chấm độ chính xác thứ tự nét & hiển thị bộ thủ.
- **Phòng thi thử JLPT & Biểu đồ Radar:** Gom câu hỏi từ Question Bank thành đề chuẩn N5–N1, chia thời gian 3 phần thi, tự tính điểm thang 180 & cảnh báo điểm liệt `< 19/60`, vẽ biểu đồ Radar 5 kỹ năng.
- **Tra từ 1 chạm trong bài đọc:** Tích hợp bộ từ điển tĩnh rút gọn (JMdict / dữ liệu Kanji) để học sinh chạm từ khi đọc hiểu → xem nghĩa → lưu thẳng vào Flashcard cá nhân.
- **Gamification nội bộ lớp:** Chuỗi ngày học (Streak + Streak Freeze), Daily Quests, điểm XP & Bảng xếp hạng tuần chỉ trong phạm vi từng lớp học (tránh áp lực so sánh đại trà).

---

### PHASE 3 (v2.0): Monetization, Team & Mở rộng Quy mô (6–8 Tuần)
- **Quản lý Học phí & VietQR tự động:** Bảng `tuition_invoices`, sinh mã QR chuyển khoản chuẩn Napas247 kèm nội dung định danh, Webhook đối soát tự động (SePay/Casso) cập nhật trạng thái đóng phí & nhắc hạn.
- **Phân quyền Trợ giảng (TA):** Cho phép Workspace mời thêm giáo viên phụ / trợ giảng chỉ phụ trách chấm bài & điểm danh cho các lớp được phân công.
- **Cổng Phụ huynh (Parent View):** Tạo mã link xem báo cáo định kỳ không cần đăng nhập phức tạp (bảo vệ bằng mã học sinh + PIN 4 số).
- **Custom Branding & Subdomain:** Giáo viên gói Pro được gắn logo, màu chủ đạo và đường dẫn thương hiệu riêng (`colan.manabilms.vn`).
- **Thư viện Giáo trình / Template Sharing:** Giáo viên có thể xuất gói giáo trình chia sẻ hoặc bán bản quyền nội dung cho giáo viên khác.

---

### PHASE 4 (v3.0): AI Copilot & Hệ sinh thái Đa Nền tảng (8–12 Tuần)
- **AI Adapter Layer (Cắm rút linh hoạt Gemini / OpenAI):**
  - *Cho Học sinh:* Hỏi AI phân biệt mẫu ngữ pháp/từ vựng ngay dưới màn hình lời giải (cache câu trả lời vào `ai_explanation_cache` để tiết kiệm token); luyện nói Shadowing & chấm phát âm tự động.
  - *Cho Giáo viên:* Tải PDF/Slide lên để AI gợi ý sinh nháp câu hỏi trắc nghiệm, gắn tự động `knowledge_tags`, và gợi ý nhận xét bài viết Sakubun.
- **Mobile App chính thức (iOS & Android):** Đóng gói qua Capacitor (giai đoạn chuyển tiếp) hoặc app Flutter/React Native dùng chung Supabase API, hỗ trợ Push Notification chuẩn xác cho giờ ôn SRS & nhắc hạn BTVN.
- **Chế độ Học Offline & Battle Quiz:** Cache bài học/flashcard vào IndexedDB/SQLite để học không cần mạng; phòng thi đấu tốc độ (Kahoot-style) ngay trong lớp học trực tuyến/trực tiếp.

---

## Ranh giới "KHÔNG LÀM" ở MVP (Explicit Non-Goals for v1.0)
Để Antigravity Agent không tự ý mở rộng làm chậm tiến độ MVP, tuyệt đối **CHƯA xây dựng** ở Phase 1:
- Không tích hợp bất kỳ LLM / AI API nào.
- Không làm cổng thanh toán online / Webhook ngân hàng.
- Không tự build video streaming server hay mã hóa DRM video.
- Không làm chat realtime nội bộ (giáo viên & học sinh đã dùng Zalo).
- Không làm hệ thống quản lý Trợ giảng phức tạp hay Marketplace bán khóa học công khai.
