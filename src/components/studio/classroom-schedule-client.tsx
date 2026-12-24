"use client";

import { useState } from "react";
import { Lock, Unlock, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import {
  upsertAssignmentDeadlineAction,
  upsertModuleRuleAction,
} from "@/lib/actions/classrooms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface ScheduleAssignmentItem {
  id: string;
  title: string;
  type: "quiz" | "manual_task" | "mock_exam";
  due_at: string | null;
  show_answers_after_due: boolean;
}

export interface ScheduleModuleItem {
  id: string;
  title: string;
  is_unlocked: boolean;
  unlock_at: string | null;
  assignments: ScheduleAssignmentItem[];
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ClassroomScheduleClient({
  classroomId,
  initialModules,
}: {
  classroomId: string;
  initialModules: ScheduleModuleItem[];
}) {
  const [modules, setModules] = useState<ScheduleModuleItem[]>(initialModules);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [renderedAtMs] = useState(() => Date.now());

  async function saveModuleRule(mod: ScheduleModuleItem) {
    setBusyKey(`mod-${mod.id}`);
    try {
      const isoUnlock = mod.unlock_at
        ? new Date(mod.unlock_at).toISOString()
        : null;
      const res = await upsertModuleRuleAction({
        classroomId,
        moduleId: mod.id,
        isUnlocked: mod.is_unlocked,
        unlockAt: isoUnlock,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        mod.is_unlocked
          ? `Đã mở khóa "${mod.title}"!`
          : `Đã cập nhật lịch mở cho "${mod.title}".`
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function saveAssignmentDeadline(asg: ScheduleAssignmentItem) {
    setBusyKey(`asg-${asg.id}`);
    try {
      const isoDue = asg.due_at ? new Date(asg.due_at).toISOString() : null;
      const res = await upsertAssignmentDeadlineAction({
        classroomId,
        assignmentId: asg.id,
        dueAt: isoDue,
        showAnswersAfterDue: asg.show_answers_after_due,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã lưu hạn nộp cho "${asg.title}".`);
    } finally {
      setBusyKey(null);
    }
  }

  if (modules.length === 0) {
    return (
      <Card className="border-dashed border-border bg-card">
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Giáo trình gốc chưa có Module nào để điều tiết mở khóa.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {modules.map((mod) => {
        const unlockedBySchedule =
          !mod.is_unlocked &&
          Boolean(mod.unlock_at) &&
          new Date(mod.unlock_at as string).getTime() <= renderedAtMs;
        const effectivelyUnlocked = mod.is_unlocked || unlockedBySchedule;
        return (
        <Card key={mod.id} className="bg-card border-border shadow-xs overflow-hidden">
          <CardHeader className="bg-muted/50 border-b border-border py-3.5 px-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {effectivelyUnlocked ? (
                  <Unlock className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
                ) : (
                  <Lock className="h-4.5 w-4.5 text-muted-foreground/80 shrink-0" />
                )}
                <CardTitle className="text-base font-semibold text-foreground">
                  {mod.title}
                </CardTitle>
                <Badge
                  variant="outline"
                  className={
                    effectivelyUnlocked
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                      : "bg-card text-muted-foreground"
                  }
                >
                  {mod.is_unlocked
                    ? "Đang mở"
                    : unlockedBySchedule
                      ? "Đã mở (theo lịch)"
                      : "Đang khóa"}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={mod.is_unlocked}
                    onCheckedChange={(checked) => {
                      const updated = { ...mod, is_unlocked: checked };
                      setModules((prev) =>
                        prev.map((m) => (m.id === mod.id ? updated : m))
                      );
                      void saveModuleRule(updated);
                    }}
                  />
                  <span className="text-xs text-muted-foreground">Mở ngay</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Label className="text-xs text-muted-foreground whitespace-nowrap">
                    Tự mở lúc:
                  </Label>
                  <Input
                    type="datetime-local"
                    value={toDatetimeLocalValue(mod.unlock_at)}
                    onChange={(e) => {
                      const nextVal = e.target.value
                        ? new Date(e.target.value).toISOString()
                        : null;
                      setModules((prev) =>
                        prev.map((m) =>
                          m.id === mod.id ? { ...m, unlock_at: nextVal } : m
                        )
                      );
                    }}
                    className="h-9 bg-card text-xs w-44"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyKey === `mod-${mod.id}`}
                    onClick={() => void saveModuleRule(mod)}
                    className="h-9 bg-card"
                  >
                    {busyKey === `mod-${mod.id}` ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-4 space-y-2.5">
            {mod.assignments.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Module này chưa có bài tập nào.
              </p>
            ) : (
              mod.assignments.map((asg) => (
                <div
                  key={asg.id}
                  className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {asg.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {asg.type === "quiz"
                        ? "Quiz tự động"
                        : asg.type === "manual_task"
                          ? "Nói / Viết"
                          : "Thi thử"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {asg.type === "quiz" && (
                      <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                        <Switch
                          size="sm"
                          checked={asg.show_answers_after_due}
                          onCheckedChange={(checked) =>
                            setModules((prev) =>
                              prev.map((m) =>
                                m.id === mod.id
                                  ? {
                                      ...m,
                                      assignments: m.assignments.map((a) =>
                                        a.id === asg.id
                                          ? {
                                              ...a,
                                              show_answers_after_due: checked,
                                            }
                                          : a
                                      ),
                                    }
                                  : m
                              )
                            )
                          }
                        />
                        Ẩn đáp án tới sau hạn
                      </label>
                    )}

                    <div className="flex items-center gap-1.5">
                      <Label className="text-xs text-muted-foreground whitespace-nowrap">
                        Hạn nộp:
                      </Label>
                      <Input
                        type="datetime-local"
                        value={toDatetimeLocalValue(asg.due_at)}
                        onChange={(e) => {
                          const nextVal = e.target.value
                            ? new Date(e.target.value).toISOString()
                            : null;
                          setModules((prev) =>
                            prev.map((m) =>
                              m.id === mod.id
                                ? {
                                    ...m,
                                    assignments: m.assignments.map((a) =>
                                      a.id === asg.id
                                        ? { ...a, due_at: nextVal }
                                        : a
                                    ),
                                  }
                                : m
                            )
                          );
                        }}
                        className="h-9 bg-card text-xs w-44"
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={busyKey === `asg-${asg.id}`}
                        onClick={() => void saveAssignmentDeadline(asg)}
                        className="h-9 bg-indigo-600 text-white hover:bg-indigo-700"
                      >
                        {busyKey === `asg-${asg.id}` ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          "Lưu"
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
        );
      })}
    </div>
  );
}
