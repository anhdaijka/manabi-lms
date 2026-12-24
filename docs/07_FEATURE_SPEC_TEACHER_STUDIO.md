# 07. FEATURE SPECIFICATION — TEACHER STUDIO (`/studio/*`)

Tài liệu đặc tả chi tiết mọi màn hình, tương tác, validation và công thức nghiệp vụ trong phân hệ **Giáo viên / Gia sư (`Teacher Studio`)** cho bản **v1.0 MVP**.

---

## 1. Studio Dashboard (`/studio`)
- **Mục tiêu:** Màn hình đầu tiên giáo viên mở trước giờ dạy để xử lý việc nóng trong 60 giây.
- **4 KPI Cards (clickable dẫn thẳng tới màn hình xử lý):**
  1. `Bài chờ chấm` (Tổng `submissions` có `status = 'submitted'` và `assignment.type = 'manual_task'` trong toàn Workspace) → `/studio/grading`.
  2. `Học sinh chờ duyệt` (Tổng `enrollments` có `status = 'pending'`) → Mở modal duyệt nhanh hoặc đi tới danh sách lớp.
  3. `Câu "Hỏi Sensei" chưa giải đáp` (Tổng `student_bookmarks` có `is_resolved = false`).
  4. `Lớp đang hoạt động` (Tổng `classrooms` có `is_active = true`).
- **Khu vực "Hành động nhanh":**
  - Danh sách các lớp đang dạy kèm thanh trạng thái tỷ lệ nộp bài tập gần nhất.
  - Nút `+ Tạo Khóa học mới`, `+ Mở Lớp mới`, `Vào Hàng đợi chấm bài`.

---

## 2. Quản lý Giáo trình & Trình dựng Khóa học (`/studio/courses`)

### 2.1. Danh sách Khóa học (`/studio/courses`)
- Hiển thị dạng Grid Card: Tên khóa học, nhãn môn (`Tiếng Nhật`, `Tiếng Anh`, `Tổng quát`), `level_tag` (VD: `JLPT N4`), số Module, số Bài học, số lớp đang sử dụng.
- **Tính năng Nhân bản (Clone Course):**
  - Bấm menu `⋯` → `Nhân bản khóa học` → Modal nhập tên khóa học mới (mặc định `"[Bản sao] " + old_title`) → Gọi RPC `clone_course(courseId, newTitle)` → Redirect sang khóa học mới.
  - Hiển thị thông báo: *"Đã sao chép toàn bộ Module, Bài học, Slide, Flashcard và Ngân hàng câu hỏi."*
- **Cấu hình tính năng theo môn (`settings_json`):**
  - Checkbox `Bật hỗ trợ Furigana ([漢字](かんじ))` (mặc định `true` nếu `subject_type = 'japanese'`).
  - Checkbox `Bật phát âm trình duyệt (Web Speech TTS)` + chọn ngôn ngữ (`ja-JP`, `en-US`, `vi-VN`).
  - Danh sách `skill_tags` gợi ý cho khóa học (có thể thêm/xóa tự do).

### 2.2. Course Tree Builder (`/studio/courses/[courseId]`)
- Giao diện giống cây cấu trúc của Dungmori nhưng hỗ trợ chỉnh sửa trực tiếp:
  - Danh sách **Module (Tuần/Chương)** dạng Accordion, kéo thả đổi thứ tự (`sort_order`) bằng `@dnd-kit/core`.
  - Trong mỗi Module là danh sách **Lesson**, hiển thị Badge `skill_tag` (màu theo tag), đếm nhanh số Block lý thuyết, số thẻ Flashcard, số Bài tập.
  - Nút **"+ Thêm Module"** và **"+ Thêm Bài học"** inline (không cần chuyển trang).
  - Nút **"Xem trước (Student Preview)"** mở modal/tab xem cấu trúc khóa học dưới góc nhìn học sinh.

### 2.3. Lesson Studio Editor (`/studio/courses/[courseId]/lessons/[lessonId]`)
Gồm **3 Tab chính** nằm gọn trong 1 trang (kèm nút Preview ở góc phải trên):

#### Tab A: Nội dung Bài giảng (`Lesson Blocks`)
- Giáo viên bấm `+ Thêm khối nội dung` để xếp chồng linh hoạt theo thứ tự kéo thả:
  1. **Slide Embed (`slide_embed`):** Dán URL Canva / Google Slides / PowerPoint Online → Chạy `parseEmbedUrl()` → Hiện ngay iframe preview. Kèm cảnh báo nhỏ màu hổ phách: *"Hãy đảm bảo file Slide đã bật quyền 'Bất kỳ ai có đường liên kết đều có thể xem'."*
  2. **Video URL (`video_url` — Optional):** Dán URL YouTube (Unlisted/Public), Vimeo, Google Drive, Loom → Preview player.
  3. **Tóm tắt lý thuyết (`richtext`):** Trình soạn Markdown/RichText có nút chèn nhanh cú pháp Furigana `[Chữ](Phiên âm)` (bôi đen chữ rồi bấm `Ctrl+Shift+F`) và khung **Live Preview Furigana** ngay bên cạnh.
  4. **Tài liệu PDF (`pdf`):** Upload file PDF (`<= 15MB` lên bucket `course-assets`) hoặc dán link PDF ngoài; tùy chọn bật/tắt nút cho phép tải về.
  5. **Audio nghe giảng (`audio`):** Upload file MP3 (`<= 15MB`) kèm tiêu đề và transcript tùy chọn.

#### Tab B: Bộ Flashcard (`Flashcards`)
- Danh sách thẻ dạng bảng chỉnh sửa nhanh inline (`front_text`, `reading_text`, `han_viet`, `back_meaning`, `example_sentence`, `example_translation`, `audio_url`).
- Nút **"Import Excel / CSV"** (mô tả chi tiết ở Mục 3).
- Nút nghe thử giọng đọc TTS ngay khi soạn thẻ.

#### Tab C: Bài tập của Bài học (`Assignments`)
- Một bài học có thể có **nhiều Assignment** (VD: *1 Quiz Trắc nghiệm Ngữ pháp* + *1 Bài tập Nói Kaiwa nộp Video/Audio*).
- **Tạo Quiz (Auto-graded):**
  - Cấu hình: Chế độ mặc định (`practice` | `homework` | `exam`), `time_limit_minutes` (0 = không giới hạn), `max_attempts` (0 = không giới hạn), `shuffle_questions`, `shuffle_options`.
  - Hỗ trợ tạo **Question Group** (Nhóm Đọc hiểu / Nghe hiểu: nhập đoạn văn có Furigana, upload Audio MP3 + Audio Transcript, ảnh minh họa) rồi thêm các câu hỏi con vào nhóm đó.
  - Hỗ trợ đủ **6 dạng câu hỏi** (`single_choice`, `multi_choice`, `true_false`, `fill_blank`, `ordering`, `matching`), mỗi câu đều có: `prompt`, `points`, `explanation`, và `knowledge_tags[]` (chọn từ tag đã có hoặc gõ mới).
  - Nút **"Import câu hỏi từ Excel / CSV"**.
- **Tạo Bài tập Chấm tay (`manual_task` — Nói / Viết / Tự luận):**
  - Nhập đề bài chi tiết (`instructions` hỗ trợ Furigana) + đính kèm ảnh/audio mẫu nếu có.
  - Tick chọn các định dạng học sinh được phép nộp (`allowed_submission_types`):
    - `[x] Văn bản trực tiếp (Text)` — cho viết câu/Sakubun.
    - `[x] Link Video (YouTube/Drive/Loom)` — cho quay clip đọc bài, Kaiwa, thuyết trình.
    - `[x] Ghi âm trực tiếp trên web (Audio <= 3 phút)` — cho trả bài đọc nhanh.
    - `[x] Chụp / Upload ảnh vở (<= 5 ảnh WebP)` — cho luyện viết Kanji / bài tập giấy.
  - Nhập **Tiêu chí chấm điểm (`rubric_text`)** (VD: *"Phát âm rõ 4đ, Ngữ điệu tự nhiên 3đ, Trôi chảy 3đ"*) và **Đáp án/Bài mẫu (`sample_answer`)** (chỉ hiện cho học sinh sau khi giáo viên chấm xong).

---

## 3. Đặc tả Bulk Import Excel / CSV (Vũ khí tốc độ cho Giáo viên)

### 3.1. Luồng Import 3 bước (Chống lỗi dữ liệu)
1. **Bước 1 — Tải file mẫu:** Cung cấp nút tải `quiz-template.csv` / `quiz-template.xlsx` và `flashcard-template.csv` có sẵn 3 dòng ví dụ tiếng Nhật có Furigana.
2. **Bước 2 — Parse & Preview Client-side:** Parse file bằng `papaparse` / `xlsx`, validate từng dòng bằng Zod Schema (`10_DATA_CONTRACTS_AND_JSON_SCHEMAS.ts`). Hiển thị bảng preview:
   - Dòng hợp lệ: viền xanh.
   - Dòng lỗi: tô đỏ kèm lý do cụ thể từng dòng (VD: *"Dòng 12: Thiếu đáp án đúng hoặc đáp án 'E' không khớp số lựa chọn"*).
3. **Bước 3 — Xác nhận nhập:** Cho phép chọn **"Chỉ nhập các dòng hợp lệ"** hoặc sửa lại file rồi up lại. Thực hiện 1 lần bulk insert atomic qua API `/api/import`.

### 3.2. Cấu trúc Cột File Mẫu Import Quiz (`quiz-template.csv`)
| Cột | Bắt buộc | Quy ước định dạng | Ví dụ |
| :--- | :--- | :--- | :--- |
| `group_key` | Không | Mã nhóm để gom nhiều câu chung 1 bài đọc/nghe (VD: `DOC_1`) | `DOC_1` |
| `group_passage` | Không | Đoạn văn đọc hiểu (chỉ cần điền ở dòng đầu tiên của nhóm) | `[昨日](きのう)...` |
| `type` | Có | `single_choice` \| `multi_choice` \| `true_false` \| `fill_blank` \| `ordering` | `single_choice` |
| `prompt` | Có | Nội dung câu hỏi (hỗ trợ `[漢字](かんじ)`) | `毎日[日本語](にほんご)を＿＿＿います。` |
| `option_a`..`option_d` | Tùy loại | Các phương án A–D (hoặc các mảnh câu cho `ordering`) | `勉強して` |
| `correct_answer` | Có | `A` (single), `A|C` (multi), `true`/`false`, `đáp án 1|đáp án 2` (fill_blank), `2|4|1|3` (ordering) | `C` |
| `explanation` | Không | Lời giải chi tiết | `勉強する nghĩa là học...` |
| `knowledge_tags` | Không | Phân cách bằng dấu `;` | `Từ vựng N4;Động từ` |
| `points` | Không | Mặc định `1` | `1` |

### 3.3. Cấu trúc Cột File Mẫu Import Flashcard (`flashcard-template.csv`)
| Cột | Bắt buộc | Ví dụ |
| :--- | :--- | :--- |
| `front_text` | Có | `勉強` |
| `reading_text` | Không | `べんきょう` |
| `han_viet` | Không | `MIỄN CƯỜNG` |
| `back_meaning` | Có | `Học tập` |
| `example_sentence` | Không | `[毎日](まいにち)[日本語](にほんご)を[勉強](べんきょう)します。` |
| `example_translation` | Không | `Mỗi ngày tôi đều học tiếng Nhật.` |

---

## 4. Vận hành Lớp học (`/studio/classrooms/[classroomId]/*`)

### 4.1. Tab Tổng quan & Ma trận Tiến độ (`Progress Matrix`)
- **Bảng Ma trận:**
  - Hàng dọc (Sticky left column): Danh sách học sinh đang `active`.
  - Hàng ngang: Danh sách các Bài tập thuộc các Module đã mở khóa (nhóm theo tiêu đề Module).
  - **Quy ước màu ô (Cell Status):**
    - `Xanh lá`: Đã hoàn thành / Đã chấm đạt + hiển thị điểm (`8.5`).
    - `Xanh dương`: Đã nộp bài tự luận/nói — đang chờ giáo viên chấm (bấm vào nhảy thẳng sang Grading Queue của bài đó).
    - `Cam`: Giáo viên yêu cầu làm lại (`redo_requested`) hoặc đang làm dở (`in_progress`).
    - `Đỏ nhạt`: Chưa làm & đã quá hạn Deadline (`overdue`).
    - `Xám nhạt`: Chưa làm (chưa đến hạn hoặc không có hạn).
- **Click vào tên học sinh:** Mở Side Drawer xem chi tiết toàn bộ bài nộp, điểm yếu theo `knowledge_tags`, lịch sử điểm danh và nút **"Copy báo cáo Zalo cho bạn này"**.

### 4.2. Tab Học sinh & Mã mời (`/students`)
- Hiển thị hộp **Mã mời (`invite_code`)** to rõ + nút **Copy Link mời Zalo** (`https://app.com/join/LAN-N4K05`) + nút tắt/bật `Yêu cầu duyệt tay`.
- Danh sách 2 mục:
  - **Chờ duyệt (`Pending`):** Hiển thị Tên, Email, thời gian gửi yêu cầu + nút `Duyệt` / `Từ chối`.
  - **Đang học (`Active`):** Hiển thị % hoàn thành, nút ghi chú riêng của giáo viên (`teacher_note` — lưu trạng thái đóng học phí tháng, đặc điểm học sinh), nút `Lưu trữ (Archive)` khi học sinh nghỉ học.

### 4.3. Tab Điều tiết Lộ trình & Deadline (`/schedule`)
- Hiển thị danh sách Module của khóa học kèm nút gạt **Mở khóa (`is_unlocked`)** và ô chọn ngày tự động mở (`unlock_at`).
- Dưới mỗi Module là danh sách Assignment để đặt nhanh **Hạn nộp (`due_at`)** và tick **Ẩn đáp án cho đến sau hạn nộp (`show_answers_after_due`)**.

### 4.4. Tab Phân tích Lỗi sai & Câu hỏi cho Sensei (`/analytics`)
- **Block 1 — Top câu cả lớp sai nhiều nhất:** Truy vấn tổng hợp từ `student_mistakes` & `submissions` theo `classroom_id`, sắp xếp theo `% học sinh trả lời sai` giảm dần (lọc theo Module hoặc Assignment). Hiển thị câu hỏi, đáp án học sinh hay chọn nhầm nhất và nút **"Chế độ Trình chiếu chữa bài"** (mở modal chữ lớn để share màn hình Zoom chữa ngay trên lớp).
- **Block 2 — Hàng đợi câu hỏi "Hỏi Sensei":** Danh sách `student_bookmarks` (`is_resolved = false`) hiển thị tên học sinh, câu hỏi liên quan, lời thắc mắc (`note_for_teacher`) và nút **"Đánh dấu đã giải đáp"**.

### 4.5. Tab Nhật ký Buổi học & Điểm danh (`/sessions`)
- Dòng thời gian các buổi học (`class_sessions`).
- Form tạo buổi học tối ưu 30 giây:
  - Ngày học, Tiêu đề buổi (VD: `Buổi 6`), Tóm tắt nội dung dạy & dặn dò.
  - Chọn nhanh các Bài học & Bài tập liên quan buổi hôm nay (gắn chip).
  - **Bảng điểm danh 1 chạm:** Mặc định toàn bộ học sinh là `Có mặt (present)`; giáo viên chỉ cần bấm đổi trạng thái cho những bạn `Đi muộn`, `Nghỉ có phép`, hoặc `Vắng không phép` kèm ghi chú ngắn.

---

## 5. Hàng đợi Chấm bài Siêu tốc (`/studio/grading`)
- **Bộ lọc trên cùng:** Chọn Lớp (`Tất cả lớp` | từng lớp), Chọn Bài tập, Sắp xếp (`Nộp sớm nhất trước` — FIFO).
- **Bố cục Split-Pane (Desktop 60/40, Mobile Stacked):**
  - **Cột trái (Bài làm của học sinh):**
    - Thanh thông tin: Tên học sinh, Lớp, Tên bài tập, Thời gian nộp (gắn nhãn `Trễ hạn` nếu `submitted_at > due_at`), Lần nộp thứ mấy.
    - Mở gọn đề bài & tiêu chí chấm (`rubric_text`).
    - Nội dung nộp thực tế:
      - Nếu có `video_url`: Nhúng trực tiếp iframe player (YouTube/Drive/Loom) + nút mở tab mới.
      - Nếu có `audio_url`: Audio player hỗ trợ chỉnh tốc độ `1.0x / 1.25x / 1.5x`.
      - Nếu có `image_urls[]`: Gallery ảnh chụp vở hỗ trợ **Click phóng to & Xoay ảnh 90°** (rất hay gặp học sinh chụp vở bị ngược chiều!).
      - Nếu có `text`: Hiển thị văn bản rõ ràng.
  - **Cột phải (Bảng chấm điểm):**
    - Ô nhập điểm số (`0` → `max_score`).
    - Chọn kết quả: `Đạt (graded)` hoặc `Yêu cầu làm lại (redo_requested)`.
    - Khung nhận xét văn bản (`teacher_feedback_text`) + các nút **Câu nhận xét mẫu bấm nhanh** (VD: *"Phát âm rõ, chú ý trường âm"*, *"Viết rất cẩn thận!"*).
    - **Widget Ghi âm phản hồi (`teacher_feedback_audio_url`):** Nút bấm giữ/bấm ghi âm tối đa 90 giây để sửa phát âm trực tiếp bằng giọng nói cho học sinh nghe lại.
    - Nút chính: **`Lưu & Bài kế tiếp (Ctrl + Enter)`** — tự động lưu và nạp ngay bài nộp kế tiếp không cần reload trang.

---

## 6. Đặc tả Tính năng "Copy Báo cáo nhanh ra Zalo"
Hoạt động hoàn toàn phía Client/Server không cần Zalo API. Có 2 mẫu:

### Mẫu 1: Báo cáo cá nhân (Gửi phụ huynh / học sinh)
```text
📊 BÁO CÁO HỌC TẬP — {classroom_name}
👤 Học viên: {student_name}
📅 Cập nhật: {dd/mm/yyyy}
────────────────────
✅ Tiến độ bài học: {completed_lessons}/{unlocked_lessons} bài ({percent}%)
📝 Bài tập đã hoàn thành: {submitted_count}/{total_assigned} bài
⭐ Điểm trung bình: {avg_score}/10
⏳ Bài tập chưa nộp / Cần làm lại:
{list_missing_or_redo_or_none}
🎯 Kiến thức cần ôn thêm: {top_weak_tags_with_accuracy}
💬 Nhận xét của giáo viên: {optional_custom_note}
```

### Mẫu 2: Nhắc bài tập cho cả lớp (Paste vào nhóm Zalo lớp)
```text
📢 NHẮC BÀI TẬP — {classroom_name}
📝 Bài tập: {assignment_title}
⏰ Hạn nộp: {due_at_formatted}
────────────────────
✅ Đã hoàn thành ({done_count}/{total_students}): {list_done_names}
⏳ Chưa nộp ({missing_count}): {list_missing_names}
👉 Link làm bài: {direct_assignment_url}
Các bạn chưa nộp tranh thủ hoàn thành trước giờ học nhé!
```
