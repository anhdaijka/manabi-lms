# 03. USER PERSONAS & END-TO-END USER FLOWS

Tài liệu này mô tả chi tiết các vai trò người dùng, hành trình thực tế (Happy Path) và các tình huống biên (Edge Cases) để đảm bảo giao diện và logic backend khớp 100% với thói quen dạy – học thực tế.

---

## 1. Chân dung Người dùng (User Personas)

### Persona 1: Giáo viên / Gia sư Độc lập (`Teacher Owner`) — Trọng tâm số 1
- **Hồ sơ:** Cô Lan (27 tuổi), dạy kèm 3 lớp tiếng Nhật (N5, N4, N3) tổng 35 học sinh học sinh cấp 3 & sinh viên, dạy online qua Zoom/Meet và dạy thêm tại nhà.
- **Thói quen hiện tại:** Soạn bài giảng đẹp trên Canva, lưu PDF bài tập trên Drive, gửi bài tập & nhắc học qua nhóm Zalo.
- **Nỗi đau lớn nhất:**
  1. Không biết trước buổi dạy ai đã làm bài tập, ai chưa làm, cả lớp đang yếu ngữ pháp nào.
  2. Chấm bài đọc/nói Kaiwa trên Zalo bị trôi tin nhắn, khó chấm lại và khó theo dõi tiến bộ.
  3. Mỗi lần mở khóa mới lại phải copy-paste link bài giảng rất thủ công.
- **Kỳ vọng ở ManabiLMS:** Soạn 1 lần dùng mãi mãi; nhập 30 câu trắc nghiệm mất < 2 phút bằng Excel; trước giờ dạy mở máy lên xem 1 màn hình là biết ngay ai chưa làm bài và top 5 câu cả lớp sai nhiều nhất; cuối tuần bấm 1 nút copy báo cáo gửi phụ huynh.

### Persona 2: Học sinh / Sinh viên (`Student`) — Trọng tâm số 2
- **Hồ sơ:** Minh (17 tuổi, học sinh lớp 11 học N4) và Hùng (21 tuổi, sinh viên luyện N2). 80% thời gian học bài tập trên điện thoại (tranh thủ tối ở nhà hoặc trên xe buýt), 20% làm bài đọc dài trên laptop.
- **Nỗi đau lớn nhất:**
  1. Tài liệu rơi vãi trong nhóm chat Zalo, không nhớ tuần này phải làm bài gì.
  2. Làm bài tập xong xem đáp án rồi quên luôn, đến lúc kiểm tra lại sai đúng câu cũ.
  3. Ngại quay video nộp bài nếu app yêu cầu upload nặng và hay lỗi mạng.
- **Kỳ vọng ở ManabiLMS:** Bấm link Zalo mở thẳng trên trình duyệt điện thoại, đăng nhập Google 1 chạm; thấy rõ lộ trình tuần này cần làm gì (kiểu Dungmori); làm bài đọc/nghe không bị cuộn trang chóng mặt; xem lời giải dễ hiểu, bấm 1 nút ôn lại đúng các câu hay sai.

### Persona 3: Trợ giảng (`TA` — Phase 3 / v2.0)
- Hỗ trợ giáo viên có quy mô > 50 học sinh: chấm bài nói/viết trong Grading Queue, điểm danh, không được sửa giáo trình gốc hoặc xóa lớp.

### Persona 4: Phụ huynh (`Parent` — Phase 3 / v2.0)
- Không cần tạo tài khoản phức tạp; nhận báo cáo tuần qua Zalo (v1.0) hoặc mở link xem tiến độ bằng mã PIN (v2.0) để biết con có làm đủ bài tập về nhà hay không.

---

## 2. Các Luồng Nghiệp vụ Cốt lõi (End-to-End Flows)

### Flow 1: Onboarding & Tạo Lớp học đầu tiên (Teacher)
1. Giáo viên truy cập app → Đăng nhập bằng Google hoặc Email/Password.
2. Nếu lần đầu vào hệ thống → Màn hình chọn mục đích: **"Tôi là Giáo viên"** hoặc **"Tôi là Học sinh"**.
3. Chọn Giáo viên → Nhập tên Workspace (VD: *"Tiếng Nhật Cô Lan"*), chọn môn chính (`Tiếng Nhật` → tự động bật preset `enable_furigana = true` và các tag mẫu: `Kanji`, `Từ vựng`, `Ngữ pháp`, `Đọc hiểu`, `Nghe hiểu`, `Kaiwa`).
4. Vào `/studio/courses` → Tạo Khóa học (VD: *"Lộ trình JLPT N4 — 12 Tuần"*).
5. Tạo Module `Tuần 1` → Tạo Lesson `Bài 1: Ngữ pháp thể Khả năng`:
   - Thêm Block `Slide Embed` (dán link Canva) → App tự chuyển sang iframe preview.
   - Thêm Block `PDF` (upload file tóm tắt).
   - Thêm `Flashcard Deck` (import 20 từ bằng file CSV).
   - Thêm `Assignment` dạng Quiz (import 15 câu trắc nghiệm + 1 bài đọc hiểu nhóm 3 câu) & 1 Assignment dạng `Manual Task` (yêu cầu học sinh quay clip đọc 5 câu ví dụ up YouTube Unlisted/Drive hoặc ghi âm trực tiếp).
6. Vào `/studio/classrooms` → Tạo Lớp *"N4 Tối T2-T4 (K05)"* liên kết tới khóa học vừa tạo → Hệ thống sinh `invite_code` (VD: `LAN-N4K05`) và đường link mời trực tiếp.
7. Giáo viên mở khóa `Tuần 1`, đặt Deadline BTVN là `20:00 Thứ 4`, bật cờ `Ẩn đáp án cho đến sau Deadline` (nếu muốn) → Gửi link mời vào nhóm Zalo lớp.

*Edge Cases cần xử lý:*
- Link Canva/Google Slides không ở chế độ công khai ("Anyone with the link can view"): Hiển thị cảnh báo nhỏ kèm hướng dẫn 2 bước mở quyền xem ngay dưới khung preview của giáo viên.
- Giáo viên muốn sửa nội dung khóa học khi đã có 2 lớp đang học: Sửa ở `Course` sẽ cập nhật nội dung lý thuyết chung, nhưng **không làm hỏng bài đã nộp (`submissions`)** của học sinh (snapshot đáp án & điểm của bài đã nộp được lưu riêng trong `submissions.answers_json`).

---

### Flow 2: Học sinh Gia nhập Lớp & Hoàn thành Bài học Tuần
1. Học sinh bấm link mời từ Zalo (VD: `/join/LAN-N4K05`) → Nếu chưa đăng nhập thì chuyển sang đăng nhập Google 1 chạm rồi tự quay lại đúng link mời.
2. Bấm **"Gửi yêu cầu vào lớp"** → Trạng thái `enrollment.status = 'pending'` (hoặc `'active'` ngay nếu giáo viên tắt chế độ duyệt tay).
3. Giáo viên thấy thông báo `1 học sinh chờ duyệt` → Kiểm tra đã đóng học phí ngoài → Bấm **Duyệt (Approve)**.
4. Học sinh vào `/learn/classrooms/[id]`:
   - Thấy giao diện **Lộ trình Accordion (kiểu Dungmori)**: Thanh % tiến độ tổng, nút **"Tiếp tục bài đang học"** nổi bật ở trên cùng, danh sách các Tuần. Tuần 1 đang mở, Tuần 2 hiển thị biểu tượng ổ khóa kèm nhãn *"Chưa mở khóa"*.
5. Học sinh bấm vào Bài 1:
   - Xem Slide bài giảng (có nút phóng to toàn màn hình), bật/tắt **Furigana** ở phần tóm tắt lý thuyết, tải PDF, lưu ghi chú cá nhân nếu cần.
   - Chuyển sang Tab **Flashcard**: Lật nhanh 20 từ vựng, nghe phát âm, bấm `Chưa thuộc` hoặc `Đã thuộc`.
   - Chuyển sang Tab **Bài tập**: Làm bài Quiz và nộp bài Nói/Viết.
   - Bấm **"Đánh dấu hoàn thành bài học"** (hoặc hệ thống tự động đánh dấu hoàn thành khi đã nộp đủ bài tập bắt buộc của bài đó).

*Edge Cases cần xử lý:*
- Học sinh rời trang giữa chừng khi đang làm bài tập dài: Tự động lưu bản nháp (`in_progress`) vào LocalStorage + đồng bộ debounce lên Supabase để mở lại không mất bài đã khoanh.
- Quá giờ đếm ngược (khi có `time_limit`): Hệ thống cảnh báo ở mốc 5 phút và 1 phút cuối; hết giờ tự động nộp bài với các câu đã chọn.

---

### Flow 3: Làm bài 4 Kỹ năng & Vòng lặp Vá lỗ hổng (Smart Mistake Loop)
1. **Với bài Auto-graded (Đọc / Nghe / Từ vựng / Ngữ pháp):**
   - Chế độ `Practice`: Trả lời từng câu → hiện ngay Xanh/Đỏ + Giải thích chi tiết của giáo viên.
   - Chế độ `Homework`: Nộp toàn bài → Hệ thống chấm điểm ngay. Nếu giáo viên bật `show_answers_after_due` và chưa hết hạn, học sinh chỉ thấy trạng thái *"Đã nộp thành công — Đáp án sẽ mở lúc 20:00 Thứ 4"*; sau thời điểm đó tự động mở lời giải chi tiết.
   - **Tự động cập nhật Sổ lỗi sai:** Mọi câu học sinh làm sai được upsert vào `student_mistakes` (`wrong_count += 1`, `consecutive_correct = 0`, `is_mastered = false`).
   - Nếu học sinh khoanh đúng nhưng vẫn thấy mơ hồ → Bấm icon lá cờ **"Hỏi Sensei"** + gõ 1 dòng thắc mắc (VD: *"Em chưa hiểu sao không dùng に ở đây"*).
2. **Với bài Manual Task (Nói Kaiwa / Viết):**
   - Học sinh chọn 1 trong các hình thức giáo viên cho phép: Dán URL Video (app hiển thị khung xem thử để học sinh tự check link có mở được không), bấm nút **Ghi âm trực tiếp** (có sóng âm & nghe lại trước khi nộp), gõ đoạn văn tiếng Nhật, hoặc chụp ảnh trang vở (nén WebP tự động).
   - Trạng thái bài nộp chuyển thành `submitted (Chờ giáo viên chấm)`.
3. **Phiên ôn luyện Lỗi sai (Student Mistake Review):**
   - Vào mục **"Sổ tay Lỗi sai"** trên thanh điều hướng: Thấy tổng số câu chưa khắc phục + bảng phân tích % độ chính xác theo từng `knowledge_tag` (VD: `Trợ từ: 48%`).
   - Bấm **"Luyện ngay 10 câu hay sai"** hoặc **"Luyện riêng chủ đề Trợ từ"**.
   - Khi trả lời đúng 1 câu trong sổ lỗi sai → `consecutive_correct += 1`. Khi `consecutive_correct >= 2` (tính trên các phiên ôn cách nhau, không tính bấm lại ngay lập tức trong 1 phiên), câu đó chuyển thành `is_mastered = true` và biến mất khỏi danh sách cần ôn.

---

### Flow 4: Chấm bài Siêu tốc & Chuẩn bị Trước giờ Lên lớp (Teacher)
1. **Chấm bài Nói/Viết qua Grading Queue (`/studio/grading`):**
   - Giáo viên mở Hàng đợi chấm bài (lọc theo lớp hoặc tất cả lớp).
   - Cột trái: Hiện đề bài + bài nộp của học sinh (xem video nhúng / nghe audio / zoom ảnh chụp vở / đọc bài viết).
   - Cột phải: Ô nhập điểm (VD: `8.5 / 10`), chọn trạng thái (`Đạt` hoặc `Yêu cầu làm lại`), gõ nhận xét hoặc bấm nút **Ghi âm sửa phát âm** (30–60s).
   - Bấm **"Lưu & Sang bạn tiếp theo"** (`Ctrl + Enter`) → Tự động nhảy ngay sang bài chưa chấm kế tiếp không cần tải lại trang.
   - Học sinh nhận được điểm, lời nhận xét và audio sửa phát âm ngay khi mở lại bài tập (nếu trạng thái là `Redo`, nút **"Nộp lại bài"** tự động mở ra).
2. **Kiểm tra Lớp trước giờ dạy 10 phút:**
   - Mở tab **Ma trận Tiến độ (Progress Matrix)** của Lớp N4: Nhìn ngay 3 ô màu đỏ (chưa làm bài tập Tuần 3) để nhắn nhắc trước giờ.
   - Mở tab **Phân tích Lỗi sai lớp học**: Xem **Top 5 câu cả lớp sai nhiều nhất** + **3 câu học sinh gắn cờ "Hỏi Sensei"** → Bấm chế độ trình chiếu gọn để chữa trực tiếp trên Zoom/lớp học.
3. **Cuối tuần / Sau buổi học:**
   - Vào tab **Nhật ký buổi học (Session Log)**: Tạo bản ghi Buổi 6, tick điểm danh 1 chạm (mặc định tất cả "Có mặt", chỉ cần bấm vào bạn nào nghỉ), gắn link bài học & BTVN của buổi hôm nay.
   - Bấm **"Copy báo cáo nhanh ra Zalo"** (báo cáo tổng hợp lớp hoặc báo cáo cá nhân gửi phụ huynh) → Dán thẳng vào Zalo trong 3 giây.
