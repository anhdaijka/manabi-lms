# 09. UI/UX SITEMAP, WIREFRAMES & DESIGN SYSTEM

Tài liệu định chuẩn hệ thống giao diện (Design System), sơ đồ điều hướng (Sitemap) và bố cục khung dây (Wireframe) để Antigravity Agent tạo UI đồng nhất, sạch sẽ, hiện đại và đạt chuẩn sử dụng trên cả điện thoại (375px) lẫn máy tính (1280px+).

---

## 1. Design Tokens & Visual Language

### 1.1. Bảng Màu (Color System — Lấy cảm hứng Emerald sạch sẽ & hiện đại)
| Vai trò | Tailwind Token | Hex Tham chiếu | Ứng dụng |
| :--- | :--- | :--- | :--- |
| **Primary (Brand)** | `emerald-600` / `emerald-700` | `#059669` / `#047857` | Nút hành động chính, thanh tiến độ, module đang mở, trạng thái hoàn thành. |
| **Primary Soft** | `emerald-50` / `emerald-100` | `#ECFDF5` / `#D1FAE5` | Nền badge hoàn thành, nền khối lời giải đúng, tiêu đề Accordion mở. |
| **Secondary Accent** | `teal-600` / `indigo-600` | `#0D9488` / `#4F46E5` | Phân biệt Teacher Studio (Indigo/Slate nhẹ) với Student Portal (Emerald). |
| **Background** | `slate-50` / `white` | `#F8FAFC` / `#FFFFFF` | Nền tổng thể `slate-50`, thẻ Card nền `white` có border `slate-200` mảnh. |
| **Text Primary / Muted** | `slate-900` / `slate-500` | `#0F172A` / `#64748B` | Đảm bảo độ tương phản WCAG AA (>= 4.5:1) khi đọc đoạn văn dài. |
| **Semantic Status** | `green-600` (Đúng/Đạt), `amber-500` (Chờ/Làm lại), `rose-600` (Sai/Quá hạn), `sky-600` (Chờ chấm) | — | Dùng nhất quán trên Progress Matrix, Quiz Review và Grading Queue. |

### 1.2. Typography Tối ưu Song ngữ Việt – Nhật
- **Font Stack bắt buộc (load qua `next/font/google`):**
  - Tiếng Việt & UI chung: **`Inter`** (weight 400, 500, 600, 700).
  - Nội dung tiếng Nhật: **`Noto Sans JP`** (weight 400, 500, 700) làm fallback ưu tiên cho chữ Kanji/Kana để nét chữ hiển thị chuẩn Nhật (không bị dính kiểu chữ Trung Quốc trên Windows/Android!).
- **Quy chuẩn cỡ chữ & dòng cho nội dung có Furigana:**
  - Đoạn văn đọc hiểu / Câu hỏi tiếng Nhật: tối thiểu `text-base` (`16px`–`18px`), **`leading-[2.1]`** (line-height rộng để phần `<rt>` phiên âm không đè lên dòng phía trên).
  - Flashcard mặt trước: `text-4xl sm:text-5xl font-bold tracking-wide`.

### 1.3. Quy chuẩn Mobile-First & Touch Accessibility
- Mọi nút bấm tương tác trên Mobile có chiều cao tối thiểu **`44px`** (`min-h-11`).
- Không dùng hover-only menu cho chức năng quan trọng (như nút Xóa/Sửa/Flag) vì điện thoại không có hover.
- Hỗ trợ cài đặt **PWA** (`manifest.json` + icon 192px/512px + `theme_color: #059669`) để học sinh ghim ra màn hình chính giống app native.

---

## 2. Sitemap Điều hướng Tổng thể

```text
[PUBLIC & AUTH]
├── /                                (Landing gọn + nút Đăng nhập)
├── /login & /register               (Email/Password + Google OAuth)
├── /onboarding                      (Chọn tạo Workspace Teacher hoặc nhập Invite Code)
└── /join/[inviteCode]               (Link mời lớp từ Zalo)

[STUDENT PORTAL — /learn/*] (Mobile: Bottom Tab Bar 3 mục | Desktop: Top Navigation)
├── /learn                           (Tab 1: Lớp của tôi + Nhập mã lớp)
├── /learn/classrooms/[id]           (Lộ trình Accordion kiểu Dungmori)
│   ├── /sessions                    (Nhật ký buổi học & bài bù)
│   └── /lessons/[lessonId]          (Lesson Viewer: Slide/Video/PDF/Text/Notes)
│       ├── /flashcards              (Lật thẻ Flashcard)
│       └── /assignments/[asgId]     (Quiz Player / Manual 4-Skill Submission)
├── /learn/mistakes                  (Tab 2: Sổ lỗi sai thông minh & Điểm yếu)
└── [Role Switcher / Profile Menu]   (Tab 3: Hồ sơ + Chuyển sang Teacher Studio nếu có)

[TEACHER STUDIO — /studio/*] (Desktop: Collapsible Left Sidebar | Mobile: Drawer)
├── /studio                          (Dashboard tổng quan việc cần làm)
├── /studio/courses                  (Thư viện Giáo trình + Clone Course)
│   └── /[courseId]                  (Course Tree Builder: Modules & Lessons)
│       └── /lessons/[lessonId]      (Blocks Editor + Flashcards + Assignments + Import CSV)
├── /studio/classrooms               (Quản lý các Lớp đang dạy)
│   └── /[classroomId]               (Sub-tabs: Ma trận | Học sinh | Lộ trình | Phân tích | Buổi học)
├── /studio/grading                  (Hàng đợi chấm bài siêu tốc Split-Pane)
└── /studio/settings                 (Cài đặt Workspace, Preset môn học, Dọn dẹp media)
```

---

## 3. Wireframe Cấu trúc 4 Màn hình Trọng điểm

### 3.1. Màn hình Lộ trình Học sinh (`/learn/classrooms/[id]`)
```text
┌──────────────────────────────────────────────────────────┐
│ ← Lớp N4 Tối T2-T4 (K05)       [Lộ trình][Buổi học][Lỗi] │
├──────────────────────────────────────────────────────────┤
│ ┌──────────────────────────────────────────────────────┐ │
│ │ Tiến độ của bạn: 44% (14/32 bài)  [████████░░░░░░░]  │ │
│ │ Tiếp tục: Tuần 2 - Bài 3: Ngữ pháp thể Khả năng  [→] │ │
│ └──────────────────────────────────────────────────────┘ │
│                                                          │
│ ▼ [Tuần 1: Nền tảng & Chữ Hán]          [Hoàn thành 4/4] │
│   ├── [✓] Bài 1: Kanji Chủ đề Gia đình       [Kanji]     │
│   ├── [✓] Bài 2: Từ vựng bài 1               [Từ vựng]   │
│   └── [✓] Bài 3: Quiz & Nộp clip đọc bài     [9.0/10]    │
│                                                          │
│ ▼ [Tuần 2: Ngữ pháp & Đọc hiểu]           [Đang học 1/4] │
│   ├── [✓] Bài 1: Slide Ngữ pháp              [Ngữ pháp]  │
│   ├── [●] Bài 2: Bài tập Đọc hiểu      [Hạn T4 20:00]    │
│   └── [○] Bài 3: Nộp Kaiwa Tuần 2         [Chưa nộp]     │
│                                                          │
│ ▶ 🔒 [Tuần 3: Luyện nghe & Tổng hợp]    [Chưa mở khóa]   │
└──────────────────────────────────────────────────────────┘
```

### 3.2. Màn hình Làm bài Đọc/Nghe hiểu Split-View (PC vs Mobile)
```text
[DESKTOP >= 1024px — Split 50/50]
┌─────────────────────────────┬────────────────────────────┐
│ ← Bài đọc Tuần 2  [⏱ 24:10] │ [あ/漢 Furigana: ON] [Grid]│
├─────────────────────────────┼────────────────────────────┤
│ [ĐOẠN VĂN / AUDIO CỐ ĐỊNH]  │ Câu 1/4          [🚩 Flag] │
│ ┌─────────────────────────┐ │ Tác giả muốn nói điều gì?  │
│ │ ▶ ━━●────── 01:12/02:30 │ │ ( ) A. Lựa chọn 1          │
│ └─────────────────────────┘ │ (●) B. Lựa chọn 2          │
│ [日本](にほん)の[秋](あき)は  │ ( ) C. Lựa chọn 3          │
│ とても[美](うつく)しい...    │ ( ) D. Lựa chọn 4          │
│ (Cuộn độc lập bên trái)     │ ────────────────────────── │
│                             │ Câu 2/4 ...                │
│                             │         [Lưu nháp][Nộp bài]│
└─────────────────────────────┴────────────────────────────┘

[MOBILE 375px — Sticky Collapsible Passage]
┌───────────────────────────┐
│ ← Bài đọc [⏱24:10] [あ/漢] │
├───────────────────────────┤
│ ▼ Xem đoạn văn / Audio    │ <-- Bấm 1 chạm thu gọn/mở rộng
│ ▶ ━━●─── 01:12  [Thu gọn] │
├───────────────────────────┤
│ Câu 1/4          [🚩 Flag]│
│ Tác giả muốn nói điều gì? │
│ ┌───────────────────────┐ │
│ │ A. Lựa chọn 1         │ │
│ └───────────────────────┘ │
│ ┌───────────────────────┐ │
│ │ B. Lựa chọn 2 (Selected)│
│ └───────────────────────┘ │
│ [← Trước] [1/4] [Tiếp →]  │
└───────────────────────────┘
```

### 3.3. Màn hình Ma trận Tiến độ Lớp học (`/studio/classrooms/[id]`)
```text
┌────────────────────────────────────────────────────────────────────┐
│ Lớp N4 Tối T2-T4 (K05)    [📋 Copy báo cáo Zalo] [+ Ghi buổi học]  │
│ [Ma trận] [Học sinh (12)] [Lộ trình & Hạn] [Phân tích lỗi] [Buổi]  │
├─────────────────┬──────────┬──────────┬───────────┬────────────────┤
│ Học viên        │ T1-Quiz  │ T1-Kaiwa │ T2-Đọc    │ T2-Kaiwa       │
├─────────────────┼──────────┼──────────┼───────────┼────────────────┤
│ Nguyễn Văn A    │ 🟢 9.0   │ 🟢 8.5   │ 🟢 8.0    │ 🔵 Chờ chấm    │
│ Trần Thị B      │ 🟢 7.5   │ 🟠 Làm lại│ 🔴 Quá hạn│ ⚪ Chưa nộp    │
│ Lê Minh C       │ 🟢 10.0  │ 🟢 9.5   │ 🟢 9.0    │ 🔵 Chờ chấm    │
└─────────────────┴──────────┴──────────┴───────────┴────────────────┘
```

### 3.4. Màn hình Hàng đợi Chấm bài Siêu tốc (`/studio/grading`)
```text
┌────────────────────────────────────────────────────────────────────┐
│ Hàng đợi chấm bài (Còn 5 bài)  [Lọc lớp ▼] [Lọc bài tập ▼]        │
├───────────────────────────────────┬────────────────────────────────┤
│ 👤 Nguyễn Văn A • Lớp N4 K05      │ BẢNG CHẤM ĐIỂM                 │
│ 📝 Kaiwa Tuần 2 • Nộp 19:40 T3    │ Điểm số: [ 8.5 ] / 10          │
│                                   │ Kết quả: (●) Đạt ( ) Làm lại   │
│ ┌───────────────────────────────┐ │                                │
│ │ [Embedded Video / Audio       │ │ Nhận xét text:                 │
│ │  Player hoặc Gallery Ảnh vở   │ │ ┌────────────────────────────┐ │
│ │  có nút Zoom + Xoay 90°]      │ │ │ Phát âm tự nhiên, chú ý    │ │
│ └───────────────────────────────┘ │ │ trường âm từ 勉強 nhé!     │ │
│                                   │ └────────────────────────────┘ │
│ [Xem đề bài & Tiêu chí chấm ▼]    │ [🎤 Ghi âm sửa phát âm (0:25)] │
│                                   │                                │
│                                   │ [Lưu & Bài kế tiếp (Ctrl+↵)]   │
└───────────────────────────────────┴────────────────────────────────┘
```
