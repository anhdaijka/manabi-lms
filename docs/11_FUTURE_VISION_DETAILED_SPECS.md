# 11. FUTURE VISION — DETAILED TECHNICAL SPECIFICATIONS (v1.5 → v3.0)

> **Lưu ý cho Antigravity Agent:** KHÔNG triển khai các tính năng trong file này khi đang ở Phase 1 (`v1.0 MVP`). Tài liệu này dùng để:
> 1. Đảm bảo thiết kế hiện tại không khóa chết đường nâng cấp (Extension Points đã được chừa sẵn trong `05_DATABASE_SCHEMA_FULL.sql`).
> 2. Làm bản đặc tả kỹ thuật sẵn sàng thực thi ngay khi dự án bước sang Phase 2, Phase 3 và Phase 4.

---

## PHASE 2 (v1.5): RETENTION & JAPANESE MASTERY SUITE

### 1. Thuật toán Ôn tập Giãn cách SRS ("Thời điểm vàng" — 5 Cấp độ)
- **Tái sử dụng bảng:** `public.flashcard_progress` (đã tạo sẵn các cột `srs_level`, `ease_factor`, `interval_days`, `next_review_at`).
- **Quy tắc chuyển trạng thái 5 cấp độ (Modified Leitner + SM-2 gọn nhẹ):**
  | `srs_level` | Ý nghĩa | Khoảng cách ôn tiếp theo (`interval_days`) | Màu thanh tiến độ |
  | :--- | :--- | :--- | :--- |
  | `1` | Mới nhớ | `1 ngày` (hoặc `4 giờ` nếu vừa học lần đầu) | Đỏ san hô |
  | `2` | Nhớ sơ | `3 ngày` | Cam |
  | `3` | Đang củng cố | `7 ngày` | Vàng |
  | `4` | Nhớ khá chắc | `14 ngày` | Xanh lá nhạt |
  | `5` | Trí nhớ dài hạn | `30 ngày` × `ease_factor` | Xanh lục bảo |
- **Logic đánh giá mỗi lần ôn:**
  - `Quên (Again)`: Reset `srs_level = 1`, `interval_days = 0`, `next_review_at = NOW() + 10 minutes`, `ease_factor = max(1.3, ease_factor - 0.2)`.
  - `Nhớ (Good)`: `srs_level = min(5, srs_level + 1)`, tính `next_review_at` theo bảng trên.
  - `Quá dễ (Easy)`: `srs_level = min(5, srs_level + 2)`, `ease_factor = min(3.0, ease_factor + 0.15)`.
- **Dashboard Thời điểm vàng (`/learn/review`):**
  - Biểu đồ 5 thanh ngang hiển thị số từ ở mỗi `srs_level 1..5`.
  - Truy vấn nóng bằng index `idx_flashcard_progress_srs`: đếm số thẻ có `next_review_at <= NOW()`. Nếu `> 0`, hiển thị thẻ vàng nổi bật **"Có {N} từ đến Thời điểm vàng — Ôn ngay"**. Nếu `= 0`, hiện đồng hồ đếm ngược tới mốc `MIN(next_review_at)` kế tiếp.

### 2. Luyện viết Chữ Hán (Kanji Stroke Canvas)
- **Nguồn dữ liệu mở (Miễn phí 100%, License CC-BY-SA):** Bộ SVG nét chữ **KanjiVG** (lưu dạng JSON tĩnh trên CDN/public hoặc R2 theo mã Unicode hex của từng Kanji).
- **Thành phần UI (`<KanjiCanvas char="語" />`):**
  - Khung lưới vuông chia 4 góc nét đứt (`280x280px`), hỗ trợ vẽ bằng ngón tay (Touch Events) và chuột (Pointer Events).
  - Hiển thị danh sách bộ thủ (Radicals), số nét, âm On/Kun và nút **Chạy hoạt ảnh thứ tự nét (Replay)**.
  - **Thuật toán chấm nét phía Client (không tốn tài nguyên Server):** Chuẩn hóa tọa độ điểm bắt đầu, hướng vector và độ lệch trung bình (Frechet/Hausdorff distance đơn giản) so với đường SVG chuẩn của nét thứ `k`. Nếu lệch quá ngưỡng cho phép, rung nhẹ và phát sáng nét gợi ý.

### 3. Phòng Thi thử JLPT & Biểu đồ Năng lực Radar (Mock Exam Engine)
- **Mở rộng cấu trúc đề:** Tận dụng `assignments.type = 'mock_exam'` và thêm cấu trúc phần thi (Section) vào `assignments.config_json`:
  ```ts
  type MockExamSection = {
    id: string;
    name: string; // VD: 'Kiến thức ngôn ngữ & Đọc hiểu' | 'Nghe hiểu'
    skill_bucket: 'language_knowledge' | 'reading' | 'listening';
    time_limit_minutes: number;
    max_points: number; // VD: 60
    passing_cutoff: number; // VD: 19 (Điểm liệt chuẩn JLPT)
  };
  ```
- **Chế độ Thi chuẩn áp lực:**
  - Khóa nút quay lại phần thi đã hết giờ (Section Lock).
  - File Audio nghe hiểu trong chế độ `exam` tự chạy tuần tự và ẩn thanh tua (có cờ cho giáo viên bật/tắt chế độ nghiêm ngặt).
- **Báo cáo Kết quả & Radar Chart (`recharts`):**
  - Tính tổng điểm thang `180` + điểm từng phần `/60`.
  - Tự động hiển thị nhãn **`ĐỖ (合格)`** hoặc **`TRƯỢT — CẢNH BÁO ĐIỂM LIỆT`** nếu bất kỳ phần nào `< 19/60` (dù tổng >= 100).
  - Biểu đồ mạng nhện 5 trục: `Kanji`, `Từ vựng`, `Ngữ pháp`, `Đọc hiểu`, `Nghe hiểu` (tổng hợp theo `knowledge_tags`), kèm CTA 1 chạm tạo phiên ôn tập cho kỹ năng thấp điểm nhất.

### 4. Đọc hiểu Tra từ 1 chạm (Offline/Static Dictionary Lookup)
- **Kiến trúc tối ưu không cần gọi API ngoài:**
  - Tiền xử lý bộ từ điển **JMdict (Nhật–Anh/Việt)** thành các file JSON mảnh (sharded theo ký tự đầu hoặc SQLite/Postgres Full-Text Search table `dictionary_entries` có index `pg_trgm`).
  - Khi học sinh bấm vào một từ trong đoạn văn đọc hiểu (đã tách từ sẵn hoặc chọn bôi đen), gọi Endpoint nhẹ `/api/dict?q={word}` (cached trên Edge `Cache-Control: public, max-age=86400`).
  - Hiển thị Popover: Chữ Kanji, cách đọc Kana, cấp độ JLPT (`N5..N1`), nghĩa, nút phát âm TTS và nút **"+ Lưu vào Flashcard ôn tập"**.

### 5. Gamification Nội bộ Lớp học & Thư viện Câu hỏi (Question Bank)
- **Bảng dữ liệu:** Đã có sẵn `classroom_gamification` (`weekly_xp`, `total_xp`, `streak_freezes`) và cột streak trên `profiles`.
- **Thiết kế chống áp lực độc hại:** Bảng xếp hạng tuần chỉ giới hạn trong **nội bộ từng lớp học** (giáo viên có nút tắt nếu dạy kèm 1–1).
- **Daily Quests tự động:** 3 nhiệm vụ nhẹ mỗi ngày (*Hoàn thành 1 bài học*, *Ôn 15 Flashcard*, *Sửa 5 câu trong Sổ lỗi sai*) → Cộng XP và tặng `Streak Freeze` khi đạt chuỗi 7 ngày.
- **Question Bank (Kho câu hỏi độc lập theo Workspace):** Cho phép gắn `workspace_id` trực tiếp vào câu hỏi để giáo viên tạo đề kiểm tra tháng/kỳ bằng cách lọc theo `knowledge_tags` + bốc ngẫu nhiên `N` câu mà không cần copy tay.

---

## PHASE 3 (v2.0): MONETIZATION, TEAM SCALE & PARENT PORTAL

### 6. Quản lý Học phí & Đối soát VietQR Tự động
- **Bảng dữ liệu:** Đã có sẵn `public.tuition_invoices` (`amount_vnd`, `transfer_code`, `status`, `webhook_payload_json`).
- **Luồng vận hành tự động hóa:**
  1. Giáo viên cấu hình tài khoản ngân hàng nhận tiền (Mã ngân hàng BIN, Số tài khoản, Tên chủ TK) trong Workspace Settings.
  2. Đầu tháng hoặc khi mở lớp mới, giáo viên bấm **"Tạo kỳ thu học phí"** cho toàn lớp → Hệ thống sinh hóa đơn cho từng học sinh với mã định danh duy nhất (VD: `HP LAN N4K05 0192`).
  3. Hệ thống tự tạo ảnh mã **VietQR chuẩn Napas247** (qua `img.vietqr.io` hoặc thư viện sinh QR local) hiển thị cho học sinh & xuất kèm link gửi phụ huynh qua Zalo.
  4. **Webhook Endpoint (`/api/webhooks/payment`):** Tích hợp dịch vụ biến động số dư (SePay / Casso). Xác thực chữ ký `PAYMENT_WEBHOOK_SECRET`, dùng `transfer_code` tìm hóa đơn (đảm bảo **Idempotency** — không xử lý trùng 1 giao dịch 2 lần), kiểm tra số tiền khớp → chuyển `status = 'paid'`, tự động duyệt `enrollment.status = 'active'` (nếu học sinh đang `pending`).

### 7. Phân quyền Trợ giảng (TA / Co-teacher RBAC)
- **Tái sử dụng bảng:** `public.workspace_members` đã có enum `workspace_role ('owner', 'ta')`.
- **Ma trận phân quyền mở rộng:**
  - `owner`: Toàn quyền (tạo/xóa Workspace, sửa/xóa Course, cấu hình học phí, mời/gỡ TA).
  - `ta`: Chỉ được xem Course, chấm bài trong `Grading Queue`, điểm danh `class_sessions`, duyệt học sinh và xem Analytics của các lớp được gán; **KHÔNG** được xóa khóa học, không xem doanh thu học phí.
- Cập nhật thêm bảng liên kết `ta_classroom_assignments (workspace_id, user_id, classroom_id)` và tinh chỉnh helper `is_classroom_teacher()`.

### 8. Cổng Phụ huynh Chỉ đọc (Parent Access Portal)
- **Tái sử dụng bảng:** `public.parent_access_links` (`access_token`, `pin_hash`, `expires_at`).
- **Trải nghiệm không ma sát:** Phụ huynh bấm link từ Zalo (`/parent/{access_token}`) → Nhập **mã PIN 4 số** do giáo viên cấp → Server verify `pin_hash` (dùng `bcrypt`/`scrypt`), cấp HTTP-only cookie phiên ngắn hạn 24h → Hiển thị trang báo cáo trực quan:
  - Tỷ lệ chuyên cần (từ `class_sessions`), tỷ lệ hoàn thành BTVN, biểu đồ điểm các bài gần nhất, nhận xét mới nhất của giáo viên và trạng thái đóng học phí.

### 9. Custom Branding & Chia sẻ Giáo trình (Template Export/Import)
- **Custom Subdomain:** Dùng Next.js `middleware.ts` đọc header `host`: nếu là `{slug}.manabilms.vn`, tự động rewrite vào trang thương hiệu của Workspace có `slug` tương ứng, áp dụng `logo_url` và `primary_color` từ `branding_config_json`.
- **Export/Import Gói Giáo trình:** Cho phép giáo viên xuất toàn bộ cấu trúc 1 khóa học thành file `.manabi.json` (kèm manifest media) để sao lưu hoặc chia sẻ/bán bản quyền giáo trình cho giáo viên khác trên hệ thống.

---

## PHASE 4 (v3.0): AI COPILOT & MULTI-PLATFORM ECOSYSTEM

### 10. Kiến trúc AI Adapter (Vendor-Agnostic — Chống khóa chặt nhà cung cấp)
Mọi tính năng AI ở v3.0 đều đi qua một Interface duy nhất đặt tại `src/lib/ai/adapter.ts`:
```ts
export interface AIProviderAdapter {
  explainQuestionMistake(input: {
    prompt: string;
    studentAnswer: string;
    correctAnswer: string;
    teacherExplanation?: string;
    followUpQuestion: string;
    targetLanguage: string;
  }): Promise<{ markdown: string; tokensUsed: number }>;

  generateDraftQuestionsFromText(input: {
    sourceText: string;
    questionCount: number;
    subjectType: 'japanese' | 'english' | 'general';
  }): Promise<unknown[]>; // Validate lại bắt buộc bằng QuestionPayloadSchema!

  evaluatePronunciation(input: {
    audioBuffer: ArrayBuffer;
    referenceText: string;
    language: 'ja-JP' | 'en-US';
  }): Promise<{ score: number; feedback: string; wordScores: Array<{ word: string; accuracy: number }> }>;
}
```
- **Chiến lược kiểm soát chi phí AI (Token Cost Guardrails):**
  1. **Deduplication Cache:** Lưu kết quả giải thích các câu hỏi thường gặp vào cột `questions.ai_explanation_cache` đã chuẩn bị sẵn từ v1.0.
  2. **Quota theo gói Workspace:** Bảng `workspace_ai_usage` giới hạn số lượt gọi/tháng theo gói đăng ký của giáo viên (hoặc cho phép giáo viên nhập **BYOK — Bring Your Own API Key** mã hóa bằng Supabase Vault).
  3. **Human-in-the-loop:** Khi AI sinh nháp câu hỏi từ PDF/Slide của giáo viên, toàn bộ câu hỏi ở trạng thái `draft` bắt buộc giáo viên kiểm duyệt trước khi đưa vào bài tập chính thức.

### 11. Mobile App Chính thức, Học Offline & Live Battle Quiz
- **Chiến lược Mobile App 2 chặng:**
  - *Chặng 1 (Nhanh):* Bọc chính Web App Next.js bằng **Capacitor** để đẩy lên iOS App Store & Google Play Store, bật **Native Push Notifications** (FCM/APNs) nhắc giờ ôn SRS & hạn BTVN.
  - *Chặng 2 (Native trải nghiệm đỉnh cao):* Xây app **React Native (Expo)** tái sử dụng 100% Supabase Database, RLS, Storage và `10_DATA_CONTRACTS_AND_JSON_SCHEMAS.ts`.
- **Chế độ Học Offline:** Sử dụng `IndexedDB` (Web/PWA) hoặc `SQLite` (Mobile) cache trước bộ Flashcard, câu hỏi Quiz và Audio của Module hiện tại; tạo hàng đợi `SyncQueue` tự động đẩy tiến độ lên Supabase khi có mạng trở lại.
- **Live Battle Quiz (Kahoot-style trong lớp học):** Sử dụng **Supabase Realtime Broadcast & Presence** (không cần dựng WebSocket server riêng) để giáo viên mở phòng thi tốc độ 5 phút khởi động đầu giờ dạy online/offline, tính điểm theo độ chính xác và tốc độ trả lời.
