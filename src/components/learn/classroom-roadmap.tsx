"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Layers,
  Lock,
  PlayCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface RoadmapAssignmentBadge {
  id: string;
  label: string;
  tone: "emerald" | "sky" | "amber" | "slate";
}

export interface RoadmapLessonItem {
  id: string;
  title: string;
  skill_tag: string | null;
  estimated_minutes: number;
  flashcard_count: number;
  is_completed: boolean;
  is_started: boolean;
  assignment_badges: RoadmapAssignmentBadge[];
}

export interface RoadmapModuleItem {
  id: string;
  title: string;
  description: string | null;
  is_unlocked: boolean;
  unlock_at: string | null;
  lessons: RoadmapLessonItem[];
}

interface ClassroomRoadmapProps {
  classroomId: string;
  classroomName: string;
  courseTitle: string;
  totalUnlockedLessons: number;
  completedLessons: number;
  resumeLesson: { id: string; title: string; moduleTitle: string } | null;
  modules: RoadmapModuleItem[];
}

export function ClassroomRoadmap({
  classroomId,
  classroomName,
  courseTitle,
  totalUnlockedLessons,
  completedLessons,
  resumeLesson,
  modules,
}: ClassroomRoadmapProps) {
  const [openModuleIds, setOpenModuleIds] = useState<string[]>(() => {
    const firstActive = modules.find(
      (m) => m.is_unlocked && m.lessons.some((l) => !l.is_completed)
    );
    if (firstActive) return [firstActive.id];
    const firstUnlocked = modules.find((m) => m.is_unlocked);
    return firstUnlocked ? [firstUnlocked.id] : [];
  });

  const percent =
    totalUnlockedLessons > 0
      ? Math.round((completedLessons / totalUnlockedLessons) * 100)
      : 0;

  function toggleModule(id: string) {
    setOpenModuleIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Header & Sub-tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/learn"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold text-foreground">
              {classroomName}
            </h1>
            <p className="truncate text-xs text-muted-foreground">{courseTitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <Link
            href={`/learn/classrooms/${classroomId}`}
            className="rounded-lg bg-emerald-600 px-3 py-2 text-xs sm:text-sm font-medium text-white min-h-10 inline-flex items-center"
          >
            Lộ trình học
          </Link>
          <Link
            href={`/learn/classrooms/${classroomId}/sessions`}
            className="rounded-lg border border-border bg-card px-3 py-2 text-xs sm:text-sm font-medium text-foreground/90 hover:bg-muted/70 min-h-10 inline-flex items-center"
          >
            Buổi học
          </Link>
          <Link
            href={`/learn/mistakes?classroomId=${classroomId}`}
            className="rounded-lg border border-border bg-card px-3 py-2 text-xs sm:text-sm font-medium text-foreground/90 hover:bg-muted/70 min-h-10 inline-flex items-center"
          >
            Sổ lỗi sai lớp này
          </Link>
        </div>
      </div>

      {/* Progress & Resume Card */}
      <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-600 to-teal-700 p-5 text-white shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-emerald-100 font-semibold">
              Tiến độ của bạn
            </p>
            <p className="text-2xl sm:text-3xl font-bold mt-0.5">
              {percent}%{" "}
              <span className="text-sm font-normal text-emerald-100">
                ({completedLessons}/{totalUnlockedLessons} bài đã mở)
              </span>
            </p>
          </div>
        </div>

        <div className="h-2.5 w-full rounded-full bg-white/25 overflow-hidden">
          <div
            className="h-full rounded-full bg-card transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>

        {resumeLesson && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-white/15 backdrop-blur-xs p-3.5">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-emerald-100">
                Tiếp tục bài đang học • {resumeLesson.moduleTitle}
              </p>
              <p className="truncate font-semibold text-sm sm:text-base">
                {resumeLesson.title}
              </p>
            </div>
            <Link
              href={`/learn/classrooms/${classroomId}/lessons/${resumeLesson.id}`}
              className={cn(
                buttonVariants(),
                "min-h-10 bg-card text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/15 shrink-0 font-semibold"
              )}
            >
              Học tiếp
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Link>
          </div>
        )}
      </div>

      {/* Dungmori-style Module Accordion */}
      <div className="space-y-3">
        {modules.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card py-12 text-center text-sm text-muted-foreground">
            Khóa học chưa có nội dung bài giảng.
          </div>
        ) : (
          modules.map((mod) => {
            const doneCount = mod.lessons.filter((l) => l.is_completed).length;
            const totalCount = mod.lessons.length;
            const allDone =
              mod.is_unlocked && totalCount > 0 && doneCount === totalCount;
            const isOpen = mod.is_unlocked && openModuleIds.includes(mod.id);

            return (
              <div
                key={mod.id}
                className={cn(
                  "rounded-xl border overflow-hidden transition-colors",
                  mod.is_unlocked
                    ? "border-border bg-card shadow-xs"
                    : "border-border bg-muted/80"
                )}
              >
                <button
                  type="button"
                  disabled={!mod.is_unlocked}
                  onClick={() => toggleModule(mod.id)}
                  className={cn(
                    "w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left min-h-[58px]",
                    mod.is_unlocked
                      ? isOpen
                        ? "bg-emerald-500/10 border-b border-emerald-100"
                        : "hover:bg-muted/70"
                      : "cursor-not-allowed text-muted-foreground"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {!mod.is_unlocked ? (
                      <Lock className="h-4.5 w-4.5 text-muted-foreground/80 shrink-0" />
                    ) : isOpen ? (
                      <ChevronDown className="h-4.5 w-4.5 text-emerald-700 dark:text-emerald-300 shrink-0" />
                    ) : (
                      <ChevronRight className="h-4.5 w-4.5 text-muted-foreground shrink-0" />
                    )}
                    <span
                      className={cn(
                        "font-semibold text-sm sm:text-base truncate",
                        mod.is_unlocked ? "text-foreground" : "text-muted-foreground"
                      )}
                    >
                      {mod.title}
                    </span>
                  </div>

                  {!mod.is_unlocked ? (
                    <Badge variant="outline" className="bg-card text-muted-foreground shrink-0">
                      {mod.unlock_at
                        ? `Mở ${new Date(mod.unlock_at).toLocaleDateString("vi-VN")}`
                        : "Chưa mở khóa"}
                    </Badge>
                  ) : allDone ? (
                    <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 shrink-0">
                      Hoàn thành {doneCount}/{totalCount}
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-emerald-500/30 bg-card text-emerald-700 dark:text-emerald-300 shrink-0"
                    >
                      {doneCount}/{totalCount} bài
                    </Badge>
                  )}
                </button>

                {isOpen && (
                  <div className="divide-y divide-border/70">
                    {mod.lessons.length === 0 ? (
                      <p className="px-4 py-4 text-xs text-muted-foreground">
                        Module chưa có bài học.
                      </p>
                    ) : (
                      mod.lessons.map((lesson) => (
                        <Link
                          key={lesson.id}
                          href={`/learn/classrooms/${classroomId}/lessons/${lesson.id}`}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3.5 hover:bg-emerald-500/15/40 transition-colors min-h-[56px]"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {lesson.is_completed ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                            ) : lesson.is_started ? (
                              <PlayCircle className="h-5 w-5 text-sky-600 shrink-0" />
                            ) : (
                              <Circle className="h-5 w-5 text-slate-300 shrink-0" />
                            )}
                            <span className="text-sm font-medium text-foreground truncate">
                              {lesson.title}
                            </span>
                            {lesson.skill_tag && (
                              <Badge
                                variant="secondary"
                                className="hidden sm:inline-flex text-[11px] bg-muted text-muted-foreground"
                              >
                                {lesson.skill_tag}
                              </Badge>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pl-8 sm:pl-0 shrink-0">
                            {lesson.flashcard_count > 0 && (
                              <span className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                                <Layers className="h-3 w-3" />
                                {lesson.flashcard_count} thẻ
                              </span>
                            )}
                            {lesson.assignment_badges.map((b) => (
                              <Badge
                                key={b.id}
                                variant="outline"
                                className={cn(
                                  "text-[11px]",
                                  b.tone === "emerald" &&
                                    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
                                  b.tone === "sky" &&
                                    "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
                                  b.tone === "amber" &&
                                    "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
                                  b.tone === "slate" && "text-muted-foreground"
                                )}
                              >
                                {b.label}
                              </Badge>
                            ))}
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
