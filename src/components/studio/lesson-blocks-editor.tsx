"use client";

import { useId, useRef, useState } from "react";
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
  AlertTriangle,
  AlignLeft,
  FileAudio,
  FileText,
  GripVertical,
  Lightbulb,
  Loader2,
  Minus,
  Pencil,
  Presentation,
  Save,
  Table2,
  Trash2,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import {
  createLessonBlockAction,
  deleteLessonBlockAction,
  reorderLessonBlocksAction,
  updateLessonBlockAction,
} from "@/lib/actions/lesson-blocks";
import { parseEmbedUrl } from "@/lib/parsers/embed-url";
import { buildCourseAssetPath } from "@/lib/storage/paths";
import { getClientSignedUrl } from "@/lib/storage/client";
import type { LessonBlockPayload } from "@/lib/schemas/contracts";
import { EmbedPlayer } from "@/components/shared/embed-player";
import { FileUploader } from "@/components/shared/file-uploader";
import { RichFuriganaMarkdown } from "@/components/shared/rich-furigana-markdown";
import { FuriganaToggle } from "@/components/shared/furigana-provider";
import { AudioPlayer } from "@/components/shared/audio-player";
import type { ResolvedLessonBlock } from "@/components/learn/lesson-viewer-content";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type BlockType = ResolvedLessonBlock["type"];

const BLOCK_META: Record<
  BlockType,
  { label: string; icon: typeof Presentation; tone: string }
> = {
  slide_embed: {
    label: "Slide nhúng",
    icon: Presentation,
    tone: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
  },
  video_url: {
    label: "Video URL",
    icon: Video,
    tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30",
  },
  richtext: {
    label: "Lý thuyết (Furigana)",
    icon: AlignLeft,
    tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  pdf: {
    label: "Tài liệu PDF",
    icon: FileText,
    tone: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
  audio: {
    label: "Audio nghe giảng",
    icon: FileAudio,
    tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
};

function SortableBlockItem({
  block,
  canEdit,
  onEdit,
  onDelete,
}: {
  block: ResolvedLessonBlock;
  canEdit: boolean;
  onEdit: (b: ResolvedLessonBlock) => void;
  onDelete: (b: ResolvedLessonBlock) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: block.id });

  const meta = BLOCK_META[block.type];
  const Icon = meta.icon;

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        "rounded-xl border border-border bg-card overflow-hidden shadow-xs",
        isDragging && "shadow-lg ring-2 ring-indigo-400 z-20"
      )}
    >
      <div className="flex items-center justify-between gap-2 bg-muted/50 px-3 py-2.5 border-b border-border">
        <div className="flex items-center gap-2 min-w-0">
          {canEdit && (
            <button
              type="button"
              className="cursor-grab touch-none text-muted-foreground/80 hover:text-slate-600 p-1"
              aria-label="Kéo đổi thứ tự block"
              {...attributes}
              {...listeners}
            >
              <GripVertical className="h-4 w-4" />
            </button>
          )}
          <Badge variant="outline" className={cn("gap-1 shrink-0", meta.tone)}>
            <Icon className="h-3 w-3" />
            {meta.label}
          </Badge>
          {block.title && (
            <span className="truncate text-sm font-medium text-foreground">
              {block.title}
            </span>
          )}
        </div>

        {canEdit && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(block)}
              aria-label="Chỉnh sửa block"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground/80 hover:bg-slate-200/70 hover:text-foreground"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(block)}
              aria-label="Xóa block"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground/80 hover:bg-rose-500/15 hover:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="p-4">
        {(block.type === "slide_embed" || block.type === "video_url") && (
          <EmbedPlayer
            embedUrl={String(block.content.embed_url ?? "")}
            rawUrl={String(block.content.raw_url ?? "")}
            provider={String(block.content.provider ?? "")}
            title={block.title ?? undefined}
          />
        )}
        {block.type === "richtext" && (
          <RichFuriganaMarkdown
            markdown={String(block.content.markdown ?? "")}
          />
        )}
        {block.type === "pdf" && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/50 px-3 py-2.5 text-sm">
            <span className="truncate font-medium text-foreground">
              {String(block.content.file_name ?? "document.pdf")}
            </span>
            <Badge variant="outline">
              {block.content.allow_download !== false
                ? "Cho phép tải"
                : "Chỉ xem"}
            </Badge>
          </div>
        )}
        {block.type === "audio" &&
          (block.resolvedUrl ? (
            <AudioPlayer
              src={block.resolvedUrl}
              transcript={
                typeof block.content.transcript === "string"
                  ? block.content.transcript
                  : undefined
              }
            />
          ) : (
            <p className="text-xs text-muted-foreground">
              Tệp âm thanh: {String(block.content.audio_url ?? "")}
            </p>
          ))}
      </div>
    </div>
  );
}

interface LessonBlocksEditorProps {
  workspaceId: string;
  courseId: string;
  lessonId: string;
  canEdit: boolean;
  blocks: ResolvedLessonBlock[];
  onBlocksChange: (next: ResolvedLessonBlock[]) => void;
}

export function LessonBlocksEditor({
  workspaceId,
  courseId,
  lessonId,
  canEdit,
  blocks,
  onBlocksChange,
}: LessonBlocksEditorProps) {
  const dndId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<ResolvedLessonBlock | null>(
    null
  );
  const [activeType, setActiveType] = useState<BlockType>("slide_embed");
  const [blockTitle, setBlockTitle] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Per-type form state
  const [rawUrl, setRawUrl] = useState("");
  const [durationLabel, setDurationLabel] = useState("");
  const [markdown, setMarkdown] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const [pdfName, setPdfName] = useState("");
  const [pdfSize, setPdfSize] = useState<number | undefined>(undefined);
  const [allowDownload, setAllowDownload] = useState(true);
  const [audioPath, setAudioPath] = useState("");
  const [audioTranscript, setAudioTranscript] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function openAdd(type: BlockType) {
    setEditingBlock(null);
    setActiveType(type);
    setBlockTitle("");
    setRawUrl("");
    setDurationLabel("");
    setMarkdown("");
    setPdfUrl("");
    setPdfName("");
    setPdfSize(undefined);
    setAllowDownload(true);
    setAudioPath("");
    setAudioTranscript("");
    setDialogOpen(true);
  }

  function openEdit(block: ResolvedLessonBlock) {
    setEditingBlock(block);
    setActiveType(block.type);
    setBlockTitle(block.title ?? "");
    setRawUrl(String(block.content.raw_url ?? ""));
    setDurationLabel(String(block.content.duration_label ?? ""));
    setMarkdown(String(block.content.markdown ?? ""));
    setPdfUrl(String(block.content.file_url ?? ""));
    setPdfName(String(block.content.file_name ?? ""));
    setPdfSize(
      typeof block.content.file_size_bytes === "number"
        ? block.content.file_size_bytes
        : undefined
    );
    setAllowDownload(block.content.allow_download !== false);
    setAudioPath(String(block.content.audio_url ?? ""));
    setAudioTranscript(String(block.content.transcript ?? ""));
    setDialogOpen(true);
  }

  function insertFuriganaSyntax() {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = markdown.slice(start, end) || "漢字";
    const snippet = `[${selected}](かんじ)`;
    const next =
      markdown.slice(0, start) + snippet + markdown.slice(end);
    setMarkdown(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const readingStart = start + selected.length + 2;
      el.setSelectionRange(readingStart, readingStart + 3);
    });
  }

  function insertMarkdownSnippet(snippet: string) {
    const el = textareaRef.current;
    if (!el) {
      setMarkdown((prev) => `${prev}${prev.trim() ? "\n\n" : ""}${snippet}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const prefix = start > 0 && markdown[start - 1] !== "\n" ? "\n\n" : "";
    const next =
      markdown.slice(0, start) + prefix + snippet + markdown.slice(end);
    setMarkdown(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursor = start + prefix.length + snippet.length;
      el.setSelectionRange(cursor, cursor);
    });
  }

  async function handleSaveBlock(e: React.FormEvent) {
    e.preventDefault();
    let payload: LessonBlockPayload;
    let resolvedUrl: string | null = null;

    if (activeType === "slide_embed") {
      const parsed = parseEmbedUrl(rawUrl, "slide");
      if (!parsed.ok) {
        toast.error(parsed.error);
        return;
      }
      const provider =
        parsed.provider === "canva" ||
        parsed.provider === "google_slides" ||
        parsed.provider === "powerpoint"
          ? parsed.provider
          : "other_whitelisted";
      payload = {
        type: "slide_embed",
        content: {
          raw_url: parsed.rawUrl,
          embed_url: parsed.embedUrl,
          provider,
          aspect_ratio: "16:9",
        },
      };
    } else if (activeType === "video_url") {
      const parsed = parseEmbedUrl(rawUrl, "video");
      if (!parsed.ok) {
        toast.error(parsed.error);
        return;
      }
      const provider =
        parsed.provider === "youtube" ||
        parsed.provider === "vimeo" ||
        parsed.provider === "google_drive" ||
        parsed.provider === "loom"
          ? parsed.provider
          : "youtube";
      payload = {
        type: "video_url",
        content: {
          raw_url: parsed.rawUrl,
          embed_url: parsed.embedUrl,
          provider,
          duration_label: durationLabel.trim() || undefined,
        },
      };
    } else if (activeType === "richtext") {
      if (!markdown.trim()) {
        toast.error("Vui lòng nhập nội dung lý thuyết.");
        return;
      }
      payload = {
        type: "richtext",
        content: { markdown },
      };
    } else if (activeType === "pdf") {
      if (!pdfUrl.trim() || !pdfName.trim()) {
        toast.error("Vui lòng tải lên tệp PDF hoặc nhập đường dẫn PDF.");
        return;
      }
      payload = {
        type: "pdf",
        content: {
          file_url: pdfUrl.trim(),
          file_name: pdfName.trim(),
          file_size_bytes: pdfSize,
          allow_download: allowDownload,
        },
      };
      resolvedUrl = pdfUrl.startsWith("http")
        ? pdfUrl
        : await getClientSignedUrl("course-assets", pdfUrl);
    } else {
      if (!audioPath.trim()) {
        toast.error("Vui lòng tải lên tệp Audio (MP3/M4A/WebM) hoặc dán link.");
        return;
      }
      payload = {
        type: "audio",
        content: {
          audio_url: audioPath.trim(),
          transcript: audioTranscript.trim() || undefined,
        },
      };
      resolvedUrl = audioPath.startsWith("http")
        ? audioPath
        : await getClientSignedUrl("course-assets", audioPath);
    }

    setIsSaving(true);
    try {
      if (editingBlock) {
        const res = await updateLessonBlockAction({
          course_id: courseId,
          lesson_id: lessonId,
          block_id: editingBlock.id,
          title: blockTitle,
          payload,
        });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        onBlocksChange(
          blocks.map((b) =>
            b.id === editingBlock.id
              ? {
                  ...b,
                  title: blockTitle.trim() || null,
                  content: payload.content as Record<string, unknown>,
                  resolvedUrl: resolvedUrl ?? b.resolvedUrl,
                }
              : b
          )
        );
        toast.success("Đã cập nhật khối nội dung!");
      } else {
        const res = await createLessonBlockAction({
          course_id: courseId,
          lesson_id: lessonId,
          title: blockTitle,
          sort_order: blocks.length,
          payload,
        });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        onBlocksChange([
          ...blocks,
          {
            id: res.data.id,
            type: payload.type,
            title: blockTitle.trim() || null,
            content: payload.content as Record<string, unknown>,
            resolvedUrl,
          },
        ]);
        toast.success("Đã thêm khối nội dung mới!");
      }
      setDialogOpen(false);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(block: ResolvedLessonBlock) {
    if (!window.confirm("Bạn chắc chắn muốn xóa khối nội dung này?")) return;
    const res = await deleteLessonBlockAction(courseId, lessonId, block.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    onBlocksChange(blocks.filter((b) => b.id !== block.id));
    toast.success("Đã xóa khối nội dung.");
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIdx = blocks.findIndex((b) => b.id === active.id);
    const newIdx = blocks.findIndex((b) => b.id === over.id);
    if (oldIdx === -1 || newIdx === -1) return;

    const prev = blocks;
    const next = arrayMove(prev, oldIdx, newIdx);
    onBlocksChange(next);

    const res = await reorderLessonBlocksAction(
      courseId,
      lessonId,
      next.map((b) => b.id)
    );
    if (!res.ok) {
      onBlocksChange(prev);
      toast.error(res.error);
    }
  }

  const embedPreview =
    activeType === "slide_embed"
      ? parseEmbedUrl(rawUrl, "slide")
      : activeType === "video_url"
        ? parseEmbedUrl(rawUrl, "video")
        : null;

  return (
    <div className="space-y-5">
      {/* Add Block Bar */}
      {canEdit && (
        <div className="rounded-xl border border-border bg-card p-3.5 space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            + Thêm khối nội dung
          </p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(BLOCK_META) as BlockType[]).map((type) => {
              const meta = BLOCK_META[type];
              const Icon = meta.icon;
              return (
                <Button
                  key={type}
                  type="button"
                  variant="outline"
                  onClick={() => openAdd(type)}
                  className="min-h-10 gap-2 bg-card hover:border-indigo-300 hover:bg-indigo-500/15/50"
                >
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  {meta.label}
                </Button>
              );
            })}
          </div>
        </div>
      )}

      {/* Sortable Blocks */}
      {blocks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card py-12 text-center space-y-2">
          <p className="font-semibold text-foreground">
            Bài học chưa có khối nội dung nào
          </p>
          <p className="text-sm text-muted-foreground">
            Chọn loại khối phía trên (Slide Canva/Google Slides, Lý thuyết
            Furigana, PDF, Audio, hoặc Video) để bắt đầu.
          </p>
        </div>
      ) : (
        <DndContext
          id={dndId}
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={(e) => void handleDragEnd(e)}
        >
          <SortableContext
            items={blocks.map((b) => b.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-4">
              {blocks.map((block) => (
                <SortableBlockItem
                  key={block.id}
                  block={block}
                  canEdit={canEdit}
                  onEdit={openEdit}
                  onDelete={(b) => void handleDelete(b)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* Add / Edit Block Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          className={cn(
            "max-h-[92vh] overflow-y-auto bg-card",
            activeType === "richtext"
              ? "sm:max-w-5xl lg:max-w-6xl"
              : "sm:max-w-xl"
          )}
        >
          <DialogHeader>
            <DialogTitle>
              {editingBlock ? "Chỉnh sửa" : "Thêm"}{" "}
              {BLOCK_META[activeType].label}
            </DialogTitle>
            <DialogDescription>
              Cấu hình nội dung khối bài giảng. Học sinh sẽ thấy đúng theo thứ
              tự bạn sắp xếp.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveBlock} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="block-title">Tiêu đề khối (tùy chọn)</Label>
              <Input
                id="block-title"
                value={blockTitle}
                onChange={(e) => setBlockTitle(e.target.value)}
                placeholder="VD: Slide ngữ pháp thể Khả năng"
                className="min-h-11"
              />
            </div>

            {activeType === "slide_embed" && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="slide-url">
                    URL Slide (Canva, Google Slides, PowerPoint Online)
                  </Label>
                  <Input
                    id="slide-url"
                    value={rawUrl}
                    onChange={(e) => setRawUrl(e.target.value)}
                    placeholder="https://www.canva.com/design/.../view"
                    className="min-h-11"
                    required
                  />
                </div>
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>
                    Hãy đảm bảo file Slide đã bật quyền{" "}
                    <strong>&quot;Bất kỳ ai có đường liên kết đều có thể xem&quot;</strong>.
                  </span>
                </div>
                {rawUrl.trim().length > 0 && embedPreview && (
                  embedPreview.ok ? (
                    <EmbedPlayer
                      embedUrl={embedPreview.embedUrl}
                      rawUrl={embedPreview.rawUrl}
                      provider={embedPreview.provider}
                    />
                  ) : (
                    <p className="text-xs text-rose-600">{embedPreview.error}</p>
                  )
                )}
              </div>
            )}

            {activeType === "video_url" && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="video-url">
                    URL Video (YouTube, Vimeo, Google Drive, Loom)
                  </Label>
                  <Input
                    id="video-url"
                    value={rawUrl}
                    onChange={(e) => setRawUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="min-h-11"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="video-dur">Nhãn thời lượng (tùy chọn)</Label>
                  <Input
                    id="video-dur"
                    value={durationLabel}
                    onChange={(e) => setDurationLabel(e.target.value)}
                    placeholder="VD: 12:30"
                    className="min-h-10 max-w-40"
                  />
                </div>
                {rawUrl.trim().length > 0 && embedPreview && (
                  embedPreview.ok ? (
                    <EmbedPlayer
                      embedUrl={embedPreview.embedUrl}
                      rawUrl={embedPreview.rawUrl}
                      provider={embedPreview.provider}
                    />
                  ) : (
                    <p className="text-xs text-rose-600">{embedPreview.error}</p>
                  )
                )}
              </div>
            )}

            {activeType === "richtext" && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="richtext-md">
                    Nội dung Markdown + Furigana
                  </Label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={insertFuriganaSyntax}
                      className="min-h-9 text-xs border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
                    >
                      Chèn Furigana (Ctrl+Shift+F)
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        insertMarkdownSnippet(
                          "| Từ vựng | Cách đọc | Hán Việt | Nghĩa & Ví dụ |\n| :--- | :--- | :--- | :--- |\n| `[食](た)べます` | たべます | THỰC | Ăn (`ごはんを～`) |\n| `[飲](の)みます` | のみます | ẨM | Uống (`[水](みず)を～`) |"
                        )
                      }
                      className="min-h-9 text-xs"
                    >
                      <Table2 className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
                      Bảng
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        insertMarkdownSnippet(
                          "> [!TIP] Mẹo ghi nhớ\n> Nội dung lưu ý quan trọng cho học viên..."
                        )
                      }
                      className="min-h-9 text-xs"
                    >
                      <Lightbulb className="mr-1.5 h-3.5 w-3.5 text-amber-500" />
                      Mẹo nhớ
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        insertMarkdownSnippet("---\n\n## Mục mới\n")
                      }
                      className="min-h-9 text-xs"
                    >
                      <Minus className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
                      Phân mục
                    </Button>
                    <FuriganaToggle className="min-h-9" />
                  </div>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <Textarea
                    ref={textareaRef}
                    id="richtext-md"
                    rows={16}
                    value={markdown}
                    onChange={(e) => setMarkdown(e.target.value)}
                    onKeyDown={(e) => {
                      if (
                        (e.ctrlKey || e.metaKey) &&
                        e.shiftKey &&
                        e.key.toLowerCase() === "f"
                      ) {
                        e.preventDefault();
                        insertFuriganaSyntax();
                      }
                    }}
                    placeholder={"## Ngữ pháp bài 1\n- `[毎日](まいにち)` `[日本語](にほんご)` を `[勉強](べんきょう)` します。\n\n> [!TIP] Mẹo nhớ\n> Chú ý trợ từ を đi cùng tha động từ."}
                    className="font-mono text-sm leading-relaxed min-h-[380px]"
                    required
                  />
                  <div className="rounded-xl border border-border bg-card p-5 max-h-[480px] overflow-y-auto">
                    <p className="text-xs font-medium text-muted-foreground/80 mb-3 pb-2 border-b border-border/70">
                      Xem trước trực tiếp (giống góc nhìn học sinh)
                    </p>
                    {markdown.trim() ? (
                      <RichFuriganaMarkdown markdown={markdown} />
                    ) : (
                      <p className="text-xs text-muted-foreground/80">
                        Nhập nội dung bên trái để xem trước bảng, callout và Furigana...
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeType === "pdf" && (
              <div className="space-y-3">
                <FileUploader
                  bucket="course-assets"
                  kind="pdf"
                  label="Tải tệp PDF lên (<= 15MB)"
                  buildPath={(fileName) =>
                    buildCourseAssetPath(workspaceId, courseId, fileName)
                  }
                  onUploaded={({ path, fileName, sizeBytes }) => {
                    setPdfUrl(path);
                    setPdfName(fileName);
                    setPdfSize(sizeBytes);
                  }}
                />
                <div className="space-y-1.5">
                  <Label htmlFor="pdf-url">Hoặc dán link PDF ngoài</Label>
                  <Input
                    id="pdf-url"
                    value={pdfUrl}
                    onChange={(e) => setPdfUrl(e.target.value)}
                    placeholder="https://... hoặc path tự sinh sau khi upload"
                    className="min-h-11 font-mono text-xs"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pdf-name">Tên hiển thị tài liệu</Label>
                  <Input
                    id="pdf-name"
                    value={pdfName}
                    onChange={(e) => setPdfName(e.target.value)}
                    placeholder="VD: Tom-tat-ngu-phap-Bai-1.pdf"
                    className="min-h-11"
                    required
                  />
                </div>
                <div className="flex items-center justify-between rounded-lg border border-border bg-muted/50 p-3">
                  <Label htmlFor="allow-download" className="text-sm">
                    Cho phép học sinh tải PDF về máy
                  </Label>
                  <Switch
                    id="allow-download"
                    checked={allowDownload}
                    onCheckedChange={setAllowDownload}
                  />
                </div>
              </div>
            )}

            {activeType === "audio" && (
              <div className="space-y-3">
                <FileUploader
                  bucket="course-assets"
                  kind="audio"
                  label="Tải tệp Audio MP3/M4A/WebM (<= 15MB)"
                  buildPath={(fileName) =>
                    buildCourseAssetPath(workspaceId, courseId, fileName)
                  }
                  onUploaded={({ path }) => setAudioPath(path)}
                />
                <div className="space-y-1.5">
                  <Label htmlFor="audio-path">Hoặc đường dẫn Audio ngoài</Label>
                  <Input
                    id="audio-path"
                    value={audioPath}
                    onChange={(e) => setAudioPath(e.target.value)}
                    placeholder="https://... hoặc path tự sinh sau khi upload"
                    className="min-h-11 font-mono text-xs"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="audio-transcript">
                    Lời thoại / Transcript (tùy chọn, hỗ trợ Furigana)
                  </Label>
                  <Textarea
                    id="audio-transcript"
                    rows={4}
                    value={audioTranscript}
                    onChange={(e) => setAudioTranscript(e.target.value)}
                    placeholder="[昨日](きのう)の[天気](てんき)は..."
                  />
                </div>
              </div>
            )}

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
                {isSaving ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                {editingBlock ? "Lưu thay đổi" : "Thêm khối"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
