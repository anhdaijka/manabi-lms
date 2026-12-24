"use client";

import { useState } from "react";
import { BookOpen, MessageSquare } from "lucide-react";
import { LessonDiscussionPanel } from "@/components/shared/lesson-discussion-panel";
import { cn } from "@/lib/utils";

export interface TeacherDiscussionLessonOption {
  lessonId: string;
  lessonTitle: string;
  moduleTitle: string;
}

interface ClassroomDiscussionsClientProps {
  classroomId: string;
  lessons: TeacherDiscussionLessonOption[];
}

export function ClassroomDiscussionsClient({
  classroomId,
  lessons,
}: ClassroomDiscussionsClientProps) {
  const [selectedLessonId, setSelectedLessonId] = useState<string>(
    lessons[0]?.lessonId ?? ""
  );

  const activeLesson = lessons.find((l) => l.lessonId === selectedLessonId);

  if (lessons.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card py-14 text-center space-y-2">
        <MessageSquare className="h-8 w-8 mx-auto text-muted-foreground" />
        <p className="text-sm font-semibold text-foreground">
          Giáo trình của lớp chưa có bài học nào
        </p>
        <p className="text-xs text-muted-foreground">
          Hãy thêm bài học vào giáo trình để mở phòng thảo luận cùng học viên.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[290px_minmax(0,1fr)] items-start">
      {/* Lesson Picker Sidebar */}
      <aside className="clay-card p-3 space-y-2 max-h-[680px] overflow-y-auto">
        <p className="px-2 py-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Chọn bài học ({lessons.length})
        </p>
        <div className="space-y-1">
          {lessons.map((les) => {
            const active = les.lessonId === selectedLessonId;
            return (
              <button
                key={les.lessonId}
                type="button"
                onClick={() => setSelectedLessonId(les.lessonId)}
                className={cn(
                  "flex w-full flex-col rounded-xl px-3 py-2.5 text-left transition-colors",
                  active
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "hover:bg-muted text-foreground"
                )}
              >
                <span
                  className={cn(
                    "text-[10px] font-medium truncate",
                    active
                      ? "text-primary-foreground/80"
                      : "text-muted-foreground"
                  )}
                >
                  {les.moduleTitle}
                </span>
                <span className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold line-clamp-2">
                  <BookOpen className="h-3.5 w-3.5 shrink-0 opacity-80" />
                  {les.lessonTitle}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Live Lesson Chat Panel */}
      {activeLesson && (
        <LessonDiscussionPanel
          key={activeLesson.lessonId}
          classroomId={classroomId}
          lessonId={activeLesson.lessonId}
          lessonTitle={activeLesson.lessonTitle}
        />
      )}
    </div>
  );
}
