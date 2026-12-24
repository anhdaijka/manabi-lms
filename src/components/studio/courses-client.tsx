"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  BookMarked,
  Copy,
  Layers,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  cloneCourseAction,
  createCourseAction,
  toggleArchiveCourseAction,
  updateCourseAction,
} from "@/lib/actions/courses";
import { seedDemoN4CourseAction } from "@/lib/actions/demo-seed";
import type {
  CourseSettings,
  SubjectType,
  TtsLang,
} from "@/lib/schemas/contracts";
import {
  ALL_TTS_LANG_OPTIONS,
  SUBJECT_OPTIONS,
  SUBJECT_PRESETS,
} from "@/lib/constants/subjects";
import { PixelFlag } from "@/components/shared/pixel-flag";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface CourseListItem {
  id: string;
  title: string;
  description: string | null;
  subject_type: SubjectType;
  level_tag: string | null;
  settings: CourseSettings;
  is_archived: boolean;
  module_count: number;
  lesson_count: number;
  classroom_count: number;
  updated_at: string;
}

interface CoursesClientProps {
  workspaceId: string;
  defaultSubject: SubjectType;
  canEdit: boolean;
  courses: CourseListItem[];
}

export function CoursesClient({
  workspaceId,
  defaultSubject,
  canEdit,
  courses,
}: CoursesClientProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<"active" | "archived">("active");

  // Create / Edit dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseListItem | null>(
    null
  );
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subjectType, setSubjectType] = useState<SubjectType>(defaultSubject);
  const [levelTag, setLevelTag] = useState("");
  const [enableFurigana, setEnableFurigana] = useState(
    SUBJECT_PRESETS[defaultSubject].enableFuriganaDefault
  );
  const [enableTts, setEnableTts] = useState(true);
  const [ttsLang, setTtsLang] = useState<TtsLang>(
    SUBJECT_PRESETS[defaultSubject].ttsLangDefault
  );
  const [enableToneColors, setEnableToneColors] = useState(
    defaultSubject === "chinese"
  );
  const [isSaving, setIsSaving] = useState(false);

  // Clone dialog state
  const [cloneSource, setCloneSource] = useState<CourseListItem | null>(null);
  const [cloneTitle, setCloneTitle] = useState("");
  const [isCloning, setIsCloning] = useState(false);
  const [isSeedingDemo, setIsSeedingDemo] = useState(false);

  const visibleCourses = courses.filter((c) =>
    filter === "active" ? !c.is_archived : c.is_archived
  );

  const activeCount = courses.filter((c) => !c.is_archived).length;
  const archivedCount = courses.filter((c) => c.is_archived).length;

  function openCreate() {
    setEditingCourse(null);
    setTitle("");
    setDescription("");
    setSubjectType(defaultSubject);
    setLevelTag("");
    setEnableFurigana(SUBJECT_PRESETS[defaultSubject].enableFuriganaDefault);
    setEnableTts(true);
    setTtsLang(SUBJECT_PRESETS[defaultSubject].ttsLangDefault);
    setEnableToneColors(defaultSubject === "chinese");
    setDialogOpen(true);
  }

  function openEdit(course: CourseListItem) {
    setEditingCourse(course);
    setTitle(course.title);
    setDescription(course.description ?? "");
    setSubjectType(course.subject_type);
    setLevelTag(course.level_tag ?? "");
    setEnableFurigana(course.settings.enable_furigana);
    setEnableTts(course.settings.enable_tts);
    setTtsLang(course.settings.tts_lang);
    setEnableToneColors(course.settings.enable_tone_colors ?? true);
    setDialogOpen(true);
  }

  function handleSubjectChange(next: SubjectType) {
    setSubjectType(next);
    if (!editingCourse) {
      setEnableFurigana(SUBJECT_PRESETS[next].enableFuriganaDefault);
      setTtsLang(SUBJECT_PRESETS[next].ttsLangDefault);
      setEnableToneColors(next === "chinese");
    }
  }

  async function handleSaveCourse(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 2) {
      toast.error("Tên khóa học phải có ít nhất 2 ký tự.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        title,
        description,
        subject_type: subjectType,
        level_tag: levelTag,
        settings: {
          ...(editingCourse?.settings.skill_tags
            ? { skill_tags: editingCourse.settings.skill_tags }
            : {}),
          enable_furigana: enableFurigana,
          enable_tts: enableTts,
          tts_lang: ttsLang,
          enable_tone_colors: enableToneColors,
        },
      };

      if (editingCourse) {
        const res = await updateCourseAction({
          course_id: editingCourse.id,
          ...payload,
        });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success("Đã cập nhật khóa học!");
      } else {
        const res = await createCourseAction({
          workspace_id: workspaceId,
          ...payload,
        });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success("Đã tạo khóa học mới!");
        setDialogOpen(false);
        router.push(`/studio/courses/${res.data.courseId}`);
        return;
      }

      setDialogOpen(false);
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleClone(e: React.FormEvent) {
    e.preventDefault();
    if (!cloneSource) return;
    if (cloneTitle.trim().length < 2) {
      toast.error("Tên khóa học mới phải có ít nhất 2 ký tự.");
      return;
    }

    setIsCloning(true);
    try {
      const res = await cloneCourseAction({
        source_course_id: cloneSource.id,
        new_title: cloneTitle,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        "Đã sao chép toàn bộ Module, Bài học, Slide, Flashcard và Ngân hàng câu hỏi."
      );
      setCloneSource(null);
      router.push(`/studio/courses/${res.data.courseId}`);
    } finally {
      setIsCloning(false);
    }
  }

  async function handleSeedDemo() {
    setIsSeedingDemo(true);
    try {
      const res = await seedDemoN4CourseAction(workspaceId);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Đã nạp khóa mẫu JLPT N4 đủ 6 dạng câu hỏi!");
      router.push(`/studio/courses/${res.data.courseId}`);
    } finally {
      setIsSeedingDemo(false);
    }
  }

  async function handleArchiveToggle(course: CourseListItem) {
    const res = await toggleArchiveCourseAction(course.id, !course.is_archived);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      course.is_archived ? "Đã khôi phục khóa học." : "Đã lưu trữ khóa học."
    );
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Thư viện Giáo trình
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Soạn khóa học gốc một lần, nhân bản và dùng chung cho nhiều lớp học.
          </p>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <Button
              type="button"
              variant="outline"
              disabled={isSeedingDemo}
              onClick={() => void handleSeedDemo()}
              className="min-h-11 bg-card border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
            >
              {isSeedingDemo ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              Nạp khóa mẫu JLPT N4
            </Button>
            <Button
              onClick={openCreate}
              className="min-h-11 bg-indigo-600 text-white hover:bg-indigo-700"
            >
              <Plus className="mr-2 h-4 w-4" />
              Tạo khóa học mới
            </Button>
          </div>
        )}
      </div>

      {/* Filter pills */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter("active")}
          className={cn(
            "rounded-lg px-3.5 py-2 text-sm font-medium transition-colors min-h-10",
            filter === "active"
              ? "bg-indigo-600 text-white"
              : "bg-card border border-border text-muted-foreground hover:bg-muted/70"
          )}
        >
          Đang dùng ({activeCount})
        </button>
        <button
          type="button"
          onClick={() => setFilter("archived")}
          className={cn(
            "rounded-lg px-3.5 py-2 text-sm font-medium transition-colors min-h-10",
            filter === "archived"
              ? "bg-slate-700 text-white"
              : "bg-card border border-border text-muted-foreground hover:bg-muted/70"
          )}
        >
          Đã lưu trữ ({archivedCount})
        </button>
      </div>

      {/* Grid or Empty State */}
      {visibleCourses.length === 0 ? (
        <Card className="border-dashed border-border bg-card">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center space-y-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600">
              <BookMarked className="h-6 w-6" />
            </span>
            <div className="space-y-1 max-w-md">
              <p className="font-semibold text-foreground">
                {filter === "active"
                  ? "Chưa có khóa học nào trong Workspace"
                  : "Chưa có khóa học nào được lưu trữ"}
              </p>
              <p className="text-sm text-muted-foreground">
                {filter === "active"
                  ? "Tạo khóa học đầu tiên để bắt đầu xây dựng lộ trình Module, Bài học, Slide và Bài tập."
                  : "Các khóa học đã kết thúc khi lưu trữ sẽ nằm tại đây."}
              </p>
            </div>
            {filter === "active" && canEdit && (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSeedingDemo}
                  onClick={() => void handleSeedDemo()}
                  className="min-h-11 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
                >
                  {isSeedingDemo ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="mr-2 h-4 w-4" />
                  )}
                  Nạp khóa mẫu JLPT N4
                </Button>
                <Button
                  onClick={openCreate}
                  className="min-h-11 bg-indigo-600 text-white hover:bg-indigo-700"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Tạo khóa học đầu tiên
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleCourses.map((course) => (
            <Card
              key={course.id}
              className="border-border bg-card shadow-xs hover:border-indigo-300 hover:shadow-sm transition-all flex flex-col"
            >
              <CardHeader className="space-y-2 pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant="secondary"
                      className="inline-flex items-center gap-1.5 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30"
                    >
                      <PixelFlag subject={course.subject_type} size="sm" />
                      {SUBJECT_PRESETS[course.subject_type].label}
                    </Badge>
                    {course.level_tag && (
                      <Badge variant="outline" className="text-muted-foreground">
                        {course.level_tag}
                      </Badge>
                    )}
                    {course.settings.enable_furigana && (
                      <Badge
                        variant="outline"
                        className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      >
                        {SUBJECT_PRESETS[course.subject_type].annotationLabel}
                      </Badge>
                    )}
                  </div>

                  {canEdit && (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <button
                            type="button"
                            aria-label="Tùy chọn khóa học"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground/80 hover:bg-muted hover:text-foreground"
                          />
                        }
                      >
                        <MoreVertical className="h-4 w-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onClick={() => openEdit(course)}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Chỉnh sửa thông tin
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            setCloneSource(course);
                            setCloneTitle(`[Bản sao] ${course.title}`);
                          }}
                        >
                          <Copy className="mr-2 h-4 w-4" />
                          Nhân bản khóa học
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => void handleArchiveToggle(course)}
                        >
                          {course.is_archived ? (
                            <>
                              <ArchiveRestore className="mr-2 h-4 w-4" />
                              Khôi phục khóa học
                            </>
                          ) : (
                            <>
                              <Archive className="mr-2 h-4 w-4" />
                              Lưu trữ khóa học
                            </>
                          )}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>

                <CardTitle className="text-base font-semibold leading-snug text-foreground">
                  <Link
                    href={`/studio/courses/${course.id}`}
                    className="hover:text-indigo-700 transition-colors"
                  >
                    {course.title}
                  </Link>
                </CardTitle>
                {course.description && (
                  <CardDescription className="line-clamp-2 text-xs">
                    {course.description}
                  </CardDescription>
                )}
              </CardHeader>

              <CardContent className="pt-0 pb-4 flex-1">
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Layers className="h-3.5 w-3.5" />
                    {course.module_count} module
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <BookMarked className="h-3.5 w-3.5" />
                    {course.lesson_count} bài học
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    {course.classroom_count} lớp đang dùng
                  </span>
                </div>
              </CardContent>

              <CardFooter className="border-t border-border/70 pt-3">
                <Link
                  href={`/studio/courses/${course.id}`}
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "w-full min-h-10 hover:border-indigo-300 hover:text-indigo-700"
                  )}
                >
                  Mở trình soạn giáo trình →
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Course Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg bg-card">
          <DialogHeader>
            <DialogTitle>
              {editingCourse ? "Chỉnh sửa khóa học" : "Tạo khóa học mới"}
            </DialogTitle>
            <DialogDescription>
              Cấu hình thông tin cơ bản và cờ tiện ích theo môn học.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveCourse} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="course-title">Tên khóa học *</Label>
              <Input
                id="course-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Lộ trình JLPT N4 — 12 Tuần"
                className="min-h-11"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="course-subject">Môn học</Label>
                <select
                  id="course-subject"
                  value={subjectType}
                  onChange={(e) =>
                    handleSubjectChange(e.target.value as SubjectType)
                  }
                  className="flex min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground focus:border-indigo-500 focus:outline-none"
                >
                  {SUBJECT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="course-level">Trình độ (Level Tag)</Label>
                <Input
                  id="course-level"
                  value={levelTag}
                  onChange={(e) => setLevelTag(e.target.value)}
                  placeholder="VD: JLPT N4, Lớp 10"
                  className="min-h-11"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="course-desc">Mô tả ngắn</Label>
              <Textarea
                id="course-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mục tiêu và đối tượng của khóa học..."
              />
            </div>

            <div className="rounded-xl border border-border bg-muted/50 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Bật hỗ trợ {SUBJECT_PRESETS[subjectType].annotationLabel}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Tự động render cú pháp {SUBJECT_PRESETS[subjectType].annotationExample} và nút gạt {SUBJECT_PRESETS[subjectType].annotationShortLabel}.
                  </p>
                </div>
                <Switch
                  checked={enableFurigana}
                  onCheckedChange={setEnableFurigana}
                />
              </div>

              {subjectType === "chinese" && enableFurigana && (
                <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      Tô màu 4 thanh điệu Pinyin
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Tự động phân màu Thanh 1–4 giúp học sinh nhớ thanh điệu nhanh.
                    </p>
                  </div>
                  <Switch
                    checked={enableToneColors}
                    onCheckedChange={setEnableToneColors}
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Phát âm trình duyệt (Web Speech TTS)
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Cho phép học sinh bấm trực tiếp từ vựng/Flashcard để nghe đọc.
                  </p>
                </div>
                <Switch checked={enableTts} onCheckedChange={setEnableTts} />
              </div>

              {enableTts && (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <Label htmlFor="course-tts-lang" className="text-xs">
                    Ngôn ngữ đọc TTS
                  </Label>
                  <select
                    id="course-tts-lang"
                    value={ttsLang}
                    onChange={(e) => setTtsLang(e.target.value as TtsLang)}
                    className="h-9 rounded-md border border-border bg-card px-2.5 text-xs text-foreground"
                  >
                    {ALL_TTS_LANG_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                className="min-h-10"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                className="min-h-10 bg-indigo-600 text-white hover:bg-indigo-700"
              >
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editingCourse ? "Lưu thay đổi" : "Tạo khóa học"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Clone Course Dialog */}
      <Dialog
        open={Boolean(cloneSource)}
        onOpenChange={(open) => {
          if (!open) setCloneSource(null);
        }}
      >
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle>Nhân bản khóa học</DialogTitle>
            <DialogDescription>
              Sao chép toàn bộ Module, Bài học, Slide, Flashcard và Bài tập sang
              một khóa học mới độc lập.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleClone} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="clone-title">Tên khóa học mới</Label>
              <Input
                id="clone-title"
                value={cloneTitle}
                onChange={(e) => setCloneTitle(e.target.value)}
                className="min-h-11"
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCloneSource(null)}
                className="min-h-10"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={isCloning}
                className="min-h-10 bg-indigo-600 text-white hover:bg-indigo-700"
              >
                {isCloning && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Nhân bản ngay
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
