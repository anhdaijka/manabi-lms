"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import {
  createClassSessionAction,
  deleteClassSessionAction,
  updateClassSessionAction,
} from "@/lib/actions/sessions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type AttendanceStatus = "present" | "late" | "absent_excused" | "absent";

export interface SessionStudentItem {
  id: string;
  fullName: string;
  email: string;
}

export interface SessionLinkOption {
  id: string;
  title: string;
  subtitle?: string;
}

export interface ClassSessionItem {
  id: string;
  sessionNumber: number | null;
  sessionDate: string;
  title: string;
  summary: string | null;
  linkedLessonIds: string[];
  linkedAssignmentIds: string[];
  attendance: Record<string, { status: AttendanceStatus; note: string }>;
}

interface ClassroomSessionsClientProps {
  classroomId: string;
  students: SessionStudentItem[];
  lessons: SessionLinkOption[];
  assignments: SessionLinkOption[];
  sessions: ClassSessionItem[];
}

const STATUS_CYCLE: AttendanceStatus[] = [
  "present",
  "late",
  "absent_excused",
  "absent",
];

const STATUS_META: Record<
  AttendanceStatus,
  { label: string; badgeClass: string; buttonClass: string }
> = {
  present: {
    label: "Có mặt",
    badgeClass: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30",
    buttonClass:
      "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/20",
  },
  late: {
    label: "Đi muộn",
    badgeClass: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
    buttonClass:
      "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20",
  },
  absent_excused: {
    label: "Vắng có phép",
    badgeClass: "bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/30",
    buttonClass: "border-sky-500/40 bg-sky-500/10 text-sky-800 dark:text-sky-300 hover:bg-sky-500/20",
  },
  absent: {
    label: "Vắng",
    badgeClass: "bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/30",
    buttonClass: "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-300 hover:bg-rose-500/20",
  },
};

function formatDateVN(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getNextStatus(current: AttendanceStatus): AttendanceStatus {
  const idx = STATUS_CYCLE.indexOf(current);
  return STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
}

export function ClassroomSessionsClient({
  classroomId,
  students,
  lessons,
  assignments,
  sessions,
}: ClassroomSessionsClientProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Form state
  const [sessionDate, setSessionDate] = useState("");
  const [sessionNumber, setSessionNumber] = useState("");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [linkedLessonIds, setLinkedLessonIds] = useState<string[]>([]);
  const [linkedAssignmentIds, setLinkedAssignmentIds] = useState<string[]>([]);
  const [attendance, setAttendance] = useState<
    Record<string, { status: AttendanceStatus; note: string }>
  >({});

  const lessonMap = useMemo(
    () => new Map(lessons.map((l) => [l.id, l])),
    [lessons]
  );
  const assignmentMap = useMemo(
    () => new Map(assignments.map((a) => [a.id, a])),
    [assignments]
  );

  function openCreateDialog() {
    const initialAttendance: Record<
      string,
      { status: AttendanceStatus; note: string }
    > = {};
    for (const s of students) {
      initialAttendance[s.id] = { status: "present", note: "" };
    }
    const maxNum = sessions.reduce(
      (acc, s) => (s.sessionNumber && s.sessionNumber > acc ? s.sessionNumber : acc),
      0
    );
    setEditingSessionId(null);
    setSessionDate(getTodayIsoDate());
    setSessionNumber(String(maxNum > 0 ? maxNum + 1 : sessions.length + 1));
    setTitle("");
    setSummary("");
    setLinkedLessonIds([]);
    setLinkedAssignmentIds([]);
    setAttendance(initialAttendance);
    setDialogOpen(true);
  }

  function openEditDialog(session: ClassSessionItem) {
    const mergedAttendance: Record<
      string,
      { status: AttendanceStatus; note: string }
    > = {};
    for (const s of students) {
      const existing = session.attendance[s.id];
      mergedAttendance[s.id] = existing
        ? { status: existing.status, note: existing.note ?? "" }
        : { status: "present", note: "" };
    }
    // Preserve any existing student entries even if no longer active
    for (const [sid, val] of Object.entries(session.attendance)) {
      if (!mergedAttendance[sid]) {
        mergedAttendance[sid] = { status: val.status, note: val.note ?? "" };
      }
    }

    setEditingSessionId(session.id);
    setSessionDate(session.sessionDate);
    setSessionNumber(session.sessionNumber ? String(session.sessionNumber) : "");
    setTitle(session.title);
    setSummary(session.summary ?? "");
    setLinkedLessonIds(session.linkedLessonIds);
    setLinkedAssignmentIds(session.linkedAssignmentIds);
    setAttendance(mergedAttendance);
    setDialogOpen(true);
  }

  function toggleLesson(lessonId: string) {
    setLinkedLessonIds((prev) =>
      prev.includes(lessonId)
        ? prev.filter((id) => id !== lessonId)
        : [...prev, lessonId]
    );
  }

  function toggleAssignment(assignmentId: string) {
    setLinkedAssignmentIds((prev) =>
      prev.includes(assignmentId)
        ? prev.filter((id) => id !== assignmentId)
        : [...prev, assignmentId]
    );
  }

  function cycleStudentStatus(studentId: string) {
    setAttendance((prev) => {
      const current = prev[studentId] ?? { status: "present" as const, note: "" };
      return {
        ...prev,
        [studentId]: {
          ...current,
          status: getNextStatus(current.status),
        },
      };
    });
  }

  function updateStudentNote(studentId: string, note: string) {
    setAttendance((prev) => {
      const current = prev[studentId] ?? { status: "present" as const, note: "" };
      return {
        ...prev,
        [studentId]: {
          ...current,
          note,
        },
      };
    });
  }

  function markAllPresent() {
    setAttendance((prev) => {
      // Preserve entries for archived students so saving never drops historical attendance
      const next: Record<string, { status: AttendanceStatus; note: string }> = {
        ...prev,
      };
      for (const s of students) {
        next[s.id] = {
          status: "present",
          note: prev[s.id]?.note ?? "",
        };
      }
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Vui lòng nhập tiêu đề buổi học.");
      return;
    }

    const parsedNum = sessionNumber.trim() ? Number(sessionNumber) : null;
    if (parsedNum !== null && (!Number.isInteger(parsedNum) || parsedNum <= 0)) {
      toast.error("Số buổi phải là số nguyên dương.");
      return;
    }

    setSubmitting(true);
    const payload = {
      classroom_id: classroomId,
      session_number: parsedNum,
      session_date: sessionDate,
      title: title.trim(),
      summary: summary.trim() || undefined,
      linked_lesson_ids: linkedLessonIds,
      linked_assignment_ids: linkedAssignmentIds,
      attendance,
    };

    const res = editingSessionId
      ? await updateClassSessionAction(editingSessionId, payload)
      : await createClassSessionAction(payload);
    setSubmitting(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success(
      editingSessionId
        ? "Đã cập nhật nhật ký buổi học."
        : "Đã tạo nhật ký buổi học mới."
    );
    setDialogOpen(false);
    router.refresh();
  }

  async function handleDelete(session: ClassSessionItem) {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa nhật ký "${session.title}"?`
    );
    if (!confirmed) return;

    setDeletingId(session.id);
    const res = await deleteClassSessionAction(classroomId, session.id);
    setDeletingId(null);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success("Đã xóa nhật ký buổi học.");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            Nhật ký buổi học &amp; Điểm danh 1 chạm
          </h2>
          <p className="text-sm text-muted-foreground">
            Ghi lại nội dung từng buổi Zoom, gắn bài tập cần làm và điểm danh nhanh {students.length} học viên.
          </p>
        </div>

        <Button
          type="button"
          onClick={openCreateDialog}
          className="min-h-11 bg-emerald-600 text-white hover:bg-emerald-700 shrink-0"
        >
          <Plus className="mr-2 h-4 w-4" />
          Tạo nhật ký buổi học
        </Button>
      </div>

      {/* Timeline */}
      {sessions.length === 0 ? (
        <Card className="border-dashed border-border bg-card">
          <CardContent className="py-12 text-center space-y-3">
            <CalendarDays className="mx-auto h-10 w-10 text-slate-300" />
            <div className="space-y-1">
              <p className="font-semibold text-foreground">
                Chưa có nhật ký buổi học nào
              </p>
              <p className="text-sm text-muted-foreground">
                Bấm &quot;Tạo nhật ký buổi học&quot; sau mỗi buổi dạy để học viên xem lại bài giảng và điểm danh.
              </p>
            </div>
            <Button
              type="button"
              onClick={openCreateDialog}
              className="min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <Plus className="mr-2 h-4 w-4" />
              Tạo buổi học đầu tiên
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {sessions.map((session) => {
            const counts = {
              present: 0,
              late: 0,
              absent_excused: 0,
              absent: 0,
            };
            for (const entry of Object.values(session.attendance)) {
              counts[entry.status] += 1;
            }

            return (
              <Card key={session.id} className="bg-card border-border">
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {session.sessionNumber && (
                          <Badge className="bg-slate-900 text-white">
                            Buổi #{session.sessionNumber}
                          </Badge>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {formatDateVN(session.sessionDate)}
                        </span>
                      </div>
                      <h3 className="text-base sm:text-lg font-bold text-foreground">
                        {session.title}
                      </h3>
                      {session.summary && (
                        <p className="text-sm text-muted-foreground whitespace-pre-line leading-relaxed">
                          {session.summary}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => openEditDialog(session)}
                        className="min-h-11 px-3"
                      >
                        <Pencil className="mr-1.5 h-4 w-4" />
                        Sửa
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={deletingId === session.id}
                        onClick={() => void handleDelete(session)}
                        className="min-h-11 px-3 border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Attendance summary */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className={cn("border", STATUS_META.present.badgeClass)}>
                      <UserCheck className="mr-1 h-3.5 w-3.5" />
                      Có mặt: {counts.present}
                    </Badge>
                    {counts.late > 0 && (
                      <Badge className={cn("border", STATUS_META.late.badgeClass)}>
                        <Clock className="mr-1 h-3.5 w-3.5" />
                        Đi muộn: {counts.late}
                      </Badge>
                    )}
                    {counts.absent_excused > 0 && (
                      <Badge
                        className={cn("border", STATUS_META.absent_excused.badgeClass)}
                      >
                        Vắng có phép: {counts.absent_excused}
                      </Badge>
                    )}
                    {counts.absent > 0 && (
                      <Badge className={cn("border", STATUS_META.absent.badgeClass)}>
                        <UserX className="mr-1 h-3.5 w-3.5" />
                        Vắng: {counts.absent}
                      </Badge>
                    )}
                  </div>

                  {/* Linked lessons & assignments */}
                  {(session.linkedLessonIds.length > 0 ||
                    session.linkedAssignmentIds.length > 0) && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-border/70">
                      {session.linkedLessonIds.map((lid) => {
                        const les = lessonMap.get(lid);
                        if (!les) return null;
                        return (
                          <Badge
                            key={lid}
                            variant="outline"
                            className="border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 py-1 px-2.5"
                          >
                            <BookOpen className="mr-1.5 h-3.5 w-3.5" />
                            {les.title}
                          </Badge>
                        );
                      })}
                      {session.linkedAssignmentIds.map((aid) => {
                        const asg = assignmentMap.get(aid);
                        if (!asg) return null;
                        return (
                          <Badge
                            key={aid}
                            variant="outline"
                            className="border-sky-500/30 bg-sky-500/10 text-sky-800 dark:text-sky-300 py-1 px-2.5"
                          >
                            <ClipboardList className="mr-1.5 h-3.5 w-3.5" />
                            {asg.title}
                          </Badge>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto bg-card">
          <DialogHeader>
            <DialogTitle>
              {editingSessionId ? "Chỉnh sửa nhật ký buổi học" : "Tạo nhật ký buổi học"}
            </DialogTitle>
            <DialogDescription>
              Chạm vào trạng thái từng học viên để chuyển nhanh: Có mặt → Đi muộn → Vắng có phép → Vắng.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="session-date">Ngày học</Label>
                <Input
                  id="session-date"
                  type="date"
                  required
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="min-h-11"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="session-number">Số buổi</Label>
                <Input
                  id="session-number"
                  type="number"
                  min={1}
                  value={sessionNumber}
                  onChange={(e) => setSessionNumber(e.target.value)}
                  placeholder="VD: 5"
                  className="min-h-11"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="session-title">Tiêu đề buổi học</Label>
              <Input
                id="session-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Buổi 5: Ngữ pháp thể て & Luyện nghe"
                className="min-h-11"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="session-summary">Tóm tắt nội dung &amp; dặn dò</Label>
              <Textarea
                id="session-summary"
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Ghi chú trọng tâm buổi học, bài tập cần hoàn thành trước buổi tới..."
              />
            </div>

            {/* Linked lessons */}
            {lessons.length > 0 && (
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">
                  Gắn bài học liên quan
                </Label>
                <div className="flex flex-wrap gap-2">
                  {lessons.map((les) => {
                    const active = linkedLessonIds.includes(les.id);
                    return (
                      <button
                        key={les.id}
                        type="button"
                        onClick={() => toggleLesson(les.id)}
                        className={cn(
                          "min-h-10 rounded-lg border px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-1.5",
                          active
                            ? "border-emerald-500 bg-emerald-500/10 text-emerald-900 dark:text-emerald-300"
                            : "border-border bg-card text-foreground/90 hover:bg-muted/70"
                        )}
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        {les.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Linked assignments */}
            {assignments.length > 0 && (
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">
                  Gắn bài tập về nhà
                </Label>
                <div className="flex flex-wrap gap-2">
                  {assignments.map((asg) => {
                    const active = linkedAssignmentIds.includes(asg.id);
                    return (
                      <button
                        key={asg.id}
                        type="button"
                        onClick={() => toggleAssignment(asg.id)}
                        className={cn(
                          "min-h-10 rounded-lg border px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-1.5",
                          active
                            ? "border-sky-500 bg-sky-500/10 text-sky-900 dark:text-sky-300"
                            : "border-border bg-card text-foreground/90 hover:bg-muted/70"
                        )}
                      >
                        <ClipboardList className="h-3.5 w-3.5" />
                        {asg.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 1-Tap Attendance List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">
                  Điểm danh học viên ({students.length})
                </Label>
                {students.length > 0 && (
                  <button
                    type="button"
                    onClick={markAllPresent}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:underline"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Tất cả có mặt
                  </button>
                )}
              </div>

              {students.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                  Lớp chưa có học viên nào được duyệt.
                </p>
              ) : (
                <div className="divide-y divide-border/70 rounded-xl border border-border bg-muted/60">
                  {students.map((student) => {
                    const entry = attendance[student.id] ?? {
                      status: "present" as const,
                      note: "",
                    };
                    const meta = STATUS_META[entry.status];
                    return (
                      <div
                        key={student.id}
                        className="p-3 flex flex-col sm:flex-row sm:items-center gap-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">
                            {student.fullName}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {student.email}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 sm:w-auto">
                          <button
                            type="button"
                            onClick={() => cycleStudentStatus(student.id)}
                            className={cn(
                              "min-h-11 min-w-32 shrink-0 rounded-lg border px-3 text-xs sm:text-sm font-semibold transition-colors",
                              meta.buttonClass
                            )}
                          >
                            {meta.label}
                          </button>
                          <Input
                            value={entry.note}
                            onChange={(e) =>
                              updateStudentNote(student.id, e.target.value)
                            }
                            placeholder="Ghi chú..."
                            className="min-h-11 bg-card sm:w-44"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                className="min-h-11"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
              >
                {submitting
                  ? "Đang lưu..."
                  : editingSessionId
                    ? "Lưu thay đổi"
                    : "Lưu nhật ký buổi học"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
