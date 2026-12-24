"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FilePlus2,
  Loader2,
  MessageSquareText,
  Pencil,
  Phone,
  Plus,
  Printer,
  Save,
  Send,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteStudentProgressReportAction,
  markStudentReportSentAction,
  saveStudentProgressReportAction,
} from "@/lib/actions/student-reports";
import type {
  ReportSkillRating,
  SubjectType,
} from "@/lib/schemas/contracts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export interface ReportStudentOption {
  enrollment_id: string;
  student_id: string;
  full_name: string;
  email: string;
  student_alias: string;
  parent_name: string;
  parent_phone: string;
  behavior_tags: string[];
  auto_summary: string;
}

export interface ReportHistoryItem {
  id: string;
  student_id: string;
  enrollment_id: string | null;
  period_label: string;
  report_date: string;
  overall_rating: number;
  attendance_summary: string;
  skill_ratings: ReportSkillRating[];
  strengths: string;
  improvements: string;
  parent_message: string;
  status: "draft" | "finalized" | "sent";
  sent_via: string | null;
  sent_at: string | null;
  created_at: string;
}

const PERIOD_PRESETS = [
  "Nhận xét tuần này",
  "Tổng kết tháng",
  "Đánh giá giữa khóa",
  "Tổng kết cuối khóa",
];

const RATING_LABELS: Record<number, string> = {
  1: "Cần cố gắng nhiều",
  2: "Cần cải thiện",
  3: "Đạt yêu cầu",
  4: "Tốt",
  5: "Xuất sắc",
};

function defaultSkillsForSubject(subject: SubjectType): ReportSkillRating[] {
  if (subject === "japanese") {
    return [
      { skill: "Nghe hiểu (Choukai)", rating: 4, note: "" },
      { skill: "Nói / Phản xạ (Kaiwa)", rating: 4, note: "" },
      { skill: "Đọc hiểu (Dokkai)", rating: 4, note: "" },
      { skill: "Viết / Chữ Kanji", rating: 4, note: "" },
      { skill: "Từ vựng & Ngữ pháp", rating: 4, note: "" },
      { skill: "Thái độ & Chuyên cần", rating: 5, note: "" },
    ];
  }
  if (subject === "english") {
    return [
      { skill: "Listening (Nghe)", rating: 4, note: "" },
      { skill: "Speaking & Phát âm", rating: 4, note: "" },
      { skill: "Reading (Đọc hiểu)", rating: 4, note: "" },
      { skill: "Writing (Viết)", rating: 4, note: "" },
      { skill: "Từ vựng & Ngữ pháp", rating: 4, note: "" },
      { skill: "Thái độ & Chuyên cần", rating: 5, note: "" },
    ];
  }
  if (subject === "chinese") {
    return [
      { skill: "Nghe hiểu & Thanh điệu", rating: 4, note: "" },
      { skill: "Khẩu ngữ / Giao tiếp", rating: 4, note: "" },
      { skill: "Đọc hiểu", rating: 4, note: "" },
      { skill: "Chữ Hán & Viết câu", rating: 4, note: "" },
      { skill: "Từ vựng & Ngữ pháp", rating: 4, note: "" },
      { skill: "Thái độ & Chuyên cần", rating: 5, note: "" },
    ];
  }
  if (subject === "korean") {
    return [
      { skill: "Nghe hiểu", rating: 4, note: "" },
      { skill: "Nói & Phát âm", rating: 4, note: "" },
      { skill: "Đọc hiểu", rating: 4, note: "" },
      { skill: "Viết câu & Chính tả", rating: 4, note: "" },
      { skill: "Từ vựng & Ngữ pháp", rating: 4, note: "" },
      { skill: "Thái độ & Chuyên cần", rating: 5, note: "" },
    ];
  }
  return [
    { skill: "Tiếp thu bài giảng", rating: 4, note: "" },
    { skill: "Thực hành & Bài tập", rating: 4, note: "" },
    { skill: "Tương tác trong lớp", rating: 4, note: "" },
    { skill: "Thái độ & Chuyên cần", rating: 5, note: "" },
  ];
}

function renderStarsText(rating: number): string {
  const safe = Math.max(1, Math.min(5, Math.round(rating)));
  return `${"★".repeat(safe)}${"☆".repeat(5 - safe)}`;
}

function sanitizeZaloDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("84") && digits.length >= 10) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

function formatDateVi(iso: string): string {
  if (!iso) return "";
  try {
    const [y, m, d] = iso.slice(0, 10).split("-");
    if (y && m && d) return `${d}/${m}/${y}`;
    return iso;
  } catch {
    return iso;
  }
}

function buildZaloMessage(params: {
  classroomName: string;
  student: ReportStudentOption | undefined;
  periodLabel: string;
  reportDate: string;
  overallRating: number;
  attendanceSummary: string;
  skillRatings: ReportSkillRating[];
  strengths: string;
  improvements: string;
  parentMessage: string;
}): string {
  const studentDisplay =
    params.student?.student_alias || params.student?.full_name || "Học viên";
  const parentGreeting = params.student?.parent_name
    ? `Kính gửi Phụ huynh ${params.student.parent_name},`
    : "Kính gửi Quý Phụ huynh,";

  const lines: string[] = [
    `PHIẾU NHẬN XÉT HỌC TẬP — ${params.periodLabel.toUpperCase() || "ĐỊNH KỲ"}`,
    `Lớp: ${params.classroomName}`,
    `Học viên: ${studentDisplay}`,
    `Ngày nhận xét: ${formatDateVi(params.reportDate)}`,
    "",
    parentGreeting,
    `Giáo viên xin gửi kết quả học tập của ${studentDisplay} như sau:`,
    "",
    `★ Đánh giá chung: ${renderStarsText(params.overallRating)} (${params.overallRating}/5 — ${RATING_LABELS[params.overallRating] ?? ""})`,
  ];

  if (params.attendanceSummary.trim()) {
    lines.push(`• Chuyên cần & Tiến độ: ${params.attendanceSummary.trim()}`);
  }

  const validSkills = params.skillRatings.filter((s) => s.skill.trim());
  if (validSkills.length > 0) {
    lines.push("", "CHI TIẾT TỪNG KỸ NĂNG:");
    for (const item of validSkills) {
      const noteText = item.note.trim() ? ` — ${item.note.trim()}` : "";
      lines.push(
        `• ${item.skill.trim()}: ${renderStarsText(item.rating)} (${item.rating}/5)${noteText}`
      );
    }
  }

  if (params.strengths.trim()) {
    lines.push("", `ĐIỂM NỔI BẬT:\n${params.strengths.trim()}`);
  }

  if (params.improvements.trim()) {
    lines.push("", `CẦN CẢI THIỆN:\n${params.improvements.trim()}`);
  }

  if (params.parentMessage.trim()) {
    lines.push("", `LỜI NHẮN GỬI PHỤ HUYNH:\n${params.parentMessage.trim()}`);
  }

  lines.push(
    "",
    "Cảm ơn Quý Phụ huynh đã luôn đồng hành cùng con và lớp học!"
  );

  return lines.join("\n");
}

interface ClassroomReportsClientProps {
  classroomId: string;
  classroomName: string;
  courseTitle: string;
  subjectType: SubjectType;
  students: ReportStudentOption[];
  initialStudentId: string;
  reports: ReportHistoryItem[];
  migration013Missing: boolean;
}

export function ClassroomReportsClient({
  classroomId,
  classroomName,
  courseTitle,
  subjectType,
  students,
  initialStudentId,
  reports,
  migration013Missing,
}: ClassroomReportsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const initialStudent =
    students.find((s) => s.student_id === initialStudentId) ?? students[0];

  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState(
    initialStudent?.student_id ?? ""
  );
  const [periodLabel, setPeriodLabel] = useState(
    `Tổng kết tháng ${new Date().getMonth() + 1}/${new Date().getFullYear()}`
  );
  const [reportDate, setReportDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [overallRating, setOverallRating] = useState(4);
  const [attendanceSummary, setAttendanceSummary] = useState(
    initialStudent?.auto_summary ?? ""
  );
  const [skillRatings, setSkillRatings] = useState<ReportSkillRating[]>(() =>
    defaultSkillsForSubject(subjectType)
  );
  const [strengths, setStrengths] = useState("");
  const [improvements, setImprovements] = useState("");
  const [parentMessage, setParentMessage] = useState("");

  const [copiedZalo, setCopiedZalo] = useState(false);
  const [historyFilterStudentId, setHistoryFilterStudentId] =
    useState<string>("all");
  const [deleteTarget, setDeleteTarget] = useState<ReportHistoryItem | null>(
    null
  );

  const selectedStudent = useMemo(
    () => students.find((s) => s.student_id === selectedStudentId),
    [students, selectedStudentId]
  );

  const studentById = useMemo(() => {
    const map = new Map<string, ReportStudentOption>();
    for (const s of students) map.set(s.student_id, s);
    return map;
  }, [students]);

  const zaloMessage = useMemo(
    () =>
      buildZaloMessage({
        classroomName,
        student: selectedStudent,
        periodLabel,
        reportDate,
        overallRating,
        attendanceSummary,
        skillRatings,
        strengths,
        improvements,
        parentMessage,
      }),
    [
      classroomName,
      selectedStudent,
      periodLabel,
      reportDate,
      overallRating,
      attendanceSummary,
      skillRatings,
      strengths,
      improvements,
      parentMessage,
    ]
  );

  const zaloDigits = sanitizeZaloDigits(selectedStudent?.parent_phone || "");

  const filteredHistory = useMemo(() => {
    if (historyFilterStudentId === "all") return reports;
    return reports.filter((r) => r.student_id === historyFilterStudentId);
  }, [reports, historyFilterStudentId]);

  function handleSelectStudent(nextId: string) {
    setSelectedStudentId(nextId);
    const found = students.find((s) => s.student_id === nextId);
    if (!editingReportId && found) {
      setAttendanceSummary(found.auto_summary);
    }
  }

  function handleResetNewReport() {
    setEditingReportId(null);
    setPeriodLabel(
      `Tổng kết tháng ${new Date().getMonth() + 1}/${new Date().getFullYear()}`
    );
    setReportDate(new Date().toISOString().slice(0, 10));
    setOverallRating(4);
    setAttendanceSummary(selectedStudent?.auto_summary ?? "");
    setSkillRatings(defaultSkillsForSubject(subjectType));
    setStrengths("");
    setImprovements("");
    setParentMessage("");
  }

  function handleLoadReport(report: ReportHistoryItem, duplicate = false) {
    setEditingReportId(duplicate ? null : report.id);
    setSelectedStudentId(report.student_id);
    setPeriodLabel(
      duplicate ? `${report.period_label} (Kỳ mới)` : report.period_label
    );
    setReportDate(
      duplicate ? new Date().toISOString().slice(0, 10) : report.report_date
    );
    setOverallRating(report.overall_rating);
    setAttendanceSummary(report.attendance_summary);
    setSkillRatings(
      report.skill_ratings.length > 0
        ? report.skill_ratings.map((s) => ({ ...s }))
        : defaultSkillsForSubject(subjectType)
    );
    setStrengths(report.strengths);
    setImprovements(report.improvements);
    setParentMessage(report.parent_message);
    window.scrollTo({ top: 0, behavior: "smooth" });
    toast.info(
      duplicate
        ? "Đã nhân bản nội dung sang phiếu mới!"
        : "Đang chỉnh sửa phiếu nhận xét đã lưu."
    );
  }

  function updateSkillRow(index: number, patch: Partial<ReportSkillRating>) {
    setSkillRatings((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  }

  function addSkillRow() {
    if (skillRatings.length >= 16) return;
    setSkillRatings((prev) => [
      ...prev,
      { skill: "", rating: 4, note: "" },
    ]);
  }

  function removeSkillRow(index: number) {
    setSkillRatings((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleSaveReport(targetStatus: "draft" | "finalized") {
    if (!selectedStudent) {
      toast.error("Vui lòng chọn một học viên trước.");
      return;
    }
    const cleanSkills = skillRatings.filter((s) => s.skill.trim().length > 0);
    startTransition(async () => {
      const res = await saveStudentProgressReportAction({
        reportId: editingReportId ?? undefined,
        classroomId,
        enrollmentId: selectedStudent.enrollment_id,
        studentId: selectedStudent.student_id,
        period_label: periodLabel,
        report_date: reportDate,
        overall_rating: overallRating,
        attendance_summary: attendanceSummary,
        skill_ratings: cleanSkills,
        strengths,
        improvements,
        parent_message: parentMessage,
        status: targetStatus,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setEditingReportId(res.data.reportId);
      toast.success(
        targetStatus === "draft"
          ? "Đã lưu bản nháp phiếu nhận xét!"
          : "Đã lưu phiếu nhận xét hoàn tất!"
      );
      router.refresh();
    });
  }

  async function handleCopyZaloMessage(text = zaloMessage) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedZalo(true);
      toast.success("Đã copy mẫu nhận xét! Dán ngay vào Zalo phụ huynh.");
      window.setTimeout(() => setCopiedZalo(false), 2000);
    } catch {
      toast.error("Không thể tự động copy. Hãy bôi đen khung xem trước.");
    }
  }

  function handleMarkSent(reportId: string, via: "zalo" | "print") {
    startTransition(async () => {
      const res = await markStudentReportSentAction({
        reportId,
        classroomId,
        sentVia: via,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        via === "zalo"
          ? "Đã đánh dấu phiếu là Đã gửi Zalo!"
          : "Đã đánh dấu phiếu là Đã in / gửi PDF!"
      );
      router.refresh();
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    startTransition(async () => {
      const res = await deleteStudentProgressReportAction(
        targetId,
        classroomId
      );
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (editingReportId === targetId) {
        handleResetNewReport();
      }
      toast.success("Đã xóa phiếu nhận xét.");
      setDeleteTarget(null);
      router.refresh();
    });
  }

  if (students.length === 0) {
    return (
      <div className="clay-card p-8 text-center space-y-3">
        <ClipboardCheck className="mx-auto h-10 w-10 text-muted-foreground" />
        <h2 className="text-lg font-bold text-foreground">
          Chưa có học viên nào đang học trong lớp
        </h2>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          Hãy duyệt hoặc thêm học viên ở tab Học sinh trước khi soạn Phiếu nhận
          xét gửi phụ huynh.
        </p>
        <Link
          href={`/studio/classrooms/${classroomId}/students`}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          Đi tới danh sách Học sinh
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {migration013Missing && (
        <div className="print:hidden flex items-start gap-3 rounded-2xl border border-amber-400/50 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <p>
            Hãy chạy file{" "}
            <code className="rounded bg-background/60 px-1.5 py-0.5 font-mono">
              docs/migrations/013_rbac_ownership_admin_crud_and_student_crm.sql
            </code>{" "}
            trong Supabase SQL Editor để lưu lịch sử Phiếu nhận xét và liên hệ
            Phụ huynh. Bạn vẫn có thể soạn & copy gửi Zalo ngay bây giờ!
          </p>
        </div>
      )}

      {/* Main 2-Column Zalo Report Studio */}
      <div className="grid gap-6 xl:grid-cols-[1.25fr_0.95fr] items-start">
        {/* LEFT COLUMN: COMPOSER FORM */}
        <div className="print:hidden clay-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3.5">
            <div>
              <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-primary" />
                {editingReportId
                  ? "Chỉnh sửa Phiếu nhận xét"
                  : "Soạn Phiếu nhận xét mới"}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Đánh giá từng kỹ năng, ghi chú riêng và xuất mẫu gửi Zalo phụ
                huynh trong 1 chạm.
              </p>
            </div>
            {editingReportId && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetNewReport}
                className="gap-1.5 text-xs"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                Tạo phiếu mới
              </Button>
            )}
          </div>

          {/* Student Selector + Parent Contact Info */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor="report-student-select"
                className="text-xs font-semibold"
              >
                Chọn Học viên
              </Label>
              <Link
                href={`/studio/classrooms/${classroomId}/students`}
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                Cập nhật tên / SĐT Phụ huynh →
              </Link>
            </div>
            <select
              id="report-student-select"
              value={selectedStudentId}
              onChange={(e) => handleSelectStudent(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-medium text-foreground"
            >
              {students.map((s) => (
                <option key={s.student_id} value={s.student_id}>
                  {s.student_alias
                    ? `${s.student_alias} (${s.full_name || s.email})`
                    : s.full_name || s.email}
                  {s.parent_phone ? ` — PH: ${s.parent_phone}` : ""}
                </option>
              ))}
            </select>

            {selectedStudent && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/35 px-3 py-2 text-xs">
                <Phone className="h-3.5 w-3.5 text-primary shrink-0" />
                {selectedStudent.parent_phone ? (
                  <span className="text-foreground">
                    Phụ huynh:{" "}
                    <strong>{selectedStudent.parent_name || "Chưa ghi tên"}</strong>{" "}
                    ·{" "}
                    <span className="font-mono font-semibold tabular-nums">
                      {selectedStudent.parent_phone}
                    </span>
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    Chưa lưu SĐT Phụ huynh cho học viên này.
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Period & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_160px] gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="report-period" className="text-xs font-semibold">
                Kỳ nhận xét
              </Label>
              <Input
                id="report-period"
                value={periodLabel}
                onChange={(e) => setPeriodLabel(e.target.value)}
                placeholder="VD: Tổng kết tháng 12, Tuần 4..."
              />
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {PERIOD_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPeriodLabel(preset)}
                    className={cn(
                      "rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors",
                      periodLabel === preset
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="report-date" className="text-xs font-semibold">
                Ngày lập phiếu
              </Label>
              <Input
                id="report-date"
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
              />
            </div>
          </div>

          {/* Overall Rating 1-5 High-Contrast Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">
                Đánh giá tổng thể (1 – 5 sao)
              </Label>
              <span className="text-xs font-bold text-primary">
                {overallRating}/5 · {RATING_LABELS[overallRating]}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((star) => {
                const selected = overallRating === star;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setOverallRating(star)}
                    className={cn(
                      "flex items-center justify-center gap-1 rounded-xl border-2 py-2.5 text-sm font-extrabold transition-all",
                      selected
                        ? "border-amber-500 bg-amber-500 text-white shadow-sm scale-[1.02]"
                        : "border-border bg-muted/35 text-muted-foreground hover:border-amber-400/70 hover:text-foreground"
                    )}
                  >
                    <Star
                      className={cn(
                        "h-4 w-4",
                        selected ? "fill-white text-white" : "text-amber-500"
                      )}
                    />
                    <span className="tabular-nums">{star}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Auto-filled Attendance & Progress Summary */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="report-att" className="text-xs font-semibold">
                Tóm tắt Chuyên cần & Tiến độ học
              </Label>
              {selectedStudent?.auto_summary && (
                <button
                  type="button"
                  onClick={() =>
                    setAttendanceSummary(selectedStudent.auto_summary)
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                >
                  <Sparkles className="h-3 w-3" />
                  Điền tự động từ lớp
                </button>
              )}
            </div>
            <Input
              id="report-att"
              value={attendanceSummary}
              onChange={(e) => setAttendanceSummary(e.target.value)}
              placeholder="VD: Đi học 10/12 buổi · Hoàn thành 8/10 bài tập"
            />
          </div>

          {/* Per-Skill Rating Table & Individual Skill Notes */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">
                Bảng Đánh giá & Ghi chú riêng từng kỹ năng
              </Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addSkillRow}
                disabled={skillRatings.length >= 16}
                className="h-7 gap-1 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm kỹ năng
              </Button>
            </div>

            <div className="space-y-2.5">
              {skillRatings.map((row, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-border bg-muted/30 p-3 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      value={row.skill}
                      onChange={(e) =>
                        updateSkillRow(idx, { skill: e.target.value })
                      }
                      placeholder="Tên kỹ năng (VD: Nghe hiểu, Phát âm...)"
                      className="h-8 flex-1 min-w-[150px] bg-card text-xs font-semibold"
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      {[1, 2, 3, 4, 5].map((lvl) => {
                        const active = row.rating === lvl;
                        return (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => updateSkillRow(idx, { rating: lvl })}
                            aria-label={`Đánh giá ${row.skill || "kỹ năng"} mức ${lvl}/5`}
                            className={cn(
                              "h-8 w-8 rounded-lg border-2 text-xs font-extrabold tabular-nums transition-all",
                              active
                                ? "border-primary bg-primary text-primary-foreground shadow-xs"
                                : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground"
                            )}
                          >
                            {lvl}
                          </button>
                        );
                      })}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeSkillRow(idx)}
                      className="h-8 w-8 text-muted-foreground hover:text-rose-500 shrink-0"
                      title="Xóa tiêu chí này"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <Input
                    value={row.note}
                    onChange={(e) =>
                      updateSkillRow(idx, { note: e.target.value })
                    }
                    placeholder={`Ghi chú riêng cho ${row.skill || "kỹ năng này"} (VD: Phát âm rõ, cần nhớ thêm 20 chữ Kanji)...`}
                    className="h-8 bg-card text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Strengths, Improvements, Parent Message */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="report-strengths" className="text-xs font-semibold">
                Điểm nổi bật
              </Label>
              <Textarea
                id="report-strengths"
                rows={3}
                value={strengths}
                onChange={(e) => setStrengths(e.target.value)}
                placeholder="VD: Hăng hái phát biểu, tiếp thu ngữ pháp nhanh..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="report-improve" className="text-xs font-semibold">
                Điểm cần cải thiện
              </Label>
              <Textarea
                id="report-improve"
                rows={3}
                value={improvements}
                onChange={(e) => setImprovements(e.target.value)}
                placeholder="VD: Cần luyện nghe thêm 15 phút mỗi tối..."
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="report-parent-msg" className="text-xs font-semibold">
              Lời nhắn riêng gửi Phụ huynh
            </Label>
            <Textarea
              id="report-parent-msg"
              rows={2}
              value={parentMessage}
              onChange={(e) => setParentMessage(e.target.value)}
              placeholder="VD: Nhờ phụ huynh nhắc con hoàn thành bài tập trước buổi thứ 6 ạ!"
            />
          </div>

          {/* Save Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => handleSaveReport("draft")}
              className="gap-1.5"
            >
              <Save className="h-4 w-4" />
              Lưu nháp
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={() => handleSaveReport("finalized")}
              className="gap-1.5"
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {editingReportId ? "Cập nhật Phiếu" : "Lưu Phiếu hoàn tất"}
            </Button>
          </div>
        </div>

        {/* RIGHT COLUMN: LIVE ZALO PREVIEW + PRINT CARD */}
        <div className="space-y-4 xl:sticky xl:top-20">
          <div className="clay-card p-5 space-y-4 print:border print:shadow-none print:p-6">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 print:hidden">
                  <MessageSquareText className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-foreground">
                    Xem trước mẫu gửi Zalo
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    {courseTitle ? `${courseTitle} · ` : ""}
                    {classroomName}
                  </p>
                </div>
              </div>
              {editingReportId && (
                <Badge variant="secondary" className="text-[10px] print:hidden">
                  Đã lưu
                </Badge>
              )}
            </div>

            {/* Live Formatted Text Box */}
            <div className="rounded-2xl border border-sky-500/25 bg-sky-50/70 dark:bg-sky-950/25 p-4 text-xs sm:text-[13px] leading-relaxed text-foreground whitespace-pre-wrap font-sans select-all print:bg-white print:text-black print:border-slate-300">
              {zaloMessage}
            </div>

            {/* Quick Zalo & Print Action Buttons */}
            <div className="print:hidden space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Button
                  type="button"
                  onClick={() => void handleCopyZaloMessage()}
                  className="gap-1.5 bg-sky-600 hover:bg-sky-700 text-white"
                >
                  {copiedZalo ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  {copiedZalo ? "Đã Copy mẫu Zalo!" : "Copy mẫu gửi Zalo"}
                </Button>

                {zaloDigits.length >= 9 ? (
                  <a
                    href={`https://zalo.me/${zaloDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => void handleCopyZaloMessage()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-sky-500/40 bg-sky-500/10 px-4 py-2 text-sm font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 transition-colors"
                  >
                    Mở Zalo PH
                    <ExternalLink className="h-4 w-4" />
                  </a>
                ) : (
                  <Link
                    href={`/studio/classrooms/${classroomId}/students`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-muted/50 px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Thêm SĐT PH để mở Zalo
                  </Link>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {editingReportId && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => handleMarkSent(editingReportId, "zalo")}
                    className="gap-1.5 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Đánh dấu đã gửi Zalo
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => window.print()}
                  className={cn(
                    "gap-1.5",
                    !editingReportId && "sm:col-span-2"
                  )}
                >
                  <Printer className="h-3.5 w-3.5" />
                  In / Lưu PDF Phiếu này
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM SECTION: SAVED REPORT HISTORY */}
      <div className="print:hidden clay-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-foreground">
              Lịch sử Phiếu nhận xét ({filteredHistory.length})
            </h3>
            <p className="text-xs text-muted-foreground">
              Tra cứu lại các phiếu đã lưu, nhân bản nhanh cho kỳ mới hoặc copy
              gửi lại Zalo.
            </p>
          </div>
          <select
            value={historyFilterStudentId}
            onChange={(e) => setHistoryFilterStudentId(e.target.value)}
            className="h-9 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground"
          >
            <option value="all">Tất cả học viên ({reports.length})</option>
            {students.map((s) => (
              <option key={s.student_id} value={s.student_id}>
                {s.student_alias || s.full_name || s.email}
              </option>
            ))}
          </select>
        </div>

        {filteredHistory.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            Chưa có phiếu nhận xét nào được lưu.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {filteredHistory.map((item) => {
              const stu = studentById.get(item.student_id);
              const stuLabel =
                stu?.student_alias || stu?.full_name || "Học viên";
              const itemZaloText = buildZaloMessage({
                classroomName,
                student: stu,
                periodLabel: item.period_label,
                reportDate: item.report_date,
                overallRating: item.overall_rating,
                attendanceSummary: item.attendance_summary,
                skillRatings: item.skill_ratings,
                strengths: item.strengths,
                improvements: item.improvements,
                parentMessage: item.parent_message,
              });

              return (
                <div
                  key={item.id}
                  className="flex flex-col md:flex-row md:items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-sm text-foreground">
                        {stuLabel}
                      </p>
                      <span className="text-xs font-semibold text-primary">
                        {item.period_label}
                      </span>
                      <span className="font-mono text-xs text-amber-500">
                        {renderStarsText(item.overall_rating)}
                      </span>
                      {item.status === "sent" ? (
                        <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 text-[10px]">
                          Đã gửi {item.sent_via === "print" ? "PDF" : "Zalo"}
                        </Badge>
                      ) : item.status === "finalized" ? (
                        <Badge variant="secondary" className="text-[10px]">
                          Hoàn tất
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px]">
                          Nháp
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Ngày lập: {formatDateVi(item.report_date)} ·{" "}
                      {item.skill_ratings.length} tiêu chí kỹ năng
                      {item.sent_at
                        ? ` · Gửi lúc ${new Date(item.sent_at).toLocaleString("vi-VN")}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleCopyZaloMessage(itemZaloText)}
                      className="h-8 gap-1 text-xs"
                    >
                      <Copy className="h-3.5 w-3.5 text-sky-600" />
                      Copy Zalo
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleLoadReport(item, false)}
                      className="h-8 gap-1 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Sửa
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleLoadReport(item, true)}
                      className="h-8 gap-1 text-xs"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Nhân bản
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={isPending}
                      onClick={() => setDeleteTarget(item)}
                      className="h-8 w-8 text-muted-foreground hover:text-rose-500"
                      title="Xóa phiếu"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirm Delete Report Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent className="sm:max-w-md bg-card text-card-foreground">
          <DialogHeader>
            <DialogTitle className="text-rose-600 dark:text-rose-400">
              Xóa phiếu nhận xét này?
            </DialogTitle>
            <DialogDescription>
              Phiếu <strong>{deleteTarget?.period_label}</strong> sẽ bị xóa khỏi
              lịch sử lớp học.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={handleConfirmDelete}
            >
              {isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Xóa phiếu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
