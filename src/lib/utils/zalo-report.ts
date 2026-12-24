export interface PersonalZaloReportInput {
  classroomName: string;
  studentName: string;
  updatedAt?: Date;
  completedLessons: number;
  unlockedLessons: number;
  submittedCount: number;
  totalAssigned: number;
  avgScore: number | null;
  missingOrRedoTitles: string[];
  topWeakTags: Array<{ tag: string; count: number }>;
  customNote?: string;
}

export interface ClassReminderZaloReportInput {
  classroomName: string;
  assignmentTitle: string;
  dueAtFormatted?: string | null;
  doneNames: string[];
  missingNames: string[];
  directAssignmentUrl: string;
}

function formatDateVi(date: Date): string {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatPersonalZaloReport(
  input: PersonalZaloReportInput
): string {
  const percent =
    input.unlockedLessons > 0
      ? Math.round((input.completedLessons / input.unlockedLessons) * 100)
      : 0;
  const dateStr = formatDateVi(input.updatedAt ?? new Date());
  const avgStr = input.avgScore !== null ? `${input.avgScore}/10` : "Chưa có";

  const missingBlock =
    input.missingOrRedoTitles.length > 0
      ? input.missingOrRedoTitles.map((t) => `  • ${t}`).join("\n")
      : "  • Không có (đã hoàn thành đủ!)";

  const weakBlock =
    input.topWeakTags.length > 0
      ? input.topWeakTags.map((t) => `${t.tag} (${t.count} câu)`).join(", ")
      : "Đang nắm tốt kiến thức!";

  const lines = [
    `📊 BÁO CÁO HỌC TẬP — ${input.classroomName}`,
    `👤 Học viên: ${input.studentName}`,
    `📅 Cập nhật: ${dateStr}`,
    `────────────────────`,
    `✅ Tiến độ bài học: ${input.completedLessons}/${input.unlockedLessons} bài (${percent}%)`,
    `📝 Bài tập đã hoàn thành: ${input.submittedCount}/${input.totalAssigned} bài`,
    `⭐ Điểm trung bình: ${avgStr}`,
    `⏳ Bài tập chưa nộp / Cần làm lại:`,
    missingBlock,
    `🎯 Kiến thức cần ôn thêm: ${weakBlock}`,
  ];

  if (input.customNote && input.customNote.trim().length > 0) {
    lines.push(`💬 Nhận xét của giáo viên: ${input.customNote.trim()}`);
  }

  return lines.join("\n");
}

export function formatClassReminderZaloReport(
  input: ClassReminderZaloReportInput
): string {
  const totalStudents = input.doneNames.length + input.missingNames.length;
  const doneStr =
    input.doneNames.length > 0 ? input.doneNames.join(", ") : "Chưa có";
  const missingStr =
    input.missingNames.length > 0
      ? input.missingNames.join(", ")
      : "Tất cả đã nộp đủ!";

  return [
    `📢 NHẮC BÀI TẬP — ${input.classroomName}`,
    `📝 Bài tập: ${input.assignmentTitle}`,
    `⏰ Hạn nộp: ${input.dueAtFormatted || "Không giới hạn"}`,
    `────────────────────`,
    `✅ Đã hoàn thành (${input.doneNames.length}/${totalStudents}): ${doneStr}`,
    `⏳ Chưa nộp (${input.missingNames.length}): ${missingStr}`,
    `👉 Link làm bài: ${input.directAssignmentUrl}`,
    `Các bạn chưa nộp tranh thủ hoàn thành trước giờ học nhé!`,
  ].join("\n");
}
