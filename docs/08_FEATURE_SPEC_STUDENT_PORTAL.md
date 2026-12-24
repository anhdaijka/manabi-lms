# 08. FEATURE SPECIFICATION — STUDENT PORTAL (`/learn/*`)

Tài liệu đặc tả chi tiết mọi màn hình, tương tác Mobile-first và logic vận hành cho phân hệ **Học sinh (`Student Portal`)** bản **v1.0 MVP**.

---

## 1. Trang Chủ Học sinh (`/learn`) & Luồng Vào Lớp (`/join/[inviteCode]`)
- **Trang `/learn`:**
  - Hiển thị lưới thẻ **Các lớp đang theo học** (`status = 'active'`): Tên lớp, tên giáo viên/Workspace, thanh % hoàn thành tổng, badge số bài tập sắp đến hạn (`due_at` trong 48h tới) và badge số bài bị yêu cầu làm lại (`redo_requested`).
  - Mục riêng hiển thị **Các lớp đang chờ giáo viên duyệt** (`status = 'pending'`).
  - Nút nổi bật **"+ Tham gia lớp mới bằng Mã lớp"** mở Modal nhập `invite_code` → gọi RPC `lookup_classroom_by_invite_code()` → hiện tên lớp & giáo viên để xác nhận trước khi gửi yêu cầu.
- **Link mời trực tiếp `/join/[inviteCode]`:**
  - Học sinh bấm link từ Zalo → Nếu chưa đăng nhập, lưu `redirect=/join/[inviteCode]` vào query và chuyển qua trang Login (Google 1 chạm) → Đăng nhập xong tự quay lại trang xác nhận vào lớp.

---

## 2. Màn hình Lộ trình Khóa học (`/learn/classrooms/[classroomId]`)
Thiết kế kế thừa sự rõ ràng theo Module/Tuần của **Dungmori** nhưng tối ưu gọn mắt cho điện thoại:

1. **Header Tiến độ & Nút hành động chính:**
   - Tên lớp học, Tên khóa học, Thanh tiến độ tổng (`VD: 14/32 bài — 44%`).
   - Thẻ **"Tiếp tục học"** (Resume Card) trỏ thẳng vào bài học truy cập gần nhất chưa hoàn thành.
   - Thanh tab phụ: `Lộ trình học` | `Nhật ký buổi học (Sessions)` | `Sổ lỗi sai lớp này`.
2. **Danh sách Module dạng Accordion:**
   - Mặc định mở sẵn Module đang học gần nhất; các Module đã xong 100% có thể thu gọn với badge xanh `Hoàn thành`.
   - Module chưa mở khóa (`is_unlocked = false` và chưa tới `unlock_at`): Hiển thị màu xám nhạt, icon ổ khóa và nhãn *"Chưa mở khóa"* (hoặc *"Mở vào ngày dd/mm"*), không bấm vào xem nội dung được.
   - Bên trong mỗi Module là danh sách **Lesson**:
     - Icon trạng thái: Dấu tick xanh (đã xong), vòng tròn xanh dương (đang học), vòng tròn rỗng (chưa học).
     - Badge `skill_tag` (`Kanji`, `Ngữ pháp`, `Đọc hiểu`, `Nghe hiểu`, `Kaiwa`...).
     - Nhãn đếm nhanh bên phải: Số thẻ Flashcard, trạng thái Bài tập (VD: `8.5/10`, `Chờ chấm`, `Hạn T4 20:00`, `Cần làm lại`).

---

## 3. Không gian Học bài — Lesson Viewer (`/learn/classrooms/[classroomId]/lessons/[lessonId]`)
- **Thanh công cụ trên cùng (Sticky Header):**
  - Nút quay lại Lộ trình, Tên bài học, và **Nút gạt Furigana (`あ/漢`)** (chỉ hiện nếu khóa học bật `enable_furigana`). Trạng thái bật/tắt Furigana được lưu vào `localStorage` để giữ nguyên xuyên suốt buổi học.
- **3 Tab gọn gàng (hoặc chuyển nhanh bằng nút ở cuối bài):**
  1. **Tab Bài giảng (Nội dung):**
     - Render tuần tự các `lesson_blocks`:
       - `slide_embed`: Iframe tỉ lệ `16:9` có nút **"Phóng to toàn màn hình"** và link dự phòng *"Mở Slide trong tab mới ↗"*.
       - `video_url`: Iframe player gọn gàng.
       - `richtext`: Render Markdown + `<FuriganaText />` với cỡ chữ dễ đọc (`16px–18px`, line-height `1.9` cho tiếng Nhật có Furigana).
       - `pdf`: Thẻ tài liệu có nút xem nhanh & tải về.
       - `audio`: Audio player hỗ trợ tua `±5s`, chỉnh tốc độ `0.75x / 1.0x / 1.25x` và nút bật/tắt Transcript (nếu giáo viên có nhập).
     - **Khung Ghi chú cá nhân (Quick Notes):** Accordion thu gọn ở cuối bài, tự động lưu debounce `1.5s` vào bảng `lesson_notes`.
     - Nút **"Đánh dấu hoàn thành bài học"** (lưu `lesson_progress.is_completed = true`) + Nút điều hướng chuyển thẳng sang **Flashcard / Bài tập** hoặc **Bài kế tiếp**.
  2. **Tab Flashcard:** Xem mục 4 bên dưới.
  3. **Tab Bài tập:** Danh sách tất cả `assignments` gắn với bài học này kèm điểm cao nhất, số lần đã làm, hạn nộp và nút `Bắt đầu làm` / `Làm tiếp` / `Xem lại kết quả`.

---

## 4. Trình học Flashcard (`/lessons/[lessonId]/flashcards`)
- **Bộ lọc nhanh:** `Tất cả thẻ (20)` | `Chỉ thẻ chưa thuộc (7)` | Nút `Xáo trộn (Shuffle)`.
- **Thẻ lật 3D (Click hoặc phím `Space` để lật):**
  - *Mặt trước:* Chữ lớn nổi bật (`front_text`, VD: `勉強`), nút loa phát âm (ưu tiên `audio_url` giáo viên upload; nếu trống dùng `window.speechSynthesis` theo `tts_lang` của khóa học).
  - *Mặt sau:* Phiên âm (`reading_text`), Âm Hán Việt (`han_viet` — nếu có), Nghĩa (`back_meaning`), Câu ví dụ (render Furigana) + dịch nghĩa câu ví dụ.
- **2 nút đánh giá dưới cùng (Phím tắt `1` / `2`):**
  - `Chưa thuộc (Học lại)` → lưu `status = 'learning'` (giữ lại trong vòng lặp ôn).
  - `Đã thuộc` → lưu `status = 'known'`.
- Khi lật hết bộ thẻ → Hiện màn hình chúc mừng kèm nút **"Ôn lại các thẻ chưa thuộc"** (nếu còn).

---

## 5. Động cơ Làm bài tập 4 Kỹ năng (`/assignments/[assignmentId]`)

### 5.1. Chế độ Auto-graded Quiz Player (`type = 'quiz'`)
- **Thanh trạng thái cố định (Sticky Bar):** Tiến độ câu (`Câu 5/15`), Đồng hồ đếm ngược (nếu `time_limit_minutes > 0`, đổi màu đỏ khi còn `< 5 phút`, tự động nộp khi về `00:00`), Nút bật/tắt Furigana, và Nút mở **Bảng điều hướng câu hỏi (Question Navigator Grid)** hiện màu: *Đã làm*, *Chưa làm*, *Đang gắn cờ Flag*.
- **Bố cục đặc biệt cho Nhóm Đọc hiểu & Nghe hiểu (`question_group`):**
  - **Trên PC (`lg:` >= 1024px):** Chia 2 cột cuộn độc lập (**Split-View 50/50**) — bên trái cố định Đoạn văn đọc hiểu / Audio Player / Tranh minh họa; bên phải là danh sách 3–5 câu hỏi con.
  - **Trên Mobile (`< 1024px`):** Khối Đoạn văn / Audio được ghim thành thanh **Sticky Collapsible Drawer** ở phía trên (bấm 1 chạm để mở rộng đọc hoặc thu gọn xuống 1 dòng audio khi chọn đáp án) — giải quyết triệt để vấn đề cuộn lên xuống gây mỏi tay.
- **Trải nghiệm tương tác cho đủ 6 dạng câu hỏi:**
  1. `single_choice`: 4 nút bấm lớn dạng Card (`A/B/C/D`), chạm là chọn.
  2. `multi_choice`: Checkbox lớn kèm nhãn *(Chọn nhiều đáp án)*.
  3. `true_false`: 2 nút lớn `Đúng (○)` / `Sai (×)`.
  4. `fill_blank`: Ô input gõ chữ rõ ràng; khi chấm bài tự động chuẩn hóa khoảng trắng & chữ hoa/thường (normalize trim + lowercase + fullwidth/halfwidth cơ bản cho tiếng Nhật/Anh).
  5. `ordering` (chuyên trị dạng bài tìm dấu sao `★` trong JLPT): Hiển thị các thẻ mảnh câu bên dưới, bấm chạm từng thẻ để đẩy lên các ô vị trí `1 – 2 – 3 – 4` (hoặc kéo thả), bấm vào thẻ đã xếp để hoàn tác.
  6. `matching`: Chạm 1 mục bên cột trái rồi chạm mục tương ứng bên cột phải để ghép cặp bằng màu/số thứ tự trực quan (tốt hơn kéo dây trên điện thoại).
- **Khác biệt giữa 2 chế độ làm bài:**
  - `practice`: Sau mỗi câu có nút **"Kiểm tra câu này"** → gọi Server Action kiểm tra duy nhất câu đó → hiện ngay Đúng/Sai + Lời giải chi tiết.
  - `homework` / `exam`: Học sinh làm hết rồi bấm **"Nộp bài"** (hiện hộp thoại cảnh báo nếu còn câu bỏ trống) → Server chấm toàn bộ và trả kết quả.
- **Màn hình Xem lại kết quả (Review Mode):**
  - Nếu giáo viên bật `show_answers_after_due = true` và `NOW() < due_at`: Chỉ hiển thị xác nhận đã nộp bài + đồng hồ đếm đến giờ mở đáp án.
  - Khi được phép xem đáp án: Hiển thị tổng điểm, từng câu đúng/sai, **Audio Transcript** (cho câu nghe hiểu), **Lời giải chi tiết**, và nút **"Hỏi Sensei"** ngay dưới từng câu (bấm vào mở ô nhập nhanh 1 câu thắc mắc gửi lên bảng `student_bookmarks`).

### 5.2. Giao diện Nộp bài Nói (Kaiwa) & Viết (`type = 'manual_task'`)
- **Phần trên:** Hiển thị Đề bài, tài liệu/audio mẫu (nếu có), Hạn nộp và Tiêu chí chấm điểm (`rubric_text`).
- **Nếu bài đã được chấm (`status = 'graded'` hoặc `'redo_requested'`):**
  - Hiển thị nổi bật hộp **Phản hồi của Giáo viên**: Điểm số (`8.5/10`), trạng thái (`Đạt` màu xanh / `Cần làm lại` màu cam), nhận xét văn bản, **Audio sửa phát âm của giáo viên** (nếu có), và mở khóa **Bài mẫu (`sample_answer`)**.
  - Nếu `status = 'redo_requested'`: Tự động mở lại Form nộp bài bên dưới (tạo `attempt_number + 1`) để học sinh sửa và nộp lại.
- **Form Nộp bài (chỉ hiển thị các input mà giáo viên bật trong `allowed_submission_types`):**
  1. `text`: Ô textarea hỗ trợ gõ đoạn văn tiếng Nhật/Việt + đếm số ký tự.
  2. `video_url`: Ô dán link YouTube (Unlisted) / Google Drive / Loom + nút **"Kiểm tra link"** render ngay iframe preview để học sinh chắc chắn link không bị khóa quyền riêng tư trước khi nộp.
  3. `audio_record`: Widget **Ghi âm trực tiếp trên web** (`MediaRecorder` — `audio/webm` hoặc `audio/mp4` trên iOS): nút Bắt đầu / Tạm dừng / Dừng, bộ đếm giây (tối đa `03:00`), thanh sóng âm nhẹ, nghe lại bản ghi và nút "Ghi lại" trước khi bấm nộp.
  4. `image_upload`: Nút chọn ảnh từ thư viện hoặc **mở thẳng Camera chụp vở** (`accept="image/*" capture="environment"` trên mobile), tự động nén WebP `<= 300KB` phía client, hiển thị thumbnail tối đa 5 ảnh với nút xóa từng ảnh.

---

## 6. Sổ tay Lỗi sai Thông minh & Luyện theo Điểm yếu (`/learn/mistakes`)
- **Thống kê tổng quan:**
  - Tổng số câu sai chưa khắc phục (`is_mastered = false`), tổng số câu đã khắc phục (`is_mastered = true`).
  - Lọc theo Lớp học.
- **Bảng "Bản đồ Điểm yếu theo Chủ đề" (`knowledge_tags`):**
  - Liệt kê các thẻ kiến thức có câu sai (VD: `Trợ từ — 6 câu sai`, `Kanji N4 — 4 câu sai`, `Thể bị động — 3 câu sai`) kèm thanh tỷ lệ đúng và nút **"Ôn chủ đề này"**.
- **Phiên Luyện tập Lỗi sai (Mistake Review Session):**
  - Bấm **"Luyện ngay 10 câu hay sai nhất"** (ưu tiên `wrong_count DESC, last_wrong_at DESC`).
  - Mỗi câu trả lời đúng: Tăng `consecutive_correct += 1` (chỉ tăng tối đa 1 lần trong mỗi phiên ôn cách nhau ít nhất 30 phút để tránh spam bấm lại ngay cho qua).
  - Hiển thị tiến trình thoát lỗi trực quan: `1/2 lần đúng liên tiếp` → đạt `2/2` hiện hiệu ứng **"Đã làm chủ (Mastered)!"** và đưa ra khỏi danh sách cần ôn.
  - Nếu trả lời sai lại: Reset `consecutive_correct = 0`, tăng `wrong_count += 1`.
