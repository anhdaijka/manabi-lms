"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Columns2,
  Download,
  Eye,
  FileText,
  Gamepad2,
  Layers,
  ListOrdered,
  Loader2,
  Maximize2,
  MessageSquare,
  Minimize2,
  Palette,
  PenTool,
  RotateCcw,
  SlidersHorizontal,
  StickyNote,
  Volume2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  saveLessonNoteAction,
  toggleLessonCompleteAction,
} from "@/lib/actions/learning";
import { SUBJECT_PRESETS } from "@/lib/constants/subjects";
import type { SubjectType, TtsLang } from "@/lib/schemas/contracts";
import {
  extractMarkdownHeadings,
  splitMarkdownIntoSections,
} from "@/lib/parsers/markdown-outline";
import {
  useReadingPreferences,
  type ReadingLayoutMode,
} from "@/lib/hooks/use-reading-preferences";
import {
  FuriganaProvider,
  FuriganaToggle,
  useFurigana,
} from "@/components/shared/furigana-provider";
import { PixelFlag } from "@/components/shared/pixel-flag";
import { useStudyAtmosphere } from "@/components/atmosphere/study-atmosphere-provider";
import {
  RichFuriganaMarkdown,
  type ReadingFontSize,
  type ReadingLineHeight,
  type ReadingPaperTheme,
} from "@/components/shared/rich-furigana-markdown";
import { EmbedPlayer } from "@/components/shared/embed-player";
import { AudioPlayer } from "@/components/shared/audio-player";
import { LessonDiscussionPanel } from "@/components/shared/lesson-discussion-panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export interface ResolvedLessonBlock {
  id: string;
  type: "slide_embed" | "video_url" | "richtext" | "pdf" | "audio";
  title: string | null;
  content: Record<string, unknown>;
  resolvedUrl?: string | null;
}

export interface ViewerAssignmentItem {
  id: string;
  title: string;
  type: "quiz" | "manual_task" | "mock_exam";
  max_score: number;
}

interface LessonViewerContentProps {
  mode: "student" | "preview";
  enableFurigana: boolean;
  subjectType?: SubjectType;
  enableTts?: boolean;
  ttsLang?: TtsLang;
  enableToneColors?: boolean;
  backHref: string;
  backLabel: string;
  onExitPreview?: () => void;
  classroomId?: string;
  lesson: {
    id: string;
    title: string;
    skill_tag: string | null;
    summary: string | null;
    module_title: string;
  };
  blocks: ResolvedLessonBlock[];
  flashcardCount: number;
  assignments: ViewerAssignmentItem[];
  initialCompleted?: boolean;
  initialNote?: string;
  prevLesson?: { id: string; title: string; href: string } | null;
  nextLesson?: { id: string; title: string; href: string } | null;
}

interface StudyChunk {
  id: string;
  blockId: string;
  title: string;
  subtitle?: string;
  kind: ResolvedLessonBlock["type"];
  block: ResolvedLessonBlock;
  sectionMarkdown?: string;
}

interface OutlineNode {
  id: string;
  title: string;
  indent: boolean;
}

type LessonTab = "content" | "flashcards" | "assignments" | "discussion";

const LAYOUT_OPTIONS: {
  id: ReadingLayoutMode;
  label: string;
  description: string;
  icon: typeof BookOpen;
}[] = [
  {
    id: "balanced",
    label: "Thoáng chuẩn",
    description: "Chia mục gọn, thu gọn được",
    icon: BookOpen,
  },
  {
    id: "split",
    label: "Chia cột",
    description: "Mục lục cố định bên trái",
    icon: Columns2,
  },
  {
    id: "steps",
    label: "Từng bước",
    description: "Đọc từng phần nhỏ đỡ ngợp",
    icon: ListOrdered,
  },
  {
    id: "zen",
    label: "Tập trung",
    description: "Khung đọc sâu ít xao nhãng",
    icon: Maximize2,
  },
];

const PAPER_OPTIONS: {
  id: ReadingPaperTheme;
  label: string;
  swatch: string;
}[] = [
  { id: "light", label: "Theo giao diện", swatch: "bg-card border-border" },
  { id: "sepia", label: "Giấy ấm", swatch: "bg-[#FAF6EE] border-[#D9C7A7]" },
  { id: "dark", label: "Tối dịu", swatch: "bg-[#111827] border-slate-600" },
];

const FONT_SIZE_OPTIONS: { id: ReadingFontSize; label: string }[] = [
  { id: "sm", label: "Nhỏ" },
  { id: "base", label: "Chuẩn" },
  { id: "lg", label: "Lớn" },
  { id: "xl", label: "Rất lớn" },
];

const LINE_HEIGHT_OPTIONS: { id: ReadingLineHeight; label: string }[] = [
  { id: "compact", label: "Gọn" },
  { id: "relaxed", label: "Thoáng" },
  { id: "loose", label: "Rộng" },
];

const STAGE_THEME: Record<
  ReadingPaperTheme,
  {
    stage: string;
    card: string;
    cardMuted: string;
    border: string;
    heading: string;
    subtext: string;
    tocActive: string;
    tocIdle: string;
  }
> = {
  light: {
    stage: "bg-transparent",
    card: "clay-card text-foreground",
    cardMuted: "bg-muted/60 border-border text-foreground/90",
    border: "border-border",
    heading: "text-foreground",
    subtext: "text-muted-foreground",
    tocActive: "bg-accent text-primary font-semibold",
    tocIdle: "text-muted-foreground hover:bg-muted hover:text-foreground",
  },
  sepia: {
    stage: "bg-[#FAF6EE] rounded-2xl p-4 sm:p-6 border border-[#E6DAC4]",
    card: "bg-[#FCF9F2] border-[#E3D6C1] text-[#241B12]",
    cardMuted: "bg-[#F4ECDC] border-[#E3D6C1] text-[#463626]",
    border: "border-[#E3D6C1]",
    heading: "text-[#241B12]",
    subtext: "text-[#7A6855]",
    tocActive: "bg-[#EFE4CF] text-[#241B12] font-medium",
    tocIdle: "text-[#5E4D3B] hover:bg-[#F2E9D8] hover:text-[#241B12]",
  },
  dark: {
    stage: "bg-[#0F172A] rounded-2xl p-4 sm:p-6 border border-slate-800",
    card: "bg-[#141E33] border-slate-800 text-slate-100",
    cardMuted: "bg-slate-900/90 border-slate-800 text-slate-300",
    border: "border-slate-800",
    heading: "text-slate-100",
    subtext: "text-slate-400",
    tocActive: "bg-emerald-500/15 text-emerald-300 font-medium",
    tocIdle: "text-slate-400 hover:bg-slate-800 hover:text-slate-100",
  },
};

function formatFileSize(bytes?: unknown): string | null {
  if (typeof bytes !== "number" || bytes <= 0) return null;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getDefaultBlockTitle(block: ResolvedLessonBlock, idx: number): string {
  if (block.title && block.title.trim()) return block.title.trim();
  switch (block.type) {
    case "slide_embed":
      return `Slide bài giảng ${idx + 1}`;
    case "video_url":
      return `Video bài giảng ${idx + 1}`;
    case "richtext":
      return `Lý thuyết phần ${idx + 1}`;
    case "pdf":
      return String(block.content.file_name ?? `Tài liệu PDF ${idx + 1}`);
    case "audio":
      return `Audio nghe giảng ${idx + 1}`;
  }
}

function LessonLanguageToolsBar() {
  const {
    enabled,
    subjectType,
    enableTts,
    ttsRate,
    setTtsRate,
    toneColors,
    toggleToneColors,
    revealMode,
    setRevealMode,
  } = useFurigana();
  const { openScratchpadWithChar } = useStudyAtmosphere();

  const preset = SUBJECT_PRESETS[subjectType] ?? SUBJECT_PRESETS.japanese;
  const hasGuide = Boolean(preset.handwritingGuide);

  if (!enabled && !enableTts && !hasGuide) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/85 backdrop-blur-xs px-3.5 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
          <PixelFlag subject={subjectType} size="sm" />
          <span>{preset.label}</span>
        </span>

        {enabled && (
          <button
            type="button"
            onClick={() =>
              setRevealMode(revealMode === "always" ? "hover" : "always")
            }
            className={cn(
              "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors",
              revealMode === "hover"
                ? "border-primary/50 bg-accent text-accent-foreground"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            )}
            title="Chế độ chủ động: ẩn phiên âm, chỉ hiện khi di chuột hoặc chạm vào từ"
          >
            <Eye className="h-3 w-3" />
            {revealMode === "hover" ? "Chạm hiện phiên âm: BẬT" : "Chạm hiện phiên âm"}
          </button>
        )}

        {enabled && subjectType === "chinese" && (
          <button
            type="button"
            onClick={toggleToneColors}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors",
              toneColors
                ? "border-primary/50 bg-accent text-accent-foreground"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            )}
          >
            <Palette className="h-3 w-3" />
            Màu 4 thanh điệu: {toneColors ? "BẬT" : "TẮT"}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {enableTts && (
          <div className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-1.5 py-0.5">
            <Volume2 className="h-3 w-3 text-primary ml-0.5" />
            <span className="hidden md:inline text-[11px] text-muted-foreground mr-0.5">
              Bấm từ để nghe:
            </span>
            {([0.75, 1, 1.15] as const).map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setTtsRate(rate)}
                className={cn(
                  "rounded px-1.5 py-0.5 text-[11px] font-mono tabular-nums transition-colors",
                  ttsRate === rate
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {rate}x
              </button>
            ))}
          </div>
        )}

        {preset.handwritingGuide && (
          <button
            type="button"
            onClick={() =>
              openScratchpadWithChar("", preset.handwritingGuide ?? "kanji")
            }
            className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted transition-colors"
          >
            <PenTool className="h-3 w-3 text-primary" />
            Luyện viết
          </button>
        )}
      </div>
    </div>
  );
}

export function LessonViewerContent({
  mode,
  enableFurigana,
  subjectType = "japanese",
  enableTts = true,
  ttsLang,
  enableToneColors = true,
  backHref,
  backLabel,
  onExitPreview,
  classroomId,
  lesson,
  blocks,
  flashcardCount,
  assignments,
  initialCompleted = false,
  initialNote = "",
  prevLesson,
  nextLesson,
}: LessonViewerContentProps) {
  const { prefs, updatePref, resetPrefs } = useReadingPreferences();
  const { awardXp } = useStudyAtmosphere();

  const [activeTab, setActiveTab] = useState<LessonTab>("content");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [discussionOpen, setDiscussionOpen] = useState(false);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [collapsedSections, setCollapsedSections] = useState<
    Record<string, boolean>
  >({});
  const [scrollProgress, setScrollProgress] = useState(0);

  const [isCompleted, setIsCompleted] = useState(initialCompleted);
  const [isTogglingComplete, setIsTogglingComplete] = useState(false);
  const [noteContent, setNoteContent] = useState(initialNote);
  const [noteStatus, setNoteStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const noteInitialized = useRef(false);

  // Tự động bóc tách các khối & phân mục tiêu đề thành các chặng nhỏ (dùng cho Từng bước + Thu gọn)
  const studyChunks = useMemo<StudyChunk[]>(() => {
    const list: StudyChunk[] = [];
    blocks.forEach((block, idx) => {
      const baseTitle = getDefaultBlockTitle(block, idx);
      if (block.type === "richtext") {
        const md = String(block.content.markdown ?? "");
        const sections = splitMarkdownIntoSections(md, `${block.id}-s-`);
        if (sections.length >= 2) {
          sections.forEach((sec, secIdx) => {
            list.push({
              id: sec.id,
              blockId: block.id,
              title: sec.title || (secIdx === 0 ? baseTitle : `${baseTitle} (${secIdx + 1})`),
              subtitle: sec.title ? baseTitle : undefined,
              kind: "richtext",
              block,
              sectionMarkdown: sec.markdown,
            });
          });
          return;
        }
      }
      list.push({
        id: `block-${block.id}`,
        blockId: block.id,
        title: baseTitle,
        kind: block.type,
        block,
      });
    });
    return list;
  }, [blocks]);

  // Trích xuất Mục lục tự động cho chế độ Chia cột (Split Outline)
  const outlineNodes = useMemo<OutlineNode[]>(() => {
    const nodes: OutlineNode[] = [];
    blocks.forEach((block, idx) => {
      const blockAnchor = `block-${block.id}`;
      if (block.type === "richtext") {
        const md = String(block.content.markdown ?? "");
        const sections = splitMarkdownIntoSections(md, `${block.id}-s-`);
        if (sections.length >= 2) {
          sections.forEach((sec, secIdx) => {
            nodes.push({
              id: sec.id,
              title:
                sec.title ||
                (secIdx === 0
                  ? getDefaultBlockTitle(block, idx)
                  : `Phần ${secIdx + 1}`),
              indent: false,
            });
          });
          return;
        }

        const headings = extractMarkdownHeadings(md, `${block.id}-`);
        if (block.title) {
          nodes.push({ id: blockAnchor, title: block.title, indent: false });
        }
        headings.forEach((h) => {
          nodes.push({
            id: h.id,
            title: h.text,
            indent: Boolean(block.title) || h.level >= 3,
          });
        });
        if (!block.title && headings.length === 0) {
          nodes.push({
            id: blockAnchor,
            title: getDefaultBlockTitle(block, idx),
            indent: false,
          });
        }
        return;
      }

      nodes.push({
        id: blockAnchor,
        title: getDefaultBlockTitle(block, idx),
        indent: false,
      });
    });
    return nodes;
  }, [blocks]);

  const safeStepIdx =
    studyChunks.length > 0
      ? Math.min(currentStepIdx, studyChunks.length - 1)
      : 0;

  // Theo dõi tiến độ cuộn đọc nhẹ nhàng (chỉ khi ở tab Bài giảng và không phải chế độ Từng bước)
  useEffect(() => {
    if (activeTab !== "content" || prefs.layout === "steps") {
      return;
    }

    function onScroll() {
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setScrollProgress(100);
        return;
      }
      const pct = Math.min(
        100,
        Math.max(0, Math.round((window.scrollY / docHeight) * 100))
      );
      setScrollProgress(pct);
    }

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [activeTab, prefs.layout]);

  // Listen to global hotkey Alt + Z to toggle Zen focus reading layout
  useEffect(() => {
    function onToggleZen() {
      updatePref("layout", prefs.layout === "zen" ? "balanced" : "zen");
    }
    window.addEventListener("manabi:toggle-zen", onToggleZen);
    return () => window.removeEventListener("manabi:toggle-zen", onToggleZen);
  }, [prefs.layout, updatePref]);

  // Tự động lưu ghi chú cá nhân (debounce 1.5s)
  useEffect(() => {
    if (mode !== "student" || !classroomId) return;
    if (!noteInitialized.current) {
      noteInitialized.current = true;
      return;
    }

    setNoteStatus("saving");
    const timer = window.setTimeout(async () => {
      const res = await saveLessonNoteAction({
        classroom_id: classroomId,
        lesson_id: lesson.id,
        content: noteContent,
      });
      setNoteStatus(res.ok ? "saved" : "error");
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [noteContent, mode, classroomId, lesson.id]);

  async function handleToggleComplete() {
    if (mode !== "student" || !classroomId) return;
    setIsTogglingComplete(true);
    try {
      const next = !isCompleted;
      const res = await toggleLessonCompleteAction({
        classroom_id: classroomId,
        lesson_id: lesson.id,
        is_completed: next,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setIsCompleted(next);
      if (next) {
        void awardXp("lesson_complete", 50, {
          dedupeKey: `lesson:${lesson.id}`,
          reason: `Hoàn thành bài học "${lesson.title}"!`,
        });
      }
      toast.success(
        next ? "Đã đánh dấu hoàn thành bài học (+50 XP)!" : "Đã bỏ đánh dấu hoàn thành."
      );
    } finally {
      setIsTogglingComplete(false);
    }
  }

  function toggleSectionCollapse(sectionId: string) {
    setCollapsedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  }

  function collapseAllSections(collapse: boolean) {
    const next: Record<string, boolean> = {};
    for (const chunk of studyChunks) {
      if (chunk.sectionMarkdown !== undefined) {
        next[chunk.id] = collapse;
      }
    }
    setCollapsedSections(next);
  }

  function jumpToOutline(anchorId: string) {
    setCollapsedSections((prev) => ({ ...prev, [anchorId]: false }));
    window.requestAnimationFrame(() => {
      const el = document.getElementById(anchorId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  const stageTheme = STAGE_THEME[prefs.paperTheme];
  const progressPercent =
    activeTab !== "content"
      ? 0
      : prefs.layout === "steps" && studyChunks.length > 0
        ? Math.round(((safeStepIdx + 1) / studyChunks.length) * 100)
        : scrollProgress;

  const collapsibleCount = studyChunks.filter(
    (c) => c.sectionMarkdown !== undefined
  ).length;
  const allCollapsed =
    collapsibleCount >= 2 &&
    studyChunks
      .filter((c) => c.sectionMarkdown !== undefined)
      .every((c) => Boolean(collapsedSections[c.id]));

  const containerWidthClass =
    prefs.layout === "split"
      ? "max-w-6xl"
      : prefs.layout === "zen"
        ? "max-w-3xl"
        : "max-w-4xl";

  function renderBlockMediaOrContent(
    block: ResolvedLessonBlock,
    overrideMarkdown?: string,
    headingPrefix?: string
  ) {
    if (block.type === "slide_embed" || block.type === "video_url") {
      return (
        <EmbedPlayer
          embedUrl={String(block.content.embed_url ?? "")}
          rawUrl={String(block.content.raw_url ?? "")}
          provider={String(block.content.provider ?? "")}
          title={block.title ?? undefined}
          aspectRatio={block.content.aspect_ratio === "4:3" ? "4:3" : "16:9"}
        />
      );
    }

    if (block.type === "richtext") {
      const md = overrideMarkdown ?? String(block.content.markdown ?? "");
      return (
        <RichFuriganaMarkdown
          markdown={md}
          paperTheme={prefs.paperTheme}
          fontSize={prefs.fontSize}
          lineHeight={prefs.lineHeight}
          headingIdPrefix={headingPrefix ?? `${block.id}-`}
        />
      );
    }

    if (block.type === "pdf") {
      return (
        <div
          className={cn(
            "flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-4",
            stageTheme.card
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <FileText className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className={cn("truncate font-medium", stageTheme.heading)}>
                {String(block.content.file_name ?? "Tài liệu PDF")}
              </p>
              <p className={cn("text-xs tabular-nums", stageTheme.subtext)}>
                PDF
                {formatFileSize(block.content.file_size_bytes)
                  ? ` · ${formatFileSize(block.content.file_size_bytes)}`
                  : ""}
              </p>
            </div>
          </div>

          {block.resolvedUrl ? (
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={block.resolvedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants({ variant: "outline" }), "min-h-10")}
              >
                Xem PDF
              </a>
              {block.content.allow_download !== false && (
                <a
                  href={block.resolvedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={String(block.content.file_name ?? "document.pdf")}
                  className={cn(
                    buttonVariants(),
                    "min-h-10 bg-emerald-600 text-white hover:bg-emerald-700"
                  )}
                >
                  <Download className="mr-1.5 h-4 w-4" />
                  Tải về
                </a>
              )}
            </div>
          ) : (
            <span className="text-xs text-amber-700">
              Không tải được liên kết PDF
            </span>
          )}
        </div>
      );
    }

    if (block.type === "audio") {
      return block.resolvedUrl ? (
        <AudioPlayer
          src={block.resolvedUrl}
          transcript={
            typeof block.content.transcript === "string"
              ? block.content.transcript
              : undefined
          }
        />
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Không tải được tệp âm thanh.
        </div>
      );
    }

    return null;
  }

  function renderAllChunksScrollView() {
    return (
      <div className={cn("space-y-5", prefs.layout === "zen" && "space-y-7")}>
        {collapsibleCount >= 2 && prefs.layout !== "zen" && (
          <div className="flex items-center justify-between text-xs">
            <span className={cn("tabular-nums", stageTheme.subtext)}>
              Bài học được chia thành {studyChunks.length} phần nhỏ để dễ theo dõi
            </span>
            <button
              type="button"
              onClick={() => collapseAllSections(!allCollapsed)}
              className="font-medium text-emerald-700 hover:text-emerald-800 hover:underline"
            >
              {allCollapsed ? "Mở tất cả phần" : "Thu gọn tất cả"}
            </button>
          </div>
        )}

        {studyChunks.map((chunk, idx) => {
          const isCollapsible = chunk.sectionMarkdown !== undefined;
          const isCollapsed = Boolean(collapsedSections[chunk.id]);

          if (chunk.kind === "richtext") {
            return (
              <section
                key={chunk.id}
                id={chunk.id}
                className={cn(
                  "scroll-mt-28 rounded-xl border transition-colors",
                  stageTheme.card
                )}
              >
                {isCollapsible ? (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleSectionCollapse(chunk.id)}
                      aria-expanded={!isCollapsed}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 px-5 py-4 text-left",
                        !isCollapsed && cn("border-b", stageTheme.border)
                      )}
                    >
                      <div className="min-w-0 flex items-baseline gap-2.5">
                        <span
                          className={cn(
                            "text-xs font-mono tabular-nums shrink-0",
                            stageTheme.subtext
                          )}
                        >
                          {String(idx + 1).padStart(2, "0")}.
                        </span>
                        <h2
                          className={cn(
                            "text-base sm:text-lg font-semibold leading-snug",
                            stageTheme.heading
                          )}
                        >
                          {chunk.title}
                        </h2>
                      </div>
                      <span
                        className={cn(
                          "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                          stageTheme.subtext
                        )}
                      >
                        {isCollapsed ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronUp className="h-4 w-4" />
                        )}
                      </span>
                    </button>
                    {!isCollapsed && (
                      <div
                        className={cn(
                          "px-5 py-5 sm:px-7 sm:py-6",
                          prefs.layout === "zen" && "sm:px-9 sm:py-8"
                        )}
                      >
                        {renderBlockMediaOrContent(
                          chunk.block,
                          chunk.sectionMarkdown,
                          `${chunk.id}-`
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div
                    className={cn(
                      "px-5 py-5 sm:px-7 sm:py-6 space-y-3",
                      prefs.layout === "zen" && "sm:px-9 sm:py-8"
                    )}
                  >
                    {chunk.block.title && (
                      <h2
                        className={cn(
                          "text-lg font-semibold pb-2 border-b",
                          stageTheme.heading,
                          stageTheme.border
                        )}
                      >
                        {chunk.block.title}
                      </h2>
                    )}
                    {renderBlockMediaOrContent(chunk.block)}
                  </div>
                )}
              </section>
            );
          }

          return (
            <section
              key={chunk.id}
              id={chunk.id}
              className="scroll-mt-28 space-y-2.5"
            >
              {chunk.block.title && (
                <h2 className={cn("text-base font-semibold", stageTheme.heading)}>
                  {chunk.block.title}
                </h2>
              )}
              {renderBlockMediaOrContent(chunk.block)}
            </section>
          );
        })}
      </div>
    );
  }

  function renderStepsView() {
    const activeChunk = studyChunks[safeStepIdx];
    if (!activeChunk) return null;

    const isFirst = safeStepIdx === 0;
    const isLast = safeStepIdx === studyChunks.length - 1;

    return (
      <div className="space-y-5">
        {/* Step index strip */}
        <div
          className={cn(
            "rounded-xl border p-4 space-y-3",
            stageTheme.card
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className={cn("text-xs tabular-nums", stageTheme.subtext)}>
                Phần {safeStepIdx + 1} / {studyChunks.length}
                {activeChunk.subtitle ? ` · ${activeChunk.subtitle}` : ""}
              </p>
              <h2 className={cn("text-base sm:text-lg font-semibold mt-0.5", stageTheme.heading)}>
                {activeChunk.title}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isFirst}
                onClick={() => setCurrentStepIdx((prev) => Math.max(0, prev - 1))}
                className="min-h-9"
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Trước
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLast}
                onClick={() =>
                  setCurrentStepIdx((prev) =>
                    Math.min(studyChunks.length - 1, prev + 1)
                  )
                }
                className="min-h-9"
              >
                Tiếp
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>

          {studyChunks.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {studyChunks.map((chunk, idx) => {
                const active = idx === safeStepIdx;
                return (
                  <button
                    key={chunk.id}
                    type="button"
                    onClick={() => setCurrentStepIdx(idx)}
                    className={cn(
                      "shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap tabular-nums",
                      active
                        ? "bg-primary text-primary-foreground shadow-(--clay-shadow-sm)"
                        : prefs.paperTheme === "dark"
                          ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                          : prefs.paperTheme === "sepia"
                            ? "bg-[#EFE5D4] text-[#463626] hover:bg-[#E7DAC3]"
                            : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                    )}
                  >
                    {idx + 1}.{" "}
                    {chunk.title.length > 26
                      ? `${chunk.title.slice(0, 26)}…`
                      : chunk.title}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Active chunk body */}
        <div
          className={cn(
            activeChunk.kind === "richtext"
              ? cn("rounded-xl border px-5 py-6 sm:px-8 sm:py-7", stageTheme.card)
              : ""
          )}
        >
          {renderBlockMediaOrContent(
            activeChunk.block,
            activeChunk.sectionMarkdown,
            `${activeChunk.id}-`
          )}
        </div>

        {/* Bottom Step Stepper */}
        <div className="flex items-center justify-between gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={isFirst}
            onClick={() => {
              setCurrentStepIdx((prev) => Math.max(0, prev - 1));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="min-h-11"
          >
            <ChevronLeft className="mr-1.5 h-4 w-4" />
            Phần trước
          </Button>

          {!isLast ? (
            <Button
              type="button"
              onClick={() => {
                setCurrentStepIdx((prev) =>
                  Math.min(studyChunks.length - 1, prev + 1)
                );
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
            >
              Phần tiếp theo
              <ChevronRight className="ml-1.5 h-4 w-4" />
            </Button>
          ) : (
            <div className="flex items-center gap-2">
              {flashcardCount > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveTab("flashcards")}
                  className="min-h-11"
                >
                  <Layers className="mr-1.5 h-4 w-4" />
                  Ôn Flashcard
                </Button>
              )}
              {assignments.length > 0 && (
                <Button
                  type="button"
                  onClick={() => setActiveTab("assignments")}
                  className="min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <ClipboardList className="mr-1.5 h-4 w-4" />
                  Làm bài tập
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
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
      <div className={cn("mx-auto space-y-5 transition-all", containerWidthClass)}>
        {mode === "preview" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/60 dark:border-amber-800 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
            <span className="inline-flex items-center gap-2 font-medium">
              <Eye className="h-4 w-4 text-amber-700 dark:text-amber-400" />
              Chế độ xem trước dưới góc nhìn Học sinh (không lưu tiến độ)
            </span>
            {onExitPreview && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onExitPreview}
                className="min-h-9 border-amber-300 bg-card text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40"
              >
                Quay lại trình soạn
              </Button>
            )}
          </div>
        )}

        {/* Sticky Top Lesson Toolbar + Slim Progress Track */}
        <div className="sticky top-16 z-10 -mx-2 px-3 pt-2.5 pb-2.5 rounded-xl bg-card/90 backdrop-blur-md border border-border shadow-xs space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex items-center gap-2.5">
              {mode === "preview" && onExitPreview ? (
                <button
                  type="button"
                  onClick={onExitPreview}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Thoát xem trước"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              ) : (
                <Link
                  href={backHref}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label={backLabel}
                >
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              )}
              <div className="min-w-0">
                <p className="truncate text-xs text-muted-foreground flex items-center gap-1.5">
                  <PixelFlag subject={subjectType} size="sm" />
                  <span className="truncate">
                    {lesson.module_title}
                    {lesson.skill_tag ? ` · ${lesson.skill_tag}` : ""}
                  </span>
                </p>
                <h1 className="truncate text-base sm:text-lg font-bold text-foreground">
                  {lesson.title}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <FuriganaToggle className="min-h-9" />

              {mode === "student" && classroomId && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setDiscussionOpen(true)}
                    className="min-h-9 bg-background text-foreground hover:bg-muted whitespace-nowrap"
                  >
                    <MessageSquare className="h-4 w-4 sm:mr-1.5 text-primary" />
                    <span className="hidden sm:inline">Hỏi đáp lớp</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setNotesOpen(true)}
                    className="min-h-9 bg-background text-foreground hover:bg-muted whitespace-nowrap"
                  >
                    <StickyNote className="h-4 w-4 sm:mr-1.5 text-amber-500" />
                    <span className="hidden sm:inline">Ghi chú</span>
                  </Button>
                </>
              )}

              {prefs.layout === "zen" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => updatePref("layout", "balanced")}
                  className="min-h-9 bg-background text-foreground hover:bg-muted whitespace-nowrap"
                >
                  <Minimize2 className="h-4 w-4 sm:mr-1.5" />
                  <span className="hidden sm:inline">Thoát tập trung</span>
                </Button>
              ) : null}

              <Button
                type="button"
                variant={settingsOpen ? "default" : "outline"}
                size="sm"
                onClick={() => setSettingsOpen((prev) => !prev)}
                aria-expanded={settingsOpen}
                className={cn(
                  "min-h-9 whitespace-nowrap",
                  settingsOpen
                    ? "bg-primary text-primary-foreground hover:opacity-95"
                    : "bg-background text-foreground hover:bg-muted"
                )}
              >
                <SlidersHorizontal className="h-4 w-4 sm:mr-1.5" />
                <span className="hidden sm:inline">Bố cục đọc</span>
              </Button>
            </div>
          </div>

          {/* Slim Reading Progress Bar */}
          {activeTab === "content" && studyChunks.length > 0 && (
            <div
              className="h-0.5 w-full overflow-hidden rounded-full bg-muted"
              aria-hidden="true"
            >
              <div
                className="h-full bg-primary transition-all duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          )}
        </div>

        {/* Language Tools Bar (Hover-to-Reveal, Pinyin Tones, TTS Speed, Handwriting) */}
        {activeTab === "content" && <LessonLanguageToolsBar />}

        {/* Collapsible Live Reading Comfort Studio Bar */}
        {settingsOpen && (
          <section
            aria-label="Tùy chỉnh giao diện đọc bài học"
            className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Tùy chỉnh giao diện đọc thoải mái
                </h2>
                <p className="text-xs text-muted-foreground">
                  Tự động lưu cho các bài học tiếp theo trên thiết bị này.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetPrefs}
                  className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="mr-1 h-3.5 w-3.5" />
                  Mặc định
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setSettingsOpen(false)}
                  aria-label="Đóng bảng tùy chỉnh"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Layout Selector */}
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-muted-foreground">Bố cục</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {LAYOUT_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const active = prefs.layout === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updatePref("layout", option.id)}
                      className={cn(
                        "flex flex-col items-start rounded-xl border-2 p-2.5 text-left transition-all cursor-pointer",
                        active
                          ? "clay-selected"
                          : "border-border bg-background text-foreground hover:border-primary/40 hover:bg-muted"
                      )}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <Icon
                          className={cn(
                            "h-3.5 w-3.5",
                            active ? "text-primary" : "text-muted-foreground"
                          )}
                        />
                        <span>{option.label}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground leading-snug">
                        {option.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Paper Theme + Font Size + Line Spacing */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-muted-foreground">Nền giấy</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {PAPER_OPTIONS.map((opt) => {
                    const active = prefs.paperTheme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => updatePref("paperTheme", opt.id)}
                        className={cn(
                          "flex items-center justify-center gap-1.5 rounded-xl border-2 px-2 py-2 text-xs font-bold transition-all cursor-pointer",
                          active
                            ? "border-primary bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                            : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                        )}
                      >
                        <span
                          className={cn(
                            "h-3.5 w-3.5 rounded-full border shrink-0",
                            opt.swatch
                          )}
                        />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-bold text-muted-foreground">Cỡ chữ</p>
                <div className="grid grid-cols-4 gap-1 rounded-xl border border-border bg-muted p-1">
                  {FONT_SIZE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={prefs.fontSize === opt.id}
                      onClick={() => updatePref("fontSize", opt.id)}
                      className={cn(
                        "rounded-lg py-1.5 text-xs font-bold transition-all cursor-pointer",
                        prefs.fontSize === opt.id
                          ? "bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-bold text-muted-foreground">Giãn dòng</p>
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-muted p-1">
                  {LINE_HEIGHT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={prefs.lineHeight === opt.id}
                      onClick={() => updatePref("lineHeight", opt.id)}
                      className={cn(
                        "rounded-lg py-1.5 text-xs font-bold transition-all cursor-pointer",
                        prefs.lineHeight === opt.id
                          ? "bg-primary text-primary-foreground shadow-(--clay-shadow-primary)"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Segmented Primary Switcher (Bài giảng · Flashcard · Bài tập · Thảo luận) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Khu vực bài học"
            className="inline-flex w-full sm:w-auto overflow-x-auto rounded-xl border border-border bg-muted/85 backdrop-blur-xs p-1"
          >
            {(
              [
                {
                  id: "content" as const,
                  label: "Bài giảng",
                  count: null,
                  icon: BookOpen,
                },
                {
                  id: "flashcards" as const,
                  label: "Flashcard",
                  count: flashcardCount,
                  icon: Layers,
                },
                {
                  id: "assignments" as const,
                  label: "Bài tập",
                  count: assignments.length,
                  icon: ClipboardList,
                },
                ...(mode === "student" && classroomId
                  ? [
                      {
                        id: "discussion" as const,
                        label: "Thảo luận",
                        count: null,
                        icon: MessageSquare,
                      },
                    ]
                  : []),
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "flex flex-1 sm:flex-initial min-h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 text-sm font-medium transition-colors whitespace-nowrap tabular-nums",
                    active
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.count !== null && (
                    <span className="text-xs opacity-70">({tab.count})</span>
                  )}
                </button>
              );
            })}
          </div>

          {activeTab === "content" && studyChunks.length > 0 && (
            <p className="hidden sm:block text-xs tabular-nums text-muted-foreground">
              {prefs.layout === "steps"
                ? `Chế độ từng bước · Phần ${safeStepIdx + 1}/${studyChunks.length}`
                : `Tiến độ đọc ${progressPercent}%`}
            </p>
          )}
        </div>

        {/* TAB 1: LESSON CONTENT */}
        {activeTab === "content" && (
          <div className={cn("space-y-6 transition-colors", stageTheme.stage)}>
            {lesson.summary && prefs.layout !== "zen" && (
              <p
                className={cn(
                  "rounded-xl border px-5 py-3.5 text-sm leading-relaxed",
                  stageTheme.cardMuted
                )}
              >
                {lesson.summary}
              </p>
            )}

            {blocks.length === 0 ? (
              <div
                className={cn(
                  "rounded-xl border border-dashed py-12 text-center text-sm",
                  stageTheme.card,
                  stageTheme.subtext
                )}
              >
                Bài học này chưa có khối nội dung nào.
              </div>
            ) : prefs.layout === "steps" ? (
              renderStepsView()
            ) : prefs.layout === "split" ? (
              <div className="grid grid-cols-1 lg:grid-cols-[248px_minmax(0,1fr)] gap-6 items-start">
                {/* Sticky Table of Contents Sidebar */}
                <aside
                  aria-label="Mục lục bài học"
                  className={cn(
                    "hidden lg:block sticky top-36 rounded-xl border p-4 space-y-3 max-h-[calc(100vh-10rem)] overflow-y-auto",
                    stageTheme.card
                  )}
                >
                  <p className={cn("text-xs font-semibold", stageTheme.subtext)}>
                    Mục lục bài học
                  </p>
                  <nav className="space-y-1">
                    {outlineNodes.map((node, idx) => (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => jumpToOutline(node.id)}
                        className={cn(
                          "w-full rounded-lg px-2.5 py-2 text-left text-xs leading-snug transition-colors flex items-baseline gap-2",
                          node.indent && "pl-5",
                          stageTheme.tocIdle
                        )}
                      >
                        <span className="font-mono tabular-nums opacity-60 shrink-0">
                          {idx + 1}.
                        </span>
                        <span className="line-clamp-2">{node.title}</span>
                      </button>
                    ))}
                  </nav>

                  {mode === "student" && classroomId && (
                    <div className={cn("pt-3 border-t space-y-2", stageTheme.border)}>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setNotesOpen(true)}
                        className="w-full justify-start min-h-9 text-xs"
                      >
                        <StickyNote className="mr-1.5 h-3.5 w-3.5 text-amber-500" />
                        Mở ghi chú cá nhân
                      </Button>
                    </div>
                  )}
                </aside>

                <div className="min-w-0">{renderAllChunksScrollView()}</div>
              </div>
            ) : (
              renderAllChunksScrollView()
            )}

            {/* Footer actions: Complete + Prev/Next */}
            <div
              className={cn(
                "flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-5 border-t",
                stageTheme.border
              )}
            >
              {mode === "student" ? (
                <Button
                  type="button"
                  onClick={handleToggleComplete}
                  disabled={isTogglingComplete}
                  className={cn(
                    "min-h-11",
                    isCompleted
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100"
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  )}
                >
                  {isTogglingComplete ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                  )}
                  {isCompleted
                    ? "Đã hoàn thành bài học"
                    : "Đánh dấu hoàn thành bài học"}
                </Button>
              ) : (
                <span className={cn("text-xs", stageTheme.subtext)}>
                  Nút đánh dấu hoàn thành chỉ hoạt động với học sinh thật.
                </span>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {mode === "student" && classroomId && (
                  <Link
                    href={`/learn/arcade?classroomId=${classroomId}&lessonId=${lesson.id}`}
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "min-h-11 bg-card text-foreground border-primary/40 hover:bg-accent"
                    )}
                  >
                    <Gamepad2 className="mr-1.5 h-4 w-4 text-primary" />
                    Luyện qua Game 2D
                  </Link>
                )}
                {prevLesson && (
                  <Link
                    href={prevLesson.href}
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "min-h-11 flex-1 sm:flex-none bg-card text-foreground"
                    )}
                  >
                    <ArrowLeft className="mr-1.5 h-4 w-4" />
                    Bài trước
                  </Link>
                )}
                {nextLesson && (
                  <Link
                    href={nextLesson.href}
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "min-h-11 flex-1 sm:flex-none border-primary/40 bg-card text-primary hover:bg-accent"
                    )}
                  >
                    Bài kế tiếp
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: FLASHCARDS */}
        {activeTab === "flashcards" && (
          <div className="rounded-xl border border-border bg-card/95 py-12 px-6 text-center space-y-4">
            <Layers className="h-8 w-8 mx-auto text-primary" />
            <p className="font-semibold text-foreground tabular-nums">
              {flashcardCount > 0
                ? `Bài học có ${flashcardCount} thẻ Flashcard`
                : "Bài học chưa có bộ Flashcard"}
            </p>
            {mode === "student" && classroomId ? (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {flashcardCount > 0 && (
                  <Link
                    href={`/learn/classrooms/${classroomId}/lessons/${lesson.id}/flashcards`}
                    className={cn(
                      buttonVariants(),
                      "min-h-11 bg-primary text-primary-foreground hover:opacity-95"
                    )}
                  >
                    Bắt đầu học Flashcard →
                  </Link>
                )}
                <Link
                  href={`/learn/arcade?classroomId=${classroomId}&lessonId=${lesson.id}`}
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "min-h-11 gap-1.5"
                  )}
                >
                  <Gamepad2 className="h-4 w-4 text-primary" />
                  Ôn bài này trong Game 2D
                </Link>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {flashcardCount > 0
                  ? "Học sinh sẽ mở trình lật thẻ 3D tại đây."
                  : "Chưa có thẻ từ vựng cho bài học này."}
              </p>
            )}
          </div>
        )}

        {/* TAB 3: ASSIGNMENTS */}
        {activeTab === "assignments" && (
          <div className="space-y-3">
            {assignments.length === 0 ? (
              <div className="rounded-xl border border-border bg-card/95 py-12 px-6 text-center space-y-2">
                <ClipboardList className="h-8 w-8 mx-auto text-primary" />
                <p className="font-semibold text-foreground">
                  Bài học chưa có bài tập
                </p>
              </div>
            ) : (
              assignments.map((asg) => (
                <div
                  key={asg.id}
                  className="rounded-xl border border-border bg-card/95 p-4 sm:p-5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="font-semibold text-foreground">{asg.title}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {asg.type === "quiz"
                        ? "Quiz tự động chấm"
                        : asg.type === "manual_task"
                          ? "Bài tập Nói / Viết (GV chấm)"
                          : "Đề thi thử"}{" "}
                      · Tối đa {asg.max_score} điểm
                    </p>
                  </div>
                  {mode === "student" && classroomId ? (
                    <Link
                      href={`/learn/classrooms/${classroomId}/lessons/${lesson.id}/assignments/${asg.id}`}
                      className={cn(
                        buttonVariants({ size: "sm" }),
                        "min-h-10 bg-primary text-primary-foreground hover:opacity-95 shrink-0"
                      )}
                    >
                      Mở bài tập →
                    </Link>
                  ) : (
                    <span className="text-xs font-medium text-muted-foreground shrink-0">
                      Xem trước
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 4: CLASSROOM LESSON DISCUSSION */}
        {activeTab === "discussion" && mode === "student" && classroomId && (
          <LessonDiscussionPanel
            classroomId={classroomId}
            lessonId={lesson.id}
            lessonTitle={lesson.title}
          />
        )}

        {/* Slide-over Quick Classroom Discussion Drawer (Chat while reading!) */}
        {mode === "student" && classroomId && (
          <Sheet open={discussionOpen} onOpenChange={setDiscussionOpen}>
            <SheetContent
              side="right"
              className="w-full sm:max-w-md bg-card text-card-foreground border-border flex flex-col p-0"
            >
              <SheetHeader className="sr-only">
                <SheetTitle>Thảo luận lớp học: {lesson.title}</SheetTitle>
              </SheetHeader>
              <div className="flex-1 min-h-0">
                <LessonDiscussionPanel
                  classroomId={classroomId}
                  lessonId={lesson.id}
                  lessonTitle={lesson.title}
                  compact
                />
              </div>
            </SheetContent>
          </Sheet>
        )}

        {/* Slide-over Personal Notes Sheet (Student mode — read & take notes side by side) */}
        {mode === "student" && classroomId && (
          <Sheet open={notesOpen} onOpenChange={setNotesOpen}>
            <SheetContent
              side="right"
              className="w-full sm:max-w-md bg-card text-card-foreground border-border flex flex-col p-6"
            >
              <SheetHeader className="text-left pb-3 border-b border-border">
                <SheetTitle className="flex items-center gap-2 text-base">
                  <StickyNote className="h-4 w-4 text-amber-500" />
                  Ghi chú cá nhân
                </SheetTitle>
                <p className="text-xs text-muted-foreground truncate">
                  {lesson.title}
                </p>
              </SheetHeader>

              <div className="flex-1 py-4 flex flex-col gap-3">
                <Textarea
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Ghi lại mẹo nhớ từ vựng, cấu trúc ngữ pháp hoặc câu hỏi muốn hỏi giáo viên..."
                  className="flex-1 min-h-[260px] resize-none text-sm leading-relaxed"
                />
                <p className="text-xs text-muted-foreground text-right">
                  {noteStatus === "saving" && "Đang lưu ghi chú..."}
                  {noteStatus === "saved" && "Đã tự động lưu ✓"}
                  {noteStatus === "error" && "Lỗi lưu ghi chú — vui lòng thử lại"}
                  {noteStatus === "idle" &&
                    "Tự động lưu sau khi dừng gõ 1.5 giây"}
                </p>
              </div>
            </SheetContent>
          </Sheet>
        )}
      </div>
    </FuriganaProvider>
  );
}
