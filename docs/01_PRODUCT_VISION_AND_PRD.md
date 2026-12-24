# 01. PRODUCT VISION & PRODUCT REQUIREMENTS DOCUMENT (PRD)

## 1. Tầm nhìn Sản phẩm (Product Vision)
Xây dựng **ManabiLMS** — nền tảng **Micro-LMS & Hệ thống Bài tập Tương tác Toàn diện** dành riêng cho **giáo viên độc lập, gia sư và lớp học quy mô nhỏ–vừa**, nơi giáo viên có thể tự thiết kế lộ trình bài bản theo module (tương tự trải nghiệm học có cấu trúc của các trung tâm lớn như Dungmori), nhưng giữ toàn quyền kiểm soát giáo trình, tiến độ từng lớp và theo sát năng lực từng học sinh.

### Vấn đề thị trường đang giải quyết (Problem Statement)
1. **Với Giáo viên dạy thêm / Gia sư độc lập:**
   - Phải ghép nối 4–5 công cụ rời rạc: gửi bài qua Zalo, lưu slide trên Canva/Drive, tạo trắc nghiệm bằng Google Forms, từ vựng trên Quizlet, chấm nói/viết qua tin nhắn rời rạc → **mất kiểm soát tiến độ, tốn hàng giờ chấm bài và báo cáo phụ huynh**.
   - Các nền tảng dạy học đại trà (Dungmori, Migii, Duolingo) bán giáo trình cứng của họ, không phải công cụ để giáo viên tự đưa giáo trình cá nhân lên.
   - Các LMS truyền thống (Moodle, Canvas) quá phức tạp, xấu trên điện thoại và thiếu hoàn toàn tính năng chuyên biệt cho ngôn ngữ như Furigana, nhóm câu hỏi Đọc/Nghe hiểu, Sổ lỗi sai.
2. **Với Học sinh (THCS/THPT/Sinh viên luyện thi JLPT & học kèm):**
   - Học tại nhà thiếu cảm giác có "lộ trình rõ ràng", không biết tuần này cần xong gì, bài nào còn nợ.
   - Làm xong bài tập giấy hoặc Google Forms xong là bỏ đó, không có cơ chế tự gom các câu đã làm sai để ôn lại cho đến khi thực sự nắm vững.

### Định vị Khác biệt (Unique Value Proposition)
> **"Sức mạnh lộ trình của Trung tâm lớn + Sự linh hoạt cho Giáo viên độc lập + Trải nghiệm làm bài tập 4 kỹ năng thông minh cho Học sinh."**

---

## 2. Nguyên tắc Thiết kế Cốt lõi (Architectural & Product Pillars)

1. **Lõi Đa Môn – Tiện ích Theo Môn (Subject-Agnostic Core + Feature Flags):**
   - Cấu trúc `Course -> Module -> Lesson -> Content Blocks / Flashcards / Assignments` áp dụng được cho mọi môn (Tiếng Nhật, Tiếng Anh, Toán, Lý, Tin học...).
   - Khi tạo khóa học, giáo viên chọn `subject_type` (VD: `japanese`, `english`, `general`) để bật các cờ tiện ích (`enable_furigana`, `enable_tts_jp`, `default_skill_tags`).
2. **Zero-Friction Content Delivery (Không ép quay Video):**
   - Giáo viên dạy thêm thường đã có sẵn Slide trên **Canva / Google Slides / PowerPoint**. App ưu tiên **Slide Embed Player** + **Tóm tắt lý thuyết** + **PDF tải về**, để **Video URL** là slot tùy chọn (Optional).
3. **Đủ 4 Kỹ năng (Nghe – Nói – Đọc – Viết) qua 2 động cơ chấm điểm:**
   - **Auto-graded Engine:** Xử lý Nghe hiểu, Đọc hiểu, Từ vựng, Kanji, Ngữ pháp với 6 dạng câu hỏi + nhóm câu hỏi theo ngữ cảnh (Question Groups).
   - **Manual Grading Engine:** Xử lý Nói/Kaiwa (nộp Video URL hoặc ghi âm ngắn trực tiếp), Viết/Chữ Hán/Tự luận (gõ văn bản hoặc chụp ảnh vở) đi kèm **Hàng đợi chấm bài siêu tốc** cho giáo viên.
4. **Học tập hướng dữ liệu lỗi sai (Mistake-Driven Mastery):**
   - Không chỉ chấm điểm lấy lệ; hệ thống tự động đưa mọi câu sai vào **Sổ lỗi sai thông minh**, phân tích điểm yếu theo **Thẻ kiến thức (Knowledge Tags)**, và cho phép học sinh gắn cờ **Câu phân vân cần hỏi Sensei**.
5. **Tối ưu Tốc độ cho Giáo viên (Teacher Productivity First):**
   - Nhân bản khóa học 1 chạm, Import câu hỏi/Flashcard hàng loạt từ Excel/CSV, mở khóa bài theo từng lớp, và nút **Copy báo cáo nhanh ra Zalo** trong 3 giây.

---

## 3. Danh mục Yêu cầu Chức năng Toàn diện (Feature Inventory)

### 3.1. Phân hệ Quản lý Multi-Tenant & Tài khoản
| Mã | Tính năng | Mô tả chi tiết | Version |
| :--- | :--- | :--- | :--- |
| `AUTH-01` | Đăng nhập / Đăng ký đa phương thức | Email/Password + Google OAuth 1 chạm qua Supabase Auth. | **v1.0 MVP** |
| `AUTH-02` | Dual-Role Profile | Một tài khoản có thể đồng thời làm Giáo viên (sở hữu Workspace) và Học sinh (tham gia lớp khác). | **v1.0 MVP** |
| `AUTH-03` | Workspace Giáo viên | Mỗi giáo viên tạo Workspace riêng (`name`, `slug`, `bio`, `avatar`, cấu hình môn mặc định). | **v1.0 MVP** |
| `AUTH-04` | Trợ giảng (TA / Co-teacher) | Mời thêm trợ giảng vào Workspace với quyền chấm bài, điểm danh nhưng không được xóa khóa học. | **v2.0** |
| `AUTH-05` | Cổng Phụ huynh (Parent Link) | Link xem tiến độ chỉ đọc (có mã PIN) cho phụ huynh theo dõi lịch sử học và bài nộp của con. | **v2.0** |

### 3.2. Phân hệ Giáo trình & Biên soạn Nội dung (Teacher Studio)
| Mã | Tính năng | Mô tả chi tiết | Version |
| :--- | :--- | :--- | :--- |
| `CMS-01` | Cấu trúc 3 tầng & Nhân bản | Tạo `Course -> Module (Tuần/Chương) -> Lesson`, kéo thả đổi thứ tự, gắn nhãn kỹ năng (`skill_tag`), nút **Clone Course** cho khóa mới. | **v1.0 MVP** |
| `CMS-02` | Trình soạn Khối nội dung linh hoạt | Trong 1 bài học có thể xếp chồng nhiều khối: `Slide Embed` (Canva/Google Slides/PPT), `Video Embed` (YouTube/Vimeo/Drive — Optional), `Rich Text` (hỗ trợ Furigana), `PDF Download`, `Audio Player`. | **v1.0 MVP** |
| `CMS-03` | Bộ xử lý Furigana tự động | Nhập `[漢字](かんじ)` → render `<ruby>` chuẩn, xem trước trực tiếp khi soạn. | **v1.0 MVP** |
| `CMS-04` | Trình soạn Quiz 6 dạng + Question Group | Hỗ trợ: Trắc nghiệm 1 đáp án, Nhiều đáp án/Đúng-Sai, Điền từ, Sắp xếp thứ tự (`★`), Nối cặp (Matching), và **Question Group** (1 đoạn văn/audio kèm nhiều câu con). Gắn lời giải chi tiết & `knowledge_tags`. | **v1.0 MVP** |
| `CMS-05` | Trình tạo Bài tập Tự luận / Nói / Viết | Cấu hình loại bài nộp chấp nhận: `Text`, `Video URL` (YouTube/Drive/Loom), `Audio Record`, `Image Upload` (chụp vở); kèm tiêu chí chấm điểm (Rubric text) & bài mẫu. | **v1.0 MVP** |
| `CMS-06` | Bulk Import Excel / CSV | Tải file mẫu Excel/CSV, kéo thả để nhập nhanh hàng loạt câu hỏi Quiz và bộ thẻ Flashcard (có bước Preview & báo lỗi từng dòng trước khi lưu). | **v1.0 MVP** |
| `CMS-07` | Chế độ Student Preview | Nút xem trước bài học & bài tập chính xác như giao diện học sinh nhìn thấy trên Mobile/PC. | **v1.0 MVP** |
| `CMS-08` | Thư viện Câu hỏi dùng chung (Question Bank) | Kho câu hỏi độc lập theo tag để giáo viên bốc ngẫu nhiên tạo đề kiểm tra định kỳ hoặc thi thử. | **v1.5** |

### 3.3. Phân hệ Vận hành Lớp học & Chấm bài (Classroom Operations)
| Mã | Tính năng | Mô tả chi tiết | Version |
| :--- | :--- | :--- | :--- |
| `CLS-01` | Quản lý Lớp & Mã mời | Tạo nhiều lớp từ 1 giáo trình gốc, sinh `Invite Code` & link mời, cấu hình duyệt tay (`Pending -> Active`) sau khi học sinh đóng học phí ngoài. | **v1.0 MVP** |
| `CLS-02` | Điều tiết tiến độ (Drip Unlock & Deadlines) | Khóa/mở từng Module riêng cho từng lớp, đặt hạn nộp (Deadline) và cờ **Ẩn đáp án cho đến sau Deadline** cho từng bài tập. | **v1.0 MVP** |
| `CLS-03` | Hàng đợi chấm bài siêu tốc (Grading Queue) | Gom toàn bộ bài Nói (Video/Audio) & Viết (Text/Ảnh vở) chưa chấm của mọi lớp vào 1 luồng; xem bài trái – chấm điểm, nhận xét text/ghi âm phải; nút `Đạt` / `Yêu cầu làm lại` + `Lưu & Bài kế tiếp`. | **v1.0 MVP** |
| `CLS-04` | Nhật ký buổi học & Điểm danh | Ghi nhận Timeline từng buổi dạy (Ngày, nội dung đã học, bài tập giao về nhà, trạng thái đi học/nghỉ phép của từng học sinh). | **v1.0 MVP** |
| `CLS-05` | Ma trận tiến độ & Top câu sai nhiều nhất | Bảng ma trận Học sinh × Bài tập tô màu trạng thái; thống kê tự động Top câu cả lớp sai nhiều nhất & danh sách câu học sinh gắn cờ "Cần hỏi Sensei". | **v1.0 MVP** |
| `CLS-06` | Copy báo cáo nhanh ra Zalo | Xuất text format đẹp cho cả lớp hoặc từng cá nhân (tiến độ, điểm TB, bài chưa nộp, chủ đề yếu) chỉ với 1 click Copy. | **v1.0 MVP** |
| `CLS-07` | Quản lý Học phí & VietQR tự động | Tạo kỳ thu học phí tháng/khóa, mã VietQR động, Webhook tự động xác nhận & mở khóa lớp. | **v2.0** |

### 3.4. Phân hệ Học sinh (Student Portal)
| Mã | Tính năng | Mô tả chi tiết | Version |
| :--- | :--- | :--- | :--- |
| `STU-01` | Lộ trình Accordion kiểu Dungmori | Xem khóa học theo từng Module/Tuần, thanh % tiến độ, trạng thái `Hoàn thành / Đang học / Khóa`, tag kỹ năng, nút "Học tiếp" ngay đầu trang. | **v1.0 MVP** |
| `STU-02` | Không gian Học bài (Lesson Viewer) | Xem Slide toàn màn hình, xem Video (nếu có), đọc tóm tắt có nút bật/tắt Furigana, nghe Audio, tải PDF, ghi chú cá nhân cho từng bài. | **v1.0 MVP** |
| `STU-03` | Làm bài tập Trắc nghiệm & Đọc/Nghe hiểu | Hỗ trợ 2 chế độ (`Practice`: xem giải thích ngay từng câu; `Homework/Exam`: đếm ngược, Flag câu phân vân, nộp mới chấm). Split-view trên PC / Sticky passage trên Mobile cho bài đọc/nghe dài. | **v1.0 MVP** |
| `STU-04` | Nộp bài Nói (Kaiwa) & Viết | Dán Video URL (có preview kiểm tra quyền xem), ghi âm trực tiếp trên web, gõ đoạn văn hoặc chụp/chọn ảnh vở nén tự động; xem nhận xét & nghe audio sửa phát âm của giáo viên. | **v1.0 MVP** |
| `STU-05` | Flashcard gắn theo bài | Lật thẻ 2 mặt (Kanji/Từ vựng ↔ Đọc + Nghĩa + Ví dụ + phát âm Audio/Web Speech TTS), đánh dấu `Chưa thuộc / Đã thuộc`, chế độ chỉ lọc thẻ chưa thuộc. | **v1.0 MVP** |
| `STU-06` | Sổ tay Lỗi sai Thông minh (Mistake Loop) | Tự động gom câu sai; cho phép luyện tập lại; câu sai chỉ thoát khỏi sổ khi làm đúng **2 lần liên tiếp** ở các phiên khác nhau. | **v1.0 MVP** |
| `STU-07` | Thống kê Điểm yếu & Câu hỏi cho Sensei | Xem độ chính xác theo `knowledge_tags`, bấm luyện riêng chủ đề yếu; bấm nút "Hỏi Sensei" kèm ghi chú thắc mắc ở bất kỳ câu hỏi nào. | **v1.0 MVP** |
| `STU-08` | Ôn tập SRS "Thời điểm vàng" | Thuật toán lặp lại giãn cách 5 cấp độ ghi nhớ (kiểu MochiKanji) + nhắc ôn mỗi ngày. | **v1.5** |
| `STU-09` | Luyện viết chữ Hán (Kanji Canvas) | Luyện vẽ theo thứ tự nét với dữ liệu SVG, tách bộ thủ & kiểm tra nét vẽ. | **v1.5** |
| `STU-10` | Phòng thi thử JLPT & Biểu đồ Radar | Đề thi chuẩn cấu trúc N5–N1, bấm giờ từng phần, cảnh báo điểm liệt (19/60), biểu đồ Radar 5 kỹ năng. | **v1.5** |
| `STU-11` | Đọc hiểu Tra từ 1 chạm (Offline Dict) | Chạm vào từ trong bài đọc để xem nghĩa & âm đọc tức thì (dữ liệu từ điển JMdict tĩnh) và lưu vào bộ thẻ cá nhân. | **v1.5** |
| `STU-12` | Gamification (Streak, Quests, Leaderboard) | Chuỗi ngày học, Streak Freeze, nhiệm vụ ngày, điểm XP, bảng xếp hạng nội bộ lớp học. | **v1.5** |
| `STU-13` | Trợ lý AI & Chấm phát âm Shadowing | Chatbot giải thích ngữ pháp sâu theo ngữ cảnh câu sai, chấm điểm phát âm & nhấn trọng âm (Pitch Accent), AI gợi ý sinh câu hỏi cho giáo viên. | **v3.0** |
| `STU-14` | Mobile App & Học Offline | Đóng gói Capacitor / React Native dùng chung API, tải trước Flashcard/Audio/Bài tập để học không cần mạng, Battle Quiz 1v1. | **v3.0** |

---

## 4. Yêu cầu Phi chức năng (Non-Functional Requirements — NFRs)
1. **Hiệu năng (Performance):**
   - Thời gian tải trang lộ trình học sinh (LCP) `< 2.0s` trên mạng 4G di động.
   - Tối ưu nén ảnh vở học sinh ở phía trình duyệt (`browser-image-compression`) về WebP `<= 300KB` trước khi upload để tiết kiệm dung lượng Storage và tải nhanh cho giáo viên.
2. **Trải nghiệm Di động (Mobile-First & PWA):**
   - 80% học sinh sẽ mở link từ Zalo trên điện thoại → Mọi nút bấm tối thiểu `44x44px`, vùng đọc hiểu có thể thu gọn/mở rộng, cài đặt được PWA lên màn hình chính.
3. **Bảo mật & Cô lập dữ liệu (Security & Tenant Isolation):**
   - Bắt buộc bật **Supabase Row Level Security (RLS)** trên 100% bảng nghiệp vụ.
   - Sanitize toàn bộ nội dung Rich Text & Embed URL; chống XSS trong bộ render Furigana.
   - Đảm bảo đáp án bài kiểm tra không lộ trong Network Tab khi đang ở chế độ thi/homework ẩn đáp án.
4. **Chi phí & Khả năng mở rộng (Cost & Scalability):**
   - Kiến trúc MVP vận hành ổn định trong Free/Starter tier của Vercel + Supabase cho 5–20 giáo viên và ~500 học sinh hoạt động thường xuyên.
   - Cơ chế lưu trữ media có TTL/cleanup policy (hoặc chuyển sang Cloudflare R2 không tính phí egress) khi quy mô vượt 500 học sinh.
