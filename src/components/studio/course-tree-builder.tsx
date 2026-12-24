"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  Eye,
  GripVertical,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  createLessonAction,
  createModuleAction,
  deleteLessonAction,
  deleteModuleAction,
  reorderLessonsAction,
  reorderModulesAction,
  updateLessonAction,
  updateModuleAction,
} from "@/lib/actions/course-tree";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface TreeLessonItem {
  id: string;
  module_id: string;
  title: string;
  skill_tag: string | null;
  summary: string | null;
  estimated_minutes: number;
  sort_order: number;
  block_count: number;
  flashcard_count: number;
  assignment_count: number;
}

export interface TreeModuleItem {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  sort_order: number;
  lessons: TreeLessonItem[];
}

interface CourseTreeBuilderProps {
  course: {
    id: string;
    title: string;
    description: string | null;
    level_tag: string | null;
    enable_furigana: boolean;
  };
  skillTags: string[];
  canEdit: boolean;
  initialModules: TreeModuleItem[];
}

function SortableLessonRow({
  courseId,
  lesson,
  canEdit,
  onDelete,
  onUpdateTitle,
}: {
  courseId: string;
  lesson: TreeLessonItem;
  canEdit: boolean;
  onDelete: (lesson: TreeLessonItem) => void;
  onUpdateTitle: (lesson: TreeLessonItem, newTitle: string) => Promise<void>;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: lesson.id });

  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(lesson.title);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  async function saveTitle() {
    const trimmed = titleDraft.trim();
    if (!trimmed) return;
    await onUpdateTitle(lesson, trimmed);
    setEditing(false);
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 transition-shadow",
        isDragging && "shadow-md ring-2 ring-indigo-300 z-10"
      )}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {canEdit && (
          <button
            type="button"
            className="cursor-grab touch-none text-muted-foreground/80 hover:text-slate-600 p-1"
            aria-label="Kéo để đổi thứ tự bài học"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}

        <BookOpen className="h-4 w-4 shrink-0 text-indigo-500" />

        {editing ? (
          <div className="flex items-center gap-1.5 flex-1">
            <Input
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void saveTitle();
                if (e.key === "Escape") {
                  setTitleDraft(lesson.title);
                  setEditing(false);
                }
              }}
              className="h-9 text-sm"
              autoFocus
            />
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-emerald-600"
              onClick={() => void saveTitle()}
            >
              <Check className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              onClick={() => {
                setTitleDraft(lesson.title);
                setEditing(false);
              }}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <Link
            href={`/studio/courses/${courseId}/lessons/${lesson.id}`}
            className="truncate text-sm font-medium text-foreground hover:text-indigo-700 transition-colors flex-1"
          >
            {lesson.title}
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pl-7 sm:pl-0 shrink-0">
        {lesson.skill_tag && (
          <Badge
            variant="secondary"
            className="bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 text-[11px]"
          >
            {lesson.skill_tag}
          </Badge>
        )}
        <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
          <Clock className="h-3 w-3" />
          {lesson.estimated_minutes}p
        </span>
        <span
          title="Số khối nội dung"
          className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground"
        >
          {lesson.block_count} block
        </span>
        <span
          title="Số thẻ Flashcard"
          className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[11px] text-emerald-700 dark:text-emerald-300"
        >
          <Layers className="h-3 w-3" />
          {lesson.flashcard_count}
        </span>
        <span
          title="Số bài tập"
          className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-[11px] text-amber-700 dark:text-amber-300"
        >
          <ClipboardList className="h-3 w-3" />
          {lesson.assignment_count}
        </span>

        <Link
          href={`/studio/courses/${courseId}/lessons/${lesson.id}`}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "h-8 px-2.5 text-xs ml-1"
          )}
        >
          Soạn bài
        </Link>

        {canEdit && !editing && (
          <>
            <button
              type="button"
              onClick={() => {
                setTitleDraft(lesson.title);
                setEditing(true);
              }}
              aria-label="Đổi tên bài học"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground/80 hover:bg-muted hover:text-foreground"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(lesson)}
              aria-label="Xóa bài học"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground/80 hover:bg-rose-500/15 hover:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function SortableModuleCard({
  courseId,
  mod,
  skillTags,
  canEdit,
  onUpdateModule,
  onDeleteModule,
  onLessonCreated,
  onLessonUpdated,
  onLessonDeleted,
  onLessonsReordered,
}: {
  courseId: string;
  mod: TreeModuleItem;
  skillTags: string[];
  canEdit: boolean;
  onUpdateModule: (modId: string, title: string) => Promise<void>;
  onDeleteModule: (mod: TreeModuleItem) => void;
  onLessonCreated: (modId: string, lesson: TreeLessonItem) => void;
  onLessonUpdated: (modId: string, lessonId: string, title: string) => void;
  onLessonDeleted: (modId: string, lessonId: string) => void;
  onLessonsReordered: (modId: string, nextLessons: TreeLessonItem[]) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: mod.id });

  const dndLessonsId = useId();
  const [expanded, setExpanded] = useState(true);
  const [editingMod, setEditingMod] = useState(false);
  const [modTitleDraft, setModTitleDraft] = useState(mod.title);

  // Add lesson inline
  const [addingLesson, setAddingLesson] = useState(false);
  const [newLessonTitle, setNewLessonTitle] = useState("");
  const [newLessonTag, setNewLessonTag] = useState(skillTags[0] ?? "");
  const [newLessonMinutes, setNewLessonMinutes] = useState("15");
  const [isCreatingLesson, setIsCreatingLesson] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  async function saveModTitle() {
    const trimmed = modTitleDraft.trim();
    if (!trimmed) return;
    await onUpdateModule(mod.id, trimmed);
    setEditingMod(false);
  }

  async function handleAddLesson(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newLessonTitle.trim();
    if (!trimmed) return;
    setIsCreatingLesson(true);
    try {
      const parsedMinutes = Number.parseInt(newLessonMinutes, 10);
      const minutes = Number.isNaN(parsedMinutes)
        ? 15
        : Math.max(0, parsedMinutes);
      const res = await createLessonAction({
        course_id: courseId,
        module_id: mod.id,
        title: trimmed,
        skill_tag: newLessonTag || undefined,
        estimated_minutes: minutes,
        sort_order: mod.lessons.length,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      onLessonCreated(mod.id, {
        id: res.data.id,
        module_id: mod.id,
        title: trimmed,
        skill_tag: newLessonTag || null,
        summary: null,
        estimated_minutes: minutes,
        sort_order: mod.lessons.length,
        block_count: 0,
        flashcard_count: 0,
        assignment_count: 0,
      });
      setNewLessonTitle("");
      setAddingLesson(false);
      toast.success("Đã thêm bài học mới!");
    } finally {
      setIsCreatingLesson(false);
    }
  }

  async function handleLessonDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIdx = mod.lessons.findIndex((l) => l.id === active.id);
    const newIdx = mod.lessons.findIndex((l) => l.id === over.id);
    if (oldIdx === -1 || newIdx === -1) return;

    const prev = mod.lessons;
    const next = arrayMove(prev, oldIdx, newIdx).map((l, idx) => ({
      ...l,
      sort_order: idx,
    }));
    onLessonsReordered(mod.id, next);

    const res = await reorderLessonsAction(
      courseId,
      mod.id,
      next.map((l) => l.id)
    );
    if (!res.ok) {
      onLessonsReordered(mod.id, prev);
      toast.error(res.error);
    }
  }

  async function handleUpdateLessonTitle(
    lesson: TreeLessonItem,
    newTitle: string
  ) {
    const res = await updateLessonAction({
      lesson_id: lesson.id,
      course_id: courseId,
      title: newTitle,
      skill_tag: lesson.skill_tag ?? undefined,
      summary: lesson.summary ?? undefined,
      estimated_minutes: lesson.estimated_minutes,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    onLessonUpdated(mod.id, lesson.id, newTitle);
    toast.success("Đã cập nhật tên bài học.");
  }

  async function handleDeleteLesson(lesson: TreeLessonItem) {
    if (!window.confirm(`Xóa bài học "${lesson.title}" và toàn bộ nội dung bên trong?`)) {
      return;
    }
    const res = await deleteLessonAction(courseId, lesson.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    onLessonDeleted(mod.id, lesson.id);
    toast.success("Đã xóa bài học.");
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-xl border border-border bg-card shadow-xs overflow-hidden",
        isDragging && "shadow-lg ring-2 ring-indigo-400 z-20"
      )}
    >
      {/* Module Header */}
      <div className="flex items-center gap-2 bg-muted/50 px-3 sm:px-4 py-3 border-b border-border">
        {canEdit && (
          <button
            type="button"
            className="cursor-grab touch-none text-muted-foreground/80 hover:text-slate-600 p-1"
            aria-label="Kéo để đổi thứ tự Module"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="text-muted-foreground hover:text-foreground p-0.5"
          aria-label={expanded ? "Thu gọn" : "Mở rộng"}
        >
          {expanded ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </button>

        {editingMod ? (
          <div className="flex items-center gap-1.5 flex-1">
            <Input
              value={modTitleDraft}
              onChange={(e) => setModTitleDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void saveModTitle();
                if (e.key === "Escape") {
                  setModTitleDraft(mod.title);
                  setEditingMod(false);
                }
              }}
              className="h-9 bg-card text-sm font-semibold"
              autoFocus
            />
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-emerald-600"
              onClick={() => void saveModTitle()}
            >
              <Check className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              onClick={() => {
                setModTitleDraft(mod.title);
                setEditingMod(false);
              }}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex-1 text-left font-semibold text-sm sm:text-base text-foreground truncate"
          >
            {mod.title}
          </button>
        )}

        <Badge variant="outline" className="bg-card text-muted-foreground shrink-0">
          {mod.lessons.length} bài
        </Badge>

        {canEdit && !editingMod && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setModTitleDraft(mod.title);
                setEditingMod(true);
              }}
              aria-label="Sửa tên Module"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground/80 hover:bg-slate-200/70 hover:text-foreground"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteModule(mod)}
              aria-label="Xóa Module"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground/80 hover:bg-rose-500/15 hover:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Lessons List */}
      {expanded && (
        <div className="p-3 sm:p-4 space-y-2.5 bg-muted/60">
          {mod.lessons.length === 0 && !addingLesson ? (
            <p className="text-xs text-muted-foreground py-2 text-center">
              Module này chưa có bài học nào.
            </p>
          ) : (
            <DndContext
              id={dndLessonsId}
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={(e) => void handleLessonDragEnd(e)}
            >
              <SortableContext
                items={mod.lessons.map((l) => l.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2">
                  {mod.lessons.map((lesson) => (
                    <SortableLessonRow
                      key={lesson.id}
                      courseId={courseId}
                      lesson={lesson}
                      canEdit={canEdit}
                      onDelete={(l) => void handleDeleteLesson(l)}
                      onUpdateTitle={handleUpdateLessonTitle}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}

          {canEdit &&
            (addingLesson ? (
              <form
                onSubmit={handleAddLesson}
                className="flex flex-col sm:flex-row gap-2 rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-2.5"
              >
                <Input
                  value={newLessonTitle}
                  onChange={(e) => setNewLessonTitle(e.target.value)}
                  placeholder="Tên bài học mới (VD: Bài 1: Ngữ pháp thể Khả năng)"
                  className="min-h-10 bg-card flex-1"
                  autoFocus
                  required
                />
                <select
                  value={newLessonTag}
                  onChange={(e) => setNewLessonTag(e.target.value)}
                  className="min-h-10 rounded-lg border border-border bg-card px-2.5 text-sm text-foreground/90"
                >
                  <option value="">Không gắn nhãn</option>
                  {skillTags.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
                <Input
                  type="number"
                  min={0}
                  max={600}
                  value={newLessonMinutes}
                  onChange={(e) => setNewLessonMinutes(e.target.value)}
                  className="min-h-10 bg-card w-full sm:w-20"
                  title="Thời lượng (phút)"
                />
                <div className="flex items-center gap-1.5">
                  <Button
                    type="submit"
                    disabled={isCreatingLesson}
                    className="min-h-10 bg-indigo-600 text-white hover:bg-indigo-700 flex-1 sm:flex-none"
                  >
                    {isCreatingLesson && (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    )}
                    Thêm
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setAddingLesson(false)}
                    className="min-h-10"
                  >
                    Hủy
                  </Button>
                </div>
              </form>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setAddingLesson(true)}
                className="min-h-10 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/15 hover:text-indigo-800"
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Thêm bài học
              </Button>
            ))}
        </div>
      )}
    </div>
  );
}

export function CourseTreeBuilder({
  course,
  skillTags,
  canEdit,
  initialModules,
}: CourseTreeBuilderProps) {
  const router = useRouter();
  const dndModulesId = useId();
  const [modules, setModules] = useState<TreeModuleItem[]>(initialModules);
  const [newModTitle, setNewModTitle] = useState("");
  const [isAddingMod, setIsAddingMod] = useState(false);
  const [showAddModForm, setShowAddModForm] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const totalLessons = modules.reduce((sum, m) => sum + m.lessons.length, 0);

  async function handleAddModule(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newModTitle.trim();
    if (!trimmed) return;
    setIsAddingMod(true);
    try {
      const res = await createModuleAction({
        course_id: course.id,
        title: trimmed,
        sort_order: modules.length,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setModules((prev) => [
        ...prev,
        {
          id: res.data.id,
          course_id: course.id,
          title: trimmed,
          description: null,
          sort_order: prev.length,
          lessons: [],
        },
      ]);
      setNewModTitle("");
      setShowAddModForm(false);
      toast.success("Đã tạo Module mới!");
    } finally {
      setIsAddingMod(false);
    }
  }

  async function handleModuleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIdx = modules.findIndex((m) => m.id === active.id);
    const newIdx = modules.findIndex((m) => m.id === over.id);
    if (oldIdx === -1 || newIdx === -1) return;

    const prev = modules;
    const next = arrayMove(prev, oldIdx, newIdx).map((m, idx) => ({
      ...m,
      sort_order: idx,
    }));
    setModules(next);

    const res = await reorderModulesAction(
      course.id,
      next.map((m) => m.id)
    );
    if (!res.ok) {
      setModules(prev);
      toast.error(res.error);
    }
  }

  async function handleUpdateModule(modId: string, title: string) {
    const existingMod = modules.find((m) => m.id === modId);
    const res = await updateModuleAction({
      module_id: modId,
      course_id: course.id,
      title,
      description: existingMod?.description ?? undefined,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setModules((prev) =>
      prev.map((m) => (m.id === modId ? { ...m, title } : m))
    );
    toast.success("Đã cập nhật tên Module.");
  }

  async function handleDeleteModule(mod: TreeModuleItem) {
    if (
      !window.confirm(
        `Xóa Module "${mod.title}" cùng ${mod.lessons.length} bài học bên trong?`
      )
    ) {
      return;
    }
    const res = await deleteModuleAction(course.id, mod.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setModules((prev) => prev.filter((m) => m.id !== mod.id));
    toast.success("Đã xóa Module.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <Link
            href="/studio/courses"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại Thư viện Giáo trình
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {course.title}
            </h1>
            {course.level_tag && (
              <Badge variant="outline">{course.level_tag}</Badge>
            )}
            {course.enable_furigana && (
              <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/15">
                Furigana
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {modules.length} Module • {totalLessons} bài học • Kéo thả biểu
            tượng ⋮⋮ để đổi thứ tự.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => setPreviewOpen(true)}
            className="min-h-11 bg-card"
          >
            <Eye className="mr-2 h-4 w-4" />
            Xem trước (Student)
          </Button>
          {canEdit && (
            <Button
              type="button"
              onClick={() => setShowAddModForm(true)}
              className="min-h-11 bg-indigo-600 text-white hover:bg-indigo-700"
            >
              <Plus className="mr-2 h-4 w-4" />
              Thêm Module
            </Button>
          )}
        </div>
      </div>

      {/* Add Module Inline Form */}
      {showAddModForm && canEdit && (
        <form
          onSubmit={handleAddModule}
          className="flex flex-col sm:flex-row gap-2.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4"
        >
          <Input
            value={newModTitle}
            onChange={(e) => setNewModTitle(e.target.value)}
            placeholder="Tên Module mới (VD: Tuần 1: Nền tảng & Chữ Hán)"
            className="min-h-11 bg-card flex-1"
            autoFocus
            required
          />
          <div className="flex gap-2">
            <Button
              type="submit"
              disabled={isAddingMod}
              className="min-h-11 bg-indigo-600 text-white hover:bg-indigo-700 flex-1 sm:flex-none"
            >
              {isAddingMod && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Tạo Module
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddModForm(false)}
              className="min-h-11 bg-card"
            >
              Hủy
            </Button>
          </div>
        </form>
      )}

      {/* Sortable Module Tree */}
      {modules.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card py-14 text-center space-y-3">
          <Layers className="h-9 w-9 mx-auto text-indigo-500" />
          <p className="font-semibold text-foreground">
            Khóa học chưa có Module nào
          </p>
          <p className="text-sm text-muted-foreground">
            Hãy tạo Module đầu tiên (ví dụ: Tuần 1 hoặc Chương 1) để thêm bài
            học.
          </p>
          {canEdit && (
            <Button
              type="button"
              onClick={() => setShowAddModForm(true)}
              className="min-h-11 bg-indigo-600 text-white hover:bg-indigo-700"
            >
              <Plus className="mr-2 h-4 w-4" />
              Tạo Module đầu tiên
            </Button>
          )}
        </div>
      ) : (
        <DndContext
          id={dndModulesId}
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={(e) => void handleModuleDragEnd(e)}
        >
          <SortableContext
            items={modules.map((m) => m.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-4">
              {modules.map((mod) => (
                <SortableModuleCard
                  key={mod.id}
                  courseId={course.id}
                  mod={mod}
                  skillTags={skillTags}
                  canEdit={canEdit}
                  onUpdateModule={handleUpdateModule}
                  onDeleteModule={(m) => void handleDeleteModule(m)}
                  onLessonCreated={(modId, lesson) =>
                    setModules((prev) =>
                      prev.map((m) =>
                        m.id === modId
                          ? { ...m, lessons: [...m.lessons, lesson] }
                          : m
                      )
                    )
                  }
                  onLessonUpdated={(modId, lessonId, title) =>
                    setModules((prev) =>
                      prev.map((m) =>
                        m.id === modId
                          ? {
                              ...m,
                              lessons: m.lessons.map((l) =>
                                l.id === lessonId ? { ...l, title } : l
                              ),
                            }
                          : m
                      )
                    )
                  }
                  onLessonDeleted={(modId, lessonId) =>
                    setModules((prev) =>
                      prev.map((m) =>
                        m.id === modId
                          ? {
                              ...m,
                              lessons: m.lessons.filter(
                                (l) => l.id !== lessonId
                              ),
                            }
                          : m
                      )
                    )
                  }
                  onLessonsReordered={(modId, nextLessons) =>
                    setModules((prev) =>
                      prev.map((m) =>
                        m.id === modId ? { ...m, lessons: nextLessons } : m
                      )
                    )
                  }
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* Student Preview Modal (Dungmori-style Accordion) */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto bg-muted/50">
          <DialogHeader>
            <DialogTitle>Xem trước lộ trình — Góc nhìn Học sinh</DialogTitle>
            <DialogDescription>
              Mô phỏng cấu trúc Accordion khóa học khi học sinh mở trên Cổng Học
              sinh.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            {modules.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                Chưa có nội dung để xem trước.
              </p>
            ) : (
              modules.map((mod) => (
                <div
                  key={mod.id}
                  className="rounded-xl border border-border bg-card overflow-hidden"
                >
                  <div className="flex items-center justify-between bg-emerald-500/10 px-4 py-3 border-b border-emerald-100">
                    <span className="font-semibold text-sm text-emerald-950">
                      {mod.title}
                    </span>
                    <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                      {mod.lessons.length} bài
                    </Badge>
                  </div>
                  <div className="divide-y divide-border/70">
                    {mod.lessons.map((lesson) => (
                      <div
                        key={lesson.id}
                        className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="h-2.5 w-2.5 rounded-full border-2 border-emerald-500 shrink-0" />
                          <span className="truncate text-foreground">
                            {lesson.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {lesson.skill_tag && (
                            <Badge variant="outline" className="text-[11px]">
                              {lesson.skill_tag}
                            </Badge>
                          )}
                          <span className="text-xs text-muted-foreground/80">
                            {lesson.estimated_minutes}p
                          </span>
                        </div>
                      </div>
                    ))}
                    {mod.lessons.length === 0 && (
                      <p className="px-4 py-3 text-xs text-muted-foreground/80">
                        Chưa có bài học
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
