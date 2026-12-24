# ManabiLMS — Complete Product, Architecture & Antigravity Execution Docs

Bộ tài liệu đặc tả toàn diện cho nền tảng **Micro-LMS & Interactive 4-Skill Homework Platform** dành cho Giáo viên/Gia sư độc lập (tối ưu cho Tiếng Nhật JLPT & mở rộng đa môn học), xây dựng trên **Next.js App Router + Supabase + Tailwind/shadcn/ui**.

## Cấu trúc Bộ Tài liệu (13 File Chính + README)

1. **`00_ANTIGRAVITY_INSTRUCTIONS.md`** — Tài liệu gốc bắt buộc đọc trước cho Antigravity Agent (Tech stack cố định, Coding rules, Security rules, Definition of Done).
2. **`01_PRODUCT_VISION_AND_PRD.md`** — Tầm nhìn, định vị thị trường, kiến trúc lõi đa môn + Feature Flags, danh mục toàn bộ chức năng v1.0 → v3.0 và NFRs.
3. **`02_PHASE_ROADMAP_V1_TO_V3.md`** — Lộ trình 4 Phase (v1.0 MVP 12 tuần cho Solo Dev → v1.5 → v2.0 → v3.0) và danh sách Non-Goals chống vỡ scope.
4. **`03_USER_PERSONAS_AND_FLOWS.md`** — Chân dung người dùng, 4 luồng nghiệp vụ End-to-End và xử lý Edge Cases.
5. **`04_SYSTEM_ARCHITECTURE.md`** — Sơ đồ kiến trúc, cấu trúc thư mục Next.js, Furigana AST Parser chống XSS, Embed URL Whitelist, Media Pipeline `$0` và kiến trúc Chống lộ Đáp án.
6. **`05_DATABASE_SCHEMA_FULL.sql`** — Schema PostgreSQL chạy trực tiếp trên Supabase SQL Editor (25 bảng MVP + Future markers, Indexes, Triggers, RPC `clone_course`).
7. **`06_SUPABASE_RLS_AND_AUTH.sql`** — Chính sách RLS Multi-tenant 100%, 6 `SECURITY DEFINER` helpers, RPC chống lộ đáp án và Storage Bucket Policies.
8. **`07_FEATURE_SPEC_TEACHER_STUDIO.md`** — Đặc tả chi tiết phân hệ Giáo viên (`/studio/*`), template Import CSV/Excel, Grading Queue và 2 mẫu Copy báo cáo nhanh ra Zalo.
9. **`08_FEATURE_SPEC_STUDENT_PORTAL.md`** — Đặc tả chi tiết phân hệ Học sinh (`/learn/*`), Lộ trình Accordion kiểu Dungmori, Split-View Đọc/Nghe hiểu, 6 dạng câu hỏi, Nộp bài 4 kỹ năng và Smart Mistake Loop.
10. **`09_UI_UX_SITEMAP_AND_DESIGN_SYSTEM.md`** — Design Tokens, Font song ngữ Việt–Nhật (`Inter` + `Noto Sans JP`), Sitemap và 4 Wireframe màn hình trọng điểm.
11. **`10_DATA_CONTRACTS_AND_JSON_SCHEMAS.ts`** — Single Source of Truth bằng TypeScript + Zod cho toàn bộ cột `JSONB` (copy thẳng vào `src/lib/schemas/contracts.ts`).
12. **`11_FUTURE_VISION_DETAILED_SPECS.md`** — Đặc tả kỹ thuật chi tiết cho v1.5 (SRS, Kanji Canvas, JLPT Mock Exam, Tra từ 1 chạm, Gamification), v2.0 (VietQR Webhook, TA, Parent Portal, Branding) và v3.0 (AI Adapter Pattern, Mobile App, Offline, Battle Quiz).
13. **`12_ANTIGRAVITY_EXECUTION_PLAN.md`** — Kế hoạch thực thi 6 Sprint gồm 48 MVP Tickets (`T-001` → `T-048`) + Post-MVP Tickets (`T-049` → `T-058`) kèm Acceptance Criteria và Prompt mẫu giao việc cho Antigravity.

## Cách bắt đầu nhanh với Antigravity
1. Giải nén thư mục `manabi-lms-docs/` vào thư mục gốc (root) của repository dự án.
2. Tạo Supabase project mới và chạy tuần tự `05_DATABASE_SCHEMA_FULL.sql` → `06_SUPABASE_RLS_AND_AUTH.sql`.
3. Mở `12_ANTIGRAVITY_EXECUTION_PLAN.md`, dùng **Prompt Mẫu** để giao cho Antigravity chạy lần lượt từng nhóm 2–4 tickets từ `T-001` đến `T-048`.
