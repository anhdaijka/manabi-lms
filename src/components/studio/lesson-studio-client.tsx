"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  ClipboardList,
  Eye,
  Layers,
  Loader2,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import { updateLessonAction } from "@/lib/actions/course-tree";
import type { SubjectType, TtsLang } from "@/lib/schemas/contracts";
import { FuriganaProvider } from "@/components/shared/furigana-provider";
import { PixelFlag } from "@/components/shared/pixel-flag";
import { LessonBlocksEditor } from "@/components/studio/lesson-blocks-editor";
import {
  FlashcardDeckEditor,
  type StudioFlashcardItem,
} from "@/components/studio/flashcard-deck-editor";
import {
  AssignmentsEditor,
  type StudioAssignmentItem,
} from "@/components/studio/assignments-editor";
import {
  LessonViewerContent,
  type ResolvedLessonBlock,
} from "@/components/learn/lesson-viewer-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface LessonStudioClientProps {
  workspaceId: string;
  courseId: string;
  courseTitle: string;
  subjectType: SubjectType;
  enableFurigana: boolean;
  enableTts: boolean;
  ttsLang: TtsLang;
  enableToneColors: boolean;
  moduleTitle: string;
  skillTags: string[];
  canEdit: boolean;
  lesson: {
    id: string;
    title: string;
    skill_tag: string | null;
    summary: string | null;
    estimated_minutes: number;
  };
  initialBlocks: ResolvedLessonBlock[];
  initialDeckId: string | null;
  initialFlashcards: StudioFlashcardItem[];
  assignments: StudioAssignmentItem[];
}

export function LessonStudioClient({
  workspaceId,
  courseId,
  courseTitle,
  subjectType,
  enableFurigana,
  enableTts,
  ttsLang,
  enableToneColors,
  moduleTitle,
  skillTags,
  canEdit,
  lesson,
  initialBlocks,
  initialDeckId,
  initialFlashcards,
  assignments,
}: LessonStudioClientProps) {
  const [previewMode, setPreviewMode] = useState(false);
  const [blocks, setBlocks] = useState<ResolvedLessonBlock[]>(initialBlocks);
  const [prevInitialBlocks, setPrevInitialBlocks] =
    useState<ResolvedLessonBlock[]>(initialBlocks);
  if (initialBlocks !== prevInitialBlocks) {
    setPrevInitialBlocks(initialBlocks);
    setBlocks(initialBlocks);
  }

  const [flashcards, setFlashcards] =
    useState<StudioFlashcardItem[]>(initialFlashcards);
  const [prevInitialFlashcards, setPrevInitialFlashcards] =
    useState<StudioFlashcardItem[]>(initialFlashcards);
  if (initialFlashcards !== prevInitialFlashcards) {
    setPrevInitialFlashcards(initialFlashcards);
    setFlashcards(initialFlashcards);
  }

  const [title, setTitle] = useState(lesson.title);
  const [skillTag, setSkillTag] = useState(lesson.skill_tag ?? "");
  const [summary, setSummary] = useState(lesson.summary ?? "");
  const [estimatedMinutes, setEstimatedMinutes] = useState(
    String(lesson.estimated_minutes)
  );
  const [isSavingMeta, setIsSavingMeta] = useState(false);

  async function handleSaveMeta(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Vui lòng nhập tên bài học.");
      return;
    }
    setIsSavingMeta(true);
    try {
      const res = await updateLessonAction({
        lesson_id: lesson.id,
        course_id: courseId,
        title,
        skill_tag: skillTag || undefined,
        summary: summary || undefined,
        estimated_minutes: (() => {
          const parsed = Number.parseInt(estimatedMinutes, 10);
          return Number.isNaN(parsed) ? 15 : Math.max(0, parsed);
        })(),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Đã lưu thông tin bài học!");
    } finally {
      setIsSavingMeta(false);
    }
  }

  if (previewMode) {
    return (
      <LessonViewerContent
        mode="preview"
        subjectType={subjectType}
        enableFurigana={enableFurigana}
        enableTts={enableTts}
        ttsLang={ttsLang}
        enableToneColors={enableToneColors}
        backHref={`/studio/courses/${courseId}`}
        backLabel="Quay lại khóa học"
        onExitPreview={() => setPreviewMode(false)}
        lesson={{
          id: lesson.id,
          title,
          skill_tag: skillTag || null,
          summary: summary || null,
          module_title: moduleTitle,
        }}
        blocks={blocks}
        flashcardCount={flashcards.length}
        assignments={assignments.map((a) => ({
          id: a.id,
          title: a.title,
          type: a.type,
          max_score: a.max_score,
        }))}
      />
    );
  }

  return (
    <FuriganaProvider
      enabled={enableFurigana}
      subjectType={subjectType}
      enableTts={enableTts}
      ttsLang={ttsLang}
      initialToneColors={enableToneColors}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <Link
              href={`/studio/courses/${courseId}`}
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              <PixelFlag subject={subjectType} size="sm" />
              {courseTitle} / {moduleTitle}
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                {title}
              </h1>
              {skillTag && (
                <Badge
                  variant="secondary"
                  className="bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30"
                >
                  {skillTag}
                </Badge>
              )}
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => setPreviewMode(true)}
            className="min-h-11 bg-card border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 shrink-0"
          >
            <Eye className="mr-2 h-4 w-4" />
            Xem trước như học sinh
          </Button>
        </div>

        {canEdit && (
          <form
            onSubmit={handleSaveMeta}
            className="rounded-xl border border-border bg-card p-4 space-y-3 shadow-xs"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6 space-y-1">
                <Label htmlFor="lesson-title" className="text-xs">
                  Tên bài học
                </Label>
                <Input
                  id="lesson-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="min-h-10"
                  required
                />
              </div>
              <div className="md:col-span-3 space-y-1">
                <Label htmlFor="lesson-tag" className="text-xs">
                  Nhãn kỹ năng
                </Label>
                <select
                  id="lesson-tag"
                  value={skillTag}
                  onChange={(e) => setSkillTag(e.target.value)}
                  className="flex min-h-10 w-full rounded-lg border border-border bg-card px-2.5 text-sm"
                >
                  <option value="">Không gắn nhãn</option>
                  {skillTags.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3 space-y-1">
                <Label htmlFor="lesson-min" className="text-xs">
                  Thời lượng (phút)
                </Label>
                <Input
                  id="lesson-min"
                  type="number"
                  min={0}
                  max={600}
                  value={estimatedMinutes}
                  onChange={(e) => setEstimatedMinutes(e.target.value)}
                  className="min-h-10"
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 space-y-1">
                <Label htmlFor="lesson-summary" className="text-xs">
                  Tóm tắt ngắn hiển thị đầu bài (tùy chọn)
                </Label>
                <Textarea
                  id="lesson-summary"
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Mục tiêu ngắn gọn của bài học..."
                />
              </div>
              <Button
                type="submit"
                disabled={isSavingMeta}
                variant="outline"
                className="min-h-10 shrink-0"
              >
                {isSavingMeta ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-1.5 h-4 w-4" />
                )}
                Lưu thông tin
              </Button>
            </div>
          </form>
        )}

        <Tabs defaultValue="blocks" className="space-y-4">
          <TabsList className="grid grid-cols-3 w-full sm:w-auto sm:inline-grid min-h-11">
            <TabsTrigger value="blocks" className="gap-1.5 min-h-9">
              <BookOpen className="h-4 w-4" />
              <span>Nội dung ({blocks.length})</span>
            </TabsTrigger>
            <TabsTrigger value="flashcards" className="gap-1.5 min-h-9">
              <Layers className="h-4 w-4" />
              <span>Flashcard ({flashcards.length})</span>
            </TabsTrigger>
            <TabsTrigger value="assignments" className="gap-1.5 min-h-9">
              <ClipboardList className="h-4 w-4" />
              <span>Bài tập ({assignments.length})</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="blocks">
            <LessonBlocksEditor
              workspaceId={workspaceId}
              courseId={courseId}
              lessonId={lesson.id}
              canEdit={canEdit}
              blocks={blocks}
              onBlocksChange={setBlocks}
            />
          </TabsContent>

          <TabsContent value="flashcards">
            <FlashcardDeckEditor
              courseId={courseId}
              lessonId={lesson.id}
              initialDeckId={initialDeckId}
              ttsLang={ttsLang}
              canEdit={canEdit}
              cards={flashcards}
              onCardsChange={setFlashcards}
            />
          </TabsContent>

          <TabsContent value="assignments">
            <AssignmentsEditor
              workspaceId={workspaceId}
              courseId={courseId}
              lessonId={lesson.id}
              skillTags={skillTags}
              canEdit={canEdit}
              assignments={assignments}
            />
          </TabsContent>
        </Tabs>
      </div>
    </FuriganaProvider>
  );
}
