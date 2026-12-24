"use client";

import { useState } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import { CalendarPlus, Copy, Download } from "lucide-react";
import {
  ZaloReportModal,
  type ClassReminderOption,
} from "@/components/studio/zalo-report-modal";
import type { PersonalZaloReportInput } from "@/lib/utils/zalo-report";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export interface MatrixAssignmentCol {
  id: string;
  module_id: string;
  module_title: string;
  lesson_id: string | null;
  title: string;
  type: "quiz" | "manual_task" | "mock_exam";
  max_score: number;
  due_at: string | null;
  is_overdue: boolean;
}

export type MatrixCellStatus =
  | "graded"
  | "submitted"
  | "redo_requested"
  | "in_progress"
  | "overdue"
  | "not_started";

export interface MatrixStudentCell {
  assignment_id: string;
  status: MatrixCellStatus;
  score: number | null;
  max_score: number;
}

export interface MatrixStudentRow {
  student_id: string;
  full_name: string;
  email: string;
  completed_lessons: number;
  unlocked_lessons: number;
  avg_score: number | null;
  submitted_count: number;
  missing_or_redo_titles: string[];
  weak_tags: Array<{ tag: string; count: number }>;
  attendance_summary: {
    present: number;
    late: number;
    absent_excused: number;
    absent: number;
  };
  cells: Record<string, MatrixStudentCell>;
}

interface ProgressMatrixClientProps {
  classroomId: string;
  classroomName: string;
  assignments: MatrixAssignmentCol[];
  students: MatrixStudentRow[];
  reminderOptions: ClassReminderOption[];
}

export function ProgressMatrixClient({
  classroomId,
  classroomName,
  assignments,
  students,
  reminderOptions,
}: ProgressMatrixClientProps) {
  const [selectedStudent, setSelectedStudent] =
    useState<MatrixStudentRow | null>(null);
  const [zaloOpen, setZaloOpen] = useState(false);
  const [zaloMode, setZaloMode] = useState<"personal" | "class_reminder">(
    "class_reminder"
  );
  const [zaloPersonalInput, setZaloPersonalInput] =
    useState<PersonalZaloReportInput | null>(null);

  function handleExportGradebook() {
    const statusLabel: Record<MatrixCellStatus, string> = {
      graded: "Đã chấm",
      submitted: "Chờ chấm",
      redo_requested: "Làm lại",
      in_progress: "Đang làm",
      overdue: "Quá hạn",
      not_started: "Chưa nộp",
    };

    const rows = students.map((s) => {
      const attTotal =
        s.attendance_summary.present +
        s.attendance_summary.late +
        s.attendance_summary.absent_excused +
        s.attendance_summary.absent;
      const pct =
        s.unlocked_lessons > 0
          ? Math.round((s.completed_lessons / s.unlocked_lessons) * 100)
          : 0;
      const record: Record<string, string | number> = {
        "Họ và tên": s.full_name || s.email,
        Email: s.email,
        "Tiến độ bài học (%)": pct,
        "Điểm TB": s.avg_score !== null ? s.avg_score : "",
        "Chuyên cần (Có mặt/Tổng)": attTotal > 0 ? `${s.attendance_summary.present}/${attTotal}` : "",
        "Đi muộn": s.attendance_summary.late,
        "Vắng có phép": s.attendance_summary.absent_excused,
        Vắng: s.attendance_summary.absent,
      };
      for (const asg of assignments) {
        const cell = s.cells[asg.id];
        if (!cell) {
          record[asg.title] = "Chưa nộp";
        } else if (cell.status === "graded" && cell.score !== null) {
          record[asg.title] = cell.score;
        } else {
          record[asg.title] = statusLabel[cell.status];
        }
      }
      return record;
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "BangDiem");
    const safeName = classroomName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "_");
    XLSX.writeFile(workbook, `ManabiLMS_${safeName || "Lop"}_BangDiem.xlsx`);
  }

  function openClassReminder() {
    setZaloMode("class_reminder");
    setZaloPersonalInput(null);
    setZaloOpen(true);
  }

  function openPersonalReport(student: MatrixStudentRow) {
    setZaloMode("personal");
    setZaloPersonalInput({
      classroomName,
      studentName: student.full_name || student.email,
      completedLessons: student.completed_lessons,
      unlockedLessons: student.unlocked_lessons,
      submittedCount: student.submitted_count,
      totalAssigned: assignments.length,
      avgScore: student.avg_score,
      missingOrRedoTitles: student.missing_or_redo_titles,
      topWeakTags: student.weak_tags.slice(0, 3),
    });
    setZaloOpen(true);
  }

  return (
    <div className="space-y-4">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Đã hoàn thành
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
            Chờ chấm
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            Làm lại / Đang làm
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            Quá hạn
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            Chưa nộp
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {students.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportGradebook}
              className="min-h-10 bg-card border-border text-foreground/90 hover:bg-muted/70"
            >
              <Download className="mr-1.5 h-4 w-4" />
              Xuất Excel
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openClassReminder}
            className="min-h-10 bg-card border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
          >
            <Copy className="mr-1.5 h-4 w-4" />
            Copy báo cáo Zalo lớp
          </Button>
          <Link
            href={`/studio/classrooms/${classroomId}/sessions`}
            className={cn(
              buttonVariants({ size: "sm" }),
              "min-h-10 bg-indigo-600 text-white hover:bg-indigo-700"
            )}
          >
            <CalendarPlus className="mr-1.5 h-4 w-4" />
            Ghi buổi học
          </Link>
        </div>
      </div>

      {/* Matrix Table */}
      {students.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card py-12 text-center text-sm text-muted-foreground">
          Chưa có học viên nào ở trạng thái đang học (active) trong lớp.
        </div>
      ) : assignments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card py-12 text-center text-sm text-muted-foreground">
          Chưa có bài tập nào thuộc Module đã mở khóa.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-xs">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="sticky left-0 z-10 min-w-[180px] border-r border-border bg-muted/50 px-4 py-3 text-left text-xs font-semibold text-muted-foreground">
                  Học viên ({students.length})
                </th>
                {assignments.map((asg) => (
                  <th
                    key={asg.id}
                    className="min-w-[140px] border-r border-border/70 px-3 py-2.5 text-center last:border-r-0"
                  >
                    <p className="truncate text-[10px] font-normal text-muted-foreground/80">
                      {asg.module_title}
                    </p>
                    <p className="truncate text-xs font-semibold text-foreground max-w-[150px] mx-auto">
                      {asg.title}
                    </p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {students.map((student) => (
                <tr key={student.student_id} className="hover:bg-muted/70/70">
                  <td className="sticky left-0 z-10 border-r border-border bg-card px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setSelectedStudent(student)}
                      className="text-left hover:text-indigo-700 transition-colors"
                    >
                      <p className="font-semibold text-foreground text-sm">
                        {student.full_name || "Học viên"}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {student.unlocked_lessons > 0
                          ? `${Math.round(
                              (student.completed_lessons /
                                student.unlocked_lessons) *
                                100
                            )}% bài`
                          : "0%"}
                        {student.avg_score !== null
                          ? ` • TB ${student.avg_score}`
                          : ""}
                      </p>
                    </button>
                  </td>
                  {assignments.map((asg) => {
                    const cell = student.cells[asg.id];
                    if (!cell || cell.status === "not_started") {
                      return (
                        <td
                          key={asg.id}
                          className="border-r border-border/70 px-2 py-2.5 text-center last:border-r-0"
                        >
                          <span className="inline-block rounded-md bg-muted px-2.5 py-1 text-[11px] text-muted-foreground">
                            Chưa nộp
                          </span>
                        </td>
                      );
                    }
                    if (cell.status === "graded") {
                      return (
                        <td
                          key={asg.id}
                          className="border-r border-border/70 px-2 py-2.5 text-center last:border-r-0"
                        >
                          <span className="inline-block rounded-md bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            {cell.score ?? 0}/{cell.max_score}
                          </span>
                        </td>
                      );
                    }
                    if (cell.status === "submitted") {
                      return (
                        <td
                          key={asg.id}
                          className="border-r border-border/70 px-2 py-2.5 text-center last:border-r-0"
                        >
                          <Link
                            href={`/studio/grading?classroomId=${classroomId}&assignmentId=${asg.id}`}
                            className="inline-block rounded-md bg-sky-500/10 border border-sky-500/30 px-2.5 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/20"
                          >
                            Chờ chấm →
                          </Link>
                        </td>
                      );
                    }
                    if (cell.status === "redo_requested") {
                      return (
                        <td
                          key={asg.id}
                          className="border-r border-border/70 px-2 py-2.5 text-center last:border-r-0"
                        >
                          <span className="inline-block rounded-md bg-amber-500/10 border border-amber-500/40 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                            Làm lại
                          </span>
                        </td>
                      );
                    }
                    if (cell.status === "in_progress") {
                      return (
                        <td
                          key={asg.id}
                          className="border-r border-border/70 px-2 py-2.5 text-center last:border-r-0"
                        >
                          <span className="inline-block rounded-md bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 text-[11px] text-amber-700 dark:text-amber-300">
                            Đang làm
                          </span>
                        </td>
                      );
                    }
                    return (
                      <td
                        key={asg.id}
                        className="border-r border-border/70 px-2 py-2.5 text-center last:border-r-0"
                      >
                        <span className="inline-block rounded-md bg-rose-500/10 border border-rose-500/30 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                          Quá hạn
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Student Detail Side Drawer */}
      <Sheet
        open={Boolean(selectedStudent)}
        onOpenChange={(open) => {
          if (!open) setSelectedStudent(null);
        }}
      >
        <SheetContent side="right" className="w-full sm:max-w-md bg-card overflow-y-auto px-5">
          {selectedStudent && (
            <>
              <SheetHeader className="text-left pb-3 border-b border-border/70">
                <SheetTitle>{selectedStudent.full_name || "Học viên"}</SheetTitle>
                <p className="text-xs text-muted-foreground">{selectedStudent.email}</p>
              </SheetHeader>

              <div className="py-5 space-y-5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-border bg-muted/50 p-3">
                    <p className="text-[11px] text-muted-foreground">Tiến độ bài học</p>
                    <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">
                      {selectedStudent.completed_lessons}/
                      {selectedStudent.unlocked_lessons}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/50 p-3">
                    <p className="text-[11px] text-muted-foreground">Điểm trung bình</p>
                    <p className="text-lg font-bold text-indigo-700 dark:text-indigo-300">
                      {selectedStudent.avg_score !== null
                        ? `${selectedStudent.avg_score}/10`
                        : "—"}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Chuyên cần
                  </p>
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                      Có mặt: {selectedStudent.attendance_summary.present}
                    </Badge>
                    <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-300">
                      Đi muộn: {selectedStudent.attendance_summary.late}
                    </Badge>
                    <Badge variant="outline" className="bg-sky-500/10 text-sky-700 dark:text-sky-300">
                      Nghỉ phép: {selectedStudent.attendance_summary.absent_excused}
                    </Badge>
                    <Badge variant="outline" className="bg-rose-500/10 text-rose-700 dark:text-rose-300">
                      Vắng: {selectedStudent.attendance_summary.absent}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Kiến thức còn yếu
                  </p>
                  {selectedStudent.weak_tags.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Chưa ghi nhận lỗi sai nào.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedStudent.weak_tags.map((wt) => (
                        <Badge
                          key={wt.tag}
                          variant="secondary"
                          className="bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30"
                        >
                          {wt.tag}: {wt.count} câu
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Bài tập chưa nộp / Cần làm lại
                  </p>
                  {selectedStudent.missing_or_redo_titles.length === 0 ? (
                    <p className="text-xs text-emerald-700 dark:text-emerald-300">
                      Đã hoàn thành đầy đủ mọi bài tập đã mở!
                    </p>
                  ) : (
                    <ul className="space-y-1 text-xs text-foreground/90 list-disc pl-4">
                      {selectedStudent.missing_or_redo_titles.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <Button
                  type="button"
                  onClick={() => openPersonalReport(selectedStudent)}
                  className="w-full min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <Copy className="mr-2 h-4 w-4" />
                  Copy báo cáo Zalo cho học viên này
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <ZaloReportModal
        open={zaloOpen}
        onOpenChange={setZaloOpen}
        mode={zaloMode}
        classroomName={classroomName}
        personalInput={zaloPersonalInput}
        reminderOptions={reminderOptions}
      />
    </div>
  );
}
