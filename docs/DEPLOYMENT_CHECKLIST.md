# ManabiLMS — Production Deployment & Launch Checklist

## 1. Environment Variables (Vercel Project Settings)
Cấu hình đầy đủ các biến sau cho môi trường **Production** (và Preview nếu cần):

| Variable | Bắt buộc | Ghi chú |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Có | URL project Supabase (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Có | Publishable / Anon key an toàn cho client |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Tùy chọn | Fallback tương thích ngược |
| `NEXT_PUBLIC_APP_URL` | Có | Domain production (VD: `https://app.manabilms.vn`) |
| `NEXT_PUBLIC_APP_NAME` | Tùy chọn | Mặc định `ManabiLMS` |
| `SUPABASE_SERVICE_ROLE_KEY` | Cho Cron | **CHỈ server**, dùng cho `/api/cron/cleanup-media` |
| `CRON_SECRET` | Cho Cron | Chuỗi ngẫu nhiên bảo vệ endpoint `/api/cron/cleanup-media` |

## 2. Supabase Auth Redirect URLs
Vào **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `https://<your-domain>`
- **Additional Redirect URLs:**
  - `https://<your-domain>/auth/callback`
  - `https://*-<your-vercel-team>.vercel.app/auth/callback` (nếu dùng Preview Deploy)
  - `http://localhost:3000/auth/callback` (cho local dev)

## 3. Database & Storage Verification
- Đảm bảo đã chạy đủ các migration cốt lõi (`001_initial_schema`, `002_rls_and_storage`, `003_quiz_anti_leak_rpcs`, `004_mistake_review_rpcs`) cùng các bản vá mới nhất: `docs/migrations/009_fix_student_join_classroom_rls.sql`, `docs/migrations/010_teacher_approval_and_invite_codes.sql` (gán `is_platform_admin = TRUE` cho email quản trị), và `docs/migrations/011_multilanguage_and_study_audio.sql` (mở rộng ngôn ngữ Tiếng Trung, Tiếng Hàn và bảng `study_audio_presets` quản lý nhạc học tập).
- 100% bảng trong schema `public` đã bật `RLS` (`relrowsecurity = true`).
- 3 bucket Storage (`course-assets`, `submission-media`, `teacher-feedback-audio`) đều đặt `public = false` (private, truy cập bằng Signed URL).
- Bật **Daily Backups** (hoặc PITR trên Pro plan) trong Supabase Dashboard → Database → Backups.

## 4. Scheduled Storage Hygiene Cron (`T-046`)
Cấu hình Vercel Cron hoặc GitHub Actions gọi `POST https://<your-domain>/api/cron/cleanup-media` mỗi ngày với header:
```http
Authorization: Bearer <CRON_SECRET>
```
Giáo viên cũng có thể dọn dẹp thủ công từng Workspace tại `/studio/settings`.

## 5. Pre-Launch QA Sign-Off
- [ ] Chạy `node scripts/security-qa.mjs` → 100% assertions PASS.
- [ ] Chạy `npm run typecheck`, `npm run lint`, `npm run build` → 0 lỗi.
- [ ] Kiểm thử Mobile Safari (375px) & Android Chrome: ghi âm `<AudioRecorder />`, sticky đọc hiểu Quiz, Progress Matrix scroll ngang không tràn viewport.
- [ ] Đăng nhập chéo Teacher & Student xác nhận không bị redirect sai và không lộ dữ liệu chéo.
