"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  FolderOpen,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  createQuestionAction,
  createQuestionGroupAction,
  deleteQuestionAction,
  deleteQuestionGroupAction,
  updateQuestionAction,
  updateQuestionGroupAction,
} from "@/lib/actions/assignments";
import {
  downloadCsvTemplate,
  parseSpreadsheetFile,
  QUIZ_TEMPLATE_CSV,
  validateQuizRows,
  type ValidatedImportRow,
} from "@/lib/parsers/csv-import";
import { buildCourseAssetPath } from "@/lib/storage/paths";
import type {
  CsvQuizRow,
  QuestionPayload,
} from "@/lib/schemas/contracts";
import { FileUploader } from "@/components/shared/file-uploader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface StudioQuestionGroup {
  id: string;
  assignment_id: string;
  title: string | null;
  passage_text: string | null;
  audio_url: string | null;
  audio_transcript: string | null;
  image_url: string | null;
  sort_order: number;
}

export interface StudioQuestion {
  id: string;
  assignment_id: string;
  group_id: string | null;
  type: QuestionPayload["type"];
  prompt: string;
  options_json: unknown;
  correct_answer_json: unknown;
  explanation: string | null;
  points: number;
  knowledge_tags: string[];
  sort_order: number;
}

const QUESTION_TYPE_LABELS: Record<QuestionPayload["type"], string> = {
  single_choice: "Trắc nghiệm 1 đáp án",
  multi_choice: "Chọn nhiều đáp án",
  true_false: "Đúng / Sai",
  fill_blank: "Điền từ",
  ordering: "Sắp xếp thứ tự (★)",
  matching: "Nối cặp",
};

interface QuizBuilderProps {
  workspaceId: string;
  courseId: string;
  lessonId: string;
  assignmentId: string;
  skillTags: string[];
  canEdit: boolean;
  groups: StudioQuestionGroup[];
  questions: StudioQuestion[];
  onRefresh: () => void;
}

export function QuizBuilder({
  workspaceId,
  courseId,
  lessonId,
  assignmentId,
  skillTags,
  canEdit,
  groups,
  questions,
  onRefresh,
}: QuizBuilderProps) {
  const router = useRouter();
  const csvRef = useRef<HTMLInputElement>(null);

  // Group dialog state
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<StudioQuestionGroup | null>(
    null
  );
  const [grpTitle, setGrpTitle] = useState("");
  const [grpPassage, setGrpPassage] = useState("");
  const [grpAudio, setGrpAudio] = useState("");
  const [grpTranscript, setGrpTranscript] = useState("");
  const [grpImage, setGrpImage] = useState("");
  const [savingGroup, setSavingGroup] = useState(false);

  // Question dialog state
  const [qDialogOpen, setQDialogOpen] = useState(false);
  const [editingQ, setEditingQ] = useState<StudioQuestion | null>(null);
  const [qType, setQType] = useState<QuestionPayload["type"]>("single_choice");
  const [qGroupId, setQGroupId] = useState<string>("");
  const [qPrompt, setQPrompt] = useState("");
  const [qPoints, setQPoints] = useState("1");
  const [qExplanation, setQExplanation] = useState("");
  const [qTagsText, setQTagsText] = useState("");
  const [savingQ, setSavingQ] = useState(false);

  // Choice / Multi / Ordering options
  const [choiceOpts, setChoiceOpts] = useState<Array<{ id: string; text: string }>>([
    { id: "a", text: "" },
    { id: "b", text: "" },
    { id: "c", text: "" },
    { id: "d", text: "" },
  ]);
  const [singleCorrect, setSingleCorrect] = useState("a");
  const [multiCorrect, setMultiCorrect] = useState<string[]>(["a"]);
  const [tfCorrect, setTfCorrect] = useState(true);
  const [acceptedAnswersText, setAcceptedAnswersText] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [orderingText, setOrderingText] = useState("1|2|3|4");
  const [starIndex, setStarIndex] = useState("");
  const [matchPairs, setMatchPairs] = useState<
    Array<{ leftId: string; leftText: string; rightId: string; rightText: string }>
  >([
    { leftId: "l1", leftText: "", rightId: "r1", rightText: "" },
    { leftId: "l2", leftText: "", rightId: "r2", rightText: "" },
  ]);

  // Import CSV dialog
  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState<ValidatedImportRow<CsvQuizRow>[]>(
    []
  );
  const [isImporting, setIsImporting] = useState(false);

  function openAddGroup() {
    setEditingGroup(null);
    setGrpTitle("");
    setGrpPassage("");
    setGrpAudio("");
    setGrpTranscript("");
    setGrpImage("");
    setGroupDialogOpen(true);
  }

  function openEditGroup(g: StudioQuestionGroup) {
    setEditingGroup(g);
    setGrpTitle(g.title ?? "");
    setGrpPassage(g.passage_text ?? "");
    setGrpAudio(g.audio_url ?? "");
    setGrpTranscript(g.audio_transcript ?? "");
    setGrpImage(g.image_url ?? "");
    setGroupDialogOpen(true);
  }

  async function handleSaveGroup(e: React.FormEvent) {
    e.preventDefault();
    setSavingGroup(true);
    try {
      const input = {
        course_id: courseId,
        lesson_id: lessonId,
        assignment_id: assignmentId,
        title: grpTitle,
        passage_text: grpPassage,
        audio_url: grpAudio,
        audio_transcript: grpTranscript,
        image_url: grpImage,
        sort_order: editingGroup?.sort_order ?? groups.length,
      };
      const res = editingGroup
        ? await updateQuestionGroupAction(editingGroup.id, input)
        : await createQuestionGroupAction(input);

      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(editingGroup ? "Đã cập nhật nhóm!" : "Đã tạo nhóm câu hỏi!");
      setGroupDialogOpen(false);
      onRefresh();
    } finally {
      setSavingGroup(false);
    }
  }

  async function handleDeleteGroup(g: StudioQuestionGroup) {
    if (!window.confirm(`Xóa nhóm "${g.title || "Nhóm đọc/nghe"}"? Câu hỏi con sẽ chuyển về câu hỏi lẻ.`)) {
      return;
    }
    const res = await deleteQuestionGroupAction(courseId, lessonId, g.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Đã xóa nhóm câu hỏi.");
    onRefresh();
  }

  function resetQuestionForm() {
    setQType("single_choice");
    setQGroupId("");
    setQPrompt("");
    setQPoints("1");
    setQExplanation("");
    setQTagsText(skillTags[0] ?? "");
    setChoiceOpts([
      { id: "a", text: "" },
      { id: "b", text: "" },
      { id: "c", text: "" },
      { id: "d", text: "" },
    ]);
    setSingleCorrect("a");
    setMultiCorrect(["a"]);
    setTfCorrect(true);
    setAcceptedAnswersText("");
    setCaseSensitive(false);
    setOrderingText("1|2|3|4");
    setStarIndex("");
    setMatchPairs([
      { leftId: "l1", leftText: "", rightId: "r1", rightText: "" },
      { leftId: "l2", leftText: "", rightId: "r2", rightText: "" },
    ]);
  }

  function openAddQuestion(groupId = "") {
    setEditingQ(null);
    resetQuestionForm();
    setQGroupId(groupId);
    setQDialogOpen(true);
  }

  function openEditQuestion(q: StudioQuestion) {
    setEditingQ(q);
    setQType(q.type);
    setQGroupId(q.group_id ?? "");
    setQPrompt(q.prompt);
    setQPoints(String(q.points));
    setQExplanation(q.explanation ?? "");
    setQTagsText(q.knowledge_tags.join("; "));

    const opts = q.options_json;
    const ans =
      q.correct_answer_json &&
      typeof q.correct_answer_json === "object" &&
      !Array.isArray(q.correct_answer_json)
        ? (q.correct_answer_json as Record<string, unknown>)
        : {};

    if (q.type === "single_choice" && Array.isArray(opts)) {
      setChoiceOpts(opts.map((o) => ({ id: String(o.id), text: String(o.text) })));
      setSingleCorrect(String(ans.option_id ?? "a"));
    } else if (q.type === "multi_choice" && Array.isArray(opts)) {
      setChoiceOpts(opts.map((o) => ({ id: String(o.id), text: String(o.text) })));
      setMultiCorrect(
        Array.isArray(ans.option_ids) ? ans.option_ids.map(String) : []
      );
    } else if (q.type === "true_false") {
      setTfCorrect(Boolean(ans.value));
    } else if (q.type === "fill_blank") {
      const o = opts && typeof opts === "object" && !Array.isArray(opts)
        ? (opts as Record<string, unknown>)
        : {};
      setCaseSensitive(Boolean(o.case_sensitive));
      setAcceptedAnswersText(
        Array.isArray(ans.accepted_answers)
          ? ans.accepted_answers.map(String).join(" | ")
          : ""
      );
    } else if (q.type === "ordering") {
      const o = opts && typeof opts === "object" && !Array.isArray(opts)
        ? (opts as Record<string, unknown>)
        : {};
      const items = Array.isArray(o.items) ? o.items : [];
      const oldIdToPos = new Map<string, string>();
      const normalizedItems = items.map(
        (item: { id: string; text: string }, idx: number) => {
          const pos = String(idx + 1);
          oldIdToPos.set(String(item.id ?? pos), pos);
          return { id: pos, text: String(item.text ?? "") };
        }
      );
      setChoiceOpts(normalizedItems);
      setStarIndex(
        typeof o.star_position_index === "number"
          ? String(o.star_position_index + 1)
          : ""
      );
      // Remap stored item IDs (e.g. "i1", "i2") to 1-based positions ("1", "2") so saving never corrupts ordering!
      setOrderingText(
        Array.isArray(ans.ordered_ids)
          ? ans.ordered_ids
              .map((rawId) => oldIdToPos.get(String(rawId)) ?? String(rawId))
              .join("|")
          : normalizedItems.map((it) => it.id).join("|")
      );
    } else if (q.type === "matching") {
      const o = opts && typeof opts === "object" && !Array.isArray(opts)
        ? (opts as Record<string, unknown>)
        : {};
      const left = Array.isArray(o.left_items) ? o.left_items : [];
      const right = Array.isArray(o.right_items) ? o.right_items : [];
      const pairs =
        ans.pairs && typeof ans.pairs === "object" && !Array.isArray(ans.pairs)
          ? (ans.pairs as Record<string, string>)
          : {};
      setMatchPairs(
        left.map((l: { id: string; text: string }, idx: number) => {
          const rid = pairs[l.id] ?? right[idx]?.id ?? `r${idx + 1}`;
          const rItem = right.find((r: { id: string }) => r.id === rid) ?? right[idx];
          return {
            leftId: String(l.id),
            leftText: String(l.text ?? ""),
            rightId: String(rItem?.id ?? rid),
            rightText: String(rItem?.text ?? ""),
          };
        })
      );
    }
    setQDialogOpen(true);
  }

  async function handleSaveQuestion(e: React.FormEvent) {
    e.preventDefault();
    let payload: QuestionPayload;

    if (qType === "single_choice") {
      const cleanOpts = choiceOpts.filter((o) => o.text.trim().length > 0);
      if (cleanOpts.length < 2) {
        toast.error("Cần ít nhất 2 phương án lựa chọn.");
        return;
      }
      payload = {
        type: "single_choice",
        options_json: cleanOpts,
        correct_answer_json: {
          option_id: cleanOpts.some((o) => o.id === singleCorrect)
            ? singleCorrect
            : cleanOpts[0].id,
        },
      };
    } else if (qType === "multi_choice") {
      const cleanOpts = choiceOpts.filter((o) => o.text.trim().length > 0);
      const validIds = multiCorrect.filter((id) =>
        cleanOpts.some((o) => o.id === id)
      );
      if (cleanOpts.length < 2 || validIds.length === 0) {
        toast.error("Cần ít nhất 2 lựa chọn và ít nhất 1 đáp án đúng.");
        return;
      }
      payload = {
        type: "multi_choice",
        options_json: cleanOpts,
        correct_answer_json: { option_ids: validIds },
      };
    } else if (qType === "true_false") {
      payload = {
        type: "true_false",
        options_json: [
          { id: "true", text: "Đúng (○)" },
          { id: "false", text: "Sai (×)" },
        ],
        correct_answer_json: { value: tfCorrect },
      };
    } else if (qType === "fill_blank") {
      const accepted = acceptedAnswersText
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean);
      if (accepted.length === 0) {
        toast.error("Nhập ít nhất 1 đáp án chấp nhận (phân cách bởi |).");
        return;
      }
      payload = {
        type: "fill_blank",
        options_json: { case_sensitive: caseSensitive },
        correct_answer_json: { accepted_answers: accepted },
      };
    } else if (qType === "ordering") {
      const items = choiceOpts
        .filter((o) => o.text.trim().length > 0)
        .map((o, idx) => ({ id: String(idx + 1), text: o.text.trim() }));
      if (items.length < 2) {
        toast.error("Cần ít nhất 2 mảnh câu.");
        return;
      }
      const orderedIds = orderingText
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean);
      const validItemIds = new Set(items.map((i) => i.id));
      const isValidPermutation =
        orderedIds.length === items.length &&
        new Set(orderedIds).size === items.length &&
        orderedIds.every((id) => validItemIds.has(id));
      if (!isValidPermutation) {
        toast.error(
          `Thứ tự đúng phải chứa đủ ${items.length} vị trí từ 1 đến ${items.length} (VD: ${items.map((i) => i.id).join("|")}).`
        );
        return;
      }
      const parsedStar = Number.parseInt(starIndex, 10);
      payload = {
        type: "ordering",
        options_json: {
          items,
          ...(Number.isInteger(parsedStar) && parsedStar >= 1 && parsedStar <= items.length
            ? { star_position_index: parsedStar - 1 }
            : {}),
        },
        correct_answer_json: { ordered_ids: orderedIds },
      };
    } else {
      const clean = matchPairs.filter(
        (p) => p.leftText.trim().length > 0 && p.rightText.trim().length > 0
      );
      if (clean.length < 2) {
        toast.error("Cần ít nhất 2 cặp nối.");
        return;
      }
      const pairs: Record<string, string> = {};
      clean.forEach((p) => {
        pairs[p.leftId] = p.rightId;
      });
      payload = {
        type: "matching",
        options_json: {
          left_items: clean.map((p) => ({ id: p.leftId, text: p.leftText.trim() })),
          right_items: clean.map((p) => ({ id: p.rightId, text: p.rightText.trim() })),
        },
        correct_answer_json: { pairs },
      };
    }

    const knowledge_tags = qTagsText
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);

    setSavingQ(true);
    try {
      const input = {
        course_id: courseId,
        lesson_id: lessonId,
        assignment_id: assignmentId,
        group_id: qGroupId || null,
        prompt: qPrompt,
        explanation: qExplanation,
        points: Number.parseFloat(qPoints) || 1,
        knowledge_tags,
        sort_order: editingQ?.sort_order ?? questions.length,
        payload,
      };
      const res = editingQ
        ? await updateQuestionAction(editingQ.id, input)
        : await createQuestionAction(input);

      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(editingQ ? "Đã cập nhật câu hỏi!" : "Đã thêm câu hỏi!");
      setQDialogOpen(false);
      onRefresh();
    } finally {
      setSavingQ(false);
    }
  }

  async function handleDeleteQ(q: StudioQuestion) {
    if (!window.confirm("Xóa câu hỏi này?")) return;
    const res = await deleteQuestionAction(courseId, lessonId, q.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Đã xóa câu hỏi.");
    onRefresh();
  }

  async function handleCsvSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await parseSpreadsheetFile(file);
      if (raw.length === 0) {
        toast.error("Tệp không có dòng dữ liệu nào.");
        return;
      }
      setImportRows(validateQuizRows(raw));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Lỗi đọc tệp.");
    } finally {
      if (csvRef.current) csvRef.current.value = "";
    }
  }

  async function handleConfirmImport() {
    const validRows = importRows
      .filter((r) => r.valid && r.data)
      .map((r) => r.data!);
    if (validRows.length === 0) return;

    setIsImporting(true);
    try {
      const resp = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "quiz",
          courseId,
          lessonId,
          assignmentId,
          rows: validRows,
        }),
      });
      const json = (await resp.json()) as {
        importedCount?: number;
        groupsCreated?: number;
        error?: string;
      };
      if (!resp.ok) {
        toast.error(json.error || "Import câu hỏi thất bại.");
        return;
      }
      toast.success(
        `Đã nhập ${json.importedCount} câu hỏi${
          json.groupsCreated ? ` và ${json.groupsCreated} nhóm đọc/nghe` : ""
        }!`
      );
      setImportOpen(false);
      setImportRows([]);
      router.refresh();
      onRefresh();
    } finally {
      setIsImporting(false);
    }
  }

  const validCount = importRows.filter((r) => r.valid).length;
  const errorCount = importRows.length - validCount;
  const standaloneQuestions = questions.filter((q) => !q.group_id);

  return (
    <div className="space-y-4 border-t border-border pt-4">
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => openAddQuestion("")}
            className="min-h-9 bg-indigo-600 text-white hover:bg-indigo-700"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Thêm câu hỏi
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={openAddGroup}
            className="min-h-9 bg-card"
          >
            <FolderOpen className="mr-1.5 h-3.5 w-3.5" />
            Thêm nhóm Đọc/Nghe hiểu
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setImportRows([]);
              setImportOpen(true);
            }}
            className="min-h-9 bg-card"
          >
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            Import CSV / Excel
          </Button>
        </div>
      )}

      {/* Question Groups */}
      {groups.map((grp) => {
        const childQuestions = questions.filter((q) => q.group_id === grp.id);
        return (
          <div
            key={grp.id}
            className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 bg-emerald-500/10 px-3.5 py-2.5 border-b border-emerald-500/30">
              <div className="min-w-0 flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                <span className="font-semibold text-sm text-emerald-950 truncate">
                  {grp.title || "Nhóm Đọc / Nghe hiểu"}
                </span>
                <Badge variant="outline" className="bg-card text-emerald-700 dark:text-emerald-300">
                  {childQuestions.length} câu con
                </Badge>
                {grp.audio_url && (
                  <Badge variant="outline" className="bg-card text-amber-700 dark:text-amber-300">
                    Có Audio
                  </Badge>
                )}
              </div>
              {canEdit && (
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => openAddQuestion(grp.id)}
                    className="h-8 text-xs text-emerald-700 dark:text-emerald-300"
                  >
                    + Câu con
                  </Button>
                  <button
                    type="button"
                    onClick={() => openEditGroup(grp)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-card"
                    aria-label="Sửa nhóm"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteGroup(grp)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-rose-500/15 hover:text-rose-600"
                    aria-label="Xóa nhóm"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
            <div className="p-3 space-y-2">
              {childQuestions.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-2">
                  Chưa có câu hỏi con trong nhóm này.
                </p>
              ) : (
                childQuestions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs text-muted-foreground/80">
                          #{idx + 1}
                        </span>
                        <Badge variant="secondary" className="text-[11px]">
                          {QUESTION_TYPE_LABELS[q.type]}
                        </Badge>
                        <span className="text-xs text-muted-foreground/80">
                          {q.points}đ
                        </span>
                      </div>
                      <p className="text-foreground line-clamp-2">{q.prompt}</p>
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditQuestion(q)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground/80 hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteQ(q)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground/80 hover:bg-rose-500/15 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}

      {/* Standalone Questions */}
      {standaloneQuestions.length > 0 && (
        <div className="space-y-2">
          {standaloneQuestions.map((q, idx) => (
            <div
              key={q.id}
              className="flex items-start justify-between gap-2 rounded-lg border border-border bg-muted/60 px-3 py-2.5 text-sm"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-xs text-muted-foreground/80">
                    Q{idx + 1}
                  </span>
                  <Badge variant="outline" className="bg-card text-[11px]">
                    {QUESTION_TYPE_LABELS[q.type]}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{q.points}đ</span>
                  {q.knowledge_tags.map((tag) => (
                    <Badge
                      key={tag}
                      variant="secondary"
                      className="text-[10px] bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
                <p className="text-foreground line-clamp-2">{q.prompt}</p>
              </div>
              {canEdit && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditQuestion(q)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground/80 hover:bg-card hover:text-foreground"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteQ(q)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground/80 hover:bg-rose-500/15 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {questions.length === 0 && groups.length === 0 && (
        <p className="text-xs text-muted-foreground py-4 text-center">
          Bài Quiz chưa có câu hỏi nào. Bấm thêm câu hỏi hoặc Import CSV.
        </p>
      )}

      {/* Question Group Dialog */}
      <Dialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen}>
        <DialogContent className="sm:max-w-xl max-h-[88vh] overflow-y-auto bg-card">
          <DialogHeader>
            <DialogTitle>
              {editingGroup ? "Sửa nhóm Đọc / Nghe hiểu" : "Thêm nhóm Đọc / Nghe hiểu"}
            </DialogTitle>
            <DialogDescription>
              Dùng chung 1 đoạn văn hoặc file nghe cho nhiều câu hỏi con.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveGroup} className="space-y-3.5">
            <div className="space-y-1">
              <Label htmlFor="grp-title">Tiêu đề nhóm</Label>
              <Input
                id="grp-title"
                value={grpTitle}
                onChange={(e) => setGrpTitle(e.target.value)}
                placeholder="VD: Bài đọc 1 / Mondai 2 - Nghe hiểu"
                className="min-h-10"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="grp-passage">Đoạn văn đọc hiểu (hỗ trợ Furigana)</Label>
              <Textarea
                id="grp-passage"
                rows={5}
                value={grpPassage}
                onChange={(e) => setGrpPassage(e.target.value)}
                placeholder="[昨日](きのう)、[私](わたし)は..."
              />
            </div>
            <div className="space-y-2">
              <Label>Audio nghe hiểu (MP3/M4A/WebM)</Label>
              <FileUploader
                bucket="course-assets"
                kind="audio"
                label="Tải Audio nghe hiểu"
                buildPath={(f) => buildCourseAssetPath(workspaceId, courseId, f)}
                onUploaded={({ path }) => setGrpAudio(path)}
              />
              {grpAudio && (
                <p className="text-xs font-mono text-emerald-700 dark:text-emerald-300 truncate">
                  {grpAudio}
                </p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="grp-transcript">
                Audio Transcript (tự động ẩn cho tới khi nộp xong &amp; mở đáp án)
              </Label>
              <Textarea
                id="grp-transcript"
                rows={3}
                value={grpTranscript}
                onChange={(e) => setGrpTranscript(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Ảnh minh họa (tùy chọn)</Label>
              <FileUploader
                bucket="course-assets"
                kind="image"
                label="Tải ảnh minh họa (nén WebP)"
                buildPath={(f) => buildCourseAssetPath(workspaceId, courseId, f)}
                onUploaded={({ path }) => setGrpImage(path)}
              />
              {grpImage && (
                <p className="text-xs font-mono text-emerald-700 dark:text-emerald-300 truncate">
                  {grpImage}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setGroupDialogOpen(false)}>
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={savingGroup}
                className="bg-indigo-600 text-white hover:bg-indigo-700"
              >
                {savingGroup && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Lưu nhóm
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Question Builder Dialog (6 types) */}
      <Dialog open={qDialogOpen} onOpenChange={setQDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto bg-card">
          <DialogHeader>
            <DialogTitle>
              {editingQ ? "Chỉnh sửa câu hỏi" : "Thêm câu hỏi mới"}
            </DialogTitle>
            <DialogDescription>
              Hỗ trợ đủ 6 dạng câu hỏi và cú pháp Furigana `[漢字](かんじ)`.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveQuestion} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="q-type">Dạng câu hỏi</Label>
                <select
                  id="q-type"
                  value={qType}
                  onChange={(e) =>
                    setQType(e.target.value as QuestionPayload["type"])
                  }
                  className="flex min-h-10 w-full rounded-lg border border-border bg-card px-2.5 text-sm"
                >
                  {(
                    Object.keys(QUESTION_TYPE_LABELS) as QuestionPayload["type"][]
                  ).map((k) => (
                    <option key={k} value={k}>
                      {QUESTION_TYPE_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="q-group">Thuộc nhóm Đọc/Nghe</Label>
                <select
                  id="q-group"
                  value={qGroupId}
                  onChange={(e) => setQGroupId(e.target.value)}
                  className="flex min-h-10 w-full rounded-lg border border-border bg-card px-2.5 text-sm"
                >
                  <option value="">Câu hỏi lẻ</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title || "Nhóm không tiêu đề"}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="q-points">Điểm</Label>
                <Input
                  id="q-points"
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={qPoints}
                  onChange={(e) => setQPoints(e.target.value)}
                  className="min-h-10"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="q-prompt">Nội dung câu hỏi *</Label>
              <Textarea
                id="q-prompt"
                rows={3}
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                placeholder="VD: 毎日[日本語](にほんご)を＿＿＿います。"
                required
              />
            </div>

            {/* Type-specific fields */}
            {(qType === "single_choice" || qType === "multi_choice") && (
              <div className="space-y-2 rounded-lg border border-border bg-muted/50 p-3">
                <p className="text-xs font-medium text-muted-foreground">
                  {qType === "single_choice"
                    ? "Nhập các phương án và chọn 1 đáp án đúng:"
                    : "Nhập các phương án và tick tất cả đáp án đúng:"}
                </p>
                {choiceOpts.map((opt, idx) => (
                  <div key={opt.id} className="flex items-center gap-2">
                    {qType === "single_choice" ? (
                      <input
                        type="radio"
                        name="single-correct"
                        checked={singleCorrect === opt.id}
                        onChange={() => setSingleCorrect(opt.id)}
                        className="h-4 w-4 accent-indigo-600"
                      />
                    ) : (
                      <input
                        type="checkbox"
                        checked={multiCorrect.includes(opt.id)}
                        onChange={(e) =>
                          setMultiCorrect((prev) =>
                            e.target.checked
                              ? [...prev, opt.id]
                              : prev.filter((id) => id !== opt.id)
                          )
                        }
                        className="h-4 w-4 accent-indigo-600"
                      />
                    )}
                    <span className="w-5 text-xs font-semibold uppercase text-muted-foreground">
                      {opt.id}
                    </span>
                    <Input
                      value={opt.text}
                      onChange={(e) => {
                        const val = e.target.value;
                        setChoiceOpts((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, text: val } : item
                          )
                        );
                      }}
                      placeholder={`Phương án ${opt.id.toUpperCase()}`}
                      className="min-h-9 bg-card"
                    />
                  </div>
                ))}
              </div>
            )}

            {qType === "true_false" && (
              <div className="flex items-center gap-4 rounded-lg border border-border bg-muted/50 p-3">
                <label className="inline-flex items-center gap-2 text-sm font-medium">
                  <input
                    type="radio"
                    checked={tfCorrect === true}
                    onChange={() => setTfCorrect(true)}
                    className="h-4 w-4 accent-emerald-600"
                  />
                  Đúng (○)
                </label>
                <label className="inline-flex items-center gap-2 text-sm font-medium">
                  <input
                    type="radio"
                    checked={tfCorrect === false}
                    onChange={() => setTfCorrect(false)}
                    className="h-4 w-4 accent-rose-600"
                  />
                  Sai (×)
                </label>
              </div>
            )}

            {qType === "fill_blank" && (
              <div className="space-y-3 rounded-lg border border-border bg-muted/50 p-3">
                <div className="space-y-1">
                  <Label htmlFor="q-accepted">
                    Đáp án chấp nhận (phân cách bằng dấu |)
                  </Label>
                  <Input
                    id="q-accepted"
                    value={acceptedAnswersText}
                    onChange={(e) => setAcceptedAnswersText(e.target.value)}
                    placeholder="勉強 | べんきょう"
                    className="min-h-10 bg-card"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="q-case" className="text-xs">
                    Phân biệt chữ HOA / thường
                  </Label>
                  <Switch
                    id="q-case"
                    checked={caseSensitive}
                    onCheckedChange={setCaseSensitive}
                  />
                </div>
              </div>
            )}

            {qType === "ordering" && (
              <div className="space-y-2.5 rounded-lg border border-border bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">
                  Nhập các mảnh câu theo số thứ tự 1–4:
                </p>
                {choiceOpts.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-5 text-xs font-semibold text-muted-foreground">
                      {idx + 1}.
                    </span>
                    <Input
                      value={opt.text}
                      onChange={(e) => {
                        const val = e.target.value;
                        setChoiceOpts((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, text: val } : item
                          )
                        );
                      }}
                      placeholder={`Mảnh câu ${idx + 1}`}
                      className="min-h-9 bg-card"
                    />
                  </div>
                ))}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <Label htmlFor="q-order-ans" className="text-xs">
                      Thứ tự đúng (VD: 2|4|1|3)
                    </Label>
                    <Input
                      id="q-order-ans"
                      value={orderingText}
                      onChange={(e) => setOrderingText(e.target.value)}
                      className="min-h-9 bg-card font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="q-star" className="text-xs">
                      Vị trí ô ★ (1..4, tùy chọn)
                    </Label>
                    <Input
                      id="q-star"
                      type="number"
                      min="1"
                      max="4"
                      value={starIndex}
                      onChange={(e) => setStarIndex(e.target.value)}
                      className="min-h-9 bg-card"
                    />
                  </div>
                </div>
              </div>
            )}

            {qType === "matching" && (
              <div className="space-y-2 rounded-lg border border-border bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">
                  Nhập các cặp tương ứng (cột trái ↔ cột phải):
                </p>
                {matchPairs.map((pair, idx) => (
                  <div key={pair.leftId} className="grid grid-cols-2 gap-2">
                    <Input
                      value={pair.leftText}
                      onChange={(e) => {
                        const val = e.target.value;
                        setMatchPairs((prev) =>
                          prev.map((p, i) =>
                            i === idx ? { ...p, leftText: val } : p
                          )
                        );
                      }}
                      placeholder={`Trái ${idx + 1}`}
                      className="min-h-9 bg-card"
                    />
                    <Input
                      value={pair.rightText}
                      onChange={(e) => {
                        const val = e.target.value;
                        setMatchPairs((prev) =>
                          prev.map((p, i) =>
                            i === idx ? { ...p, rightText: val } : p
                          )
                        );
                      }}
                      placeholder={`Phải ${idx + 1}`}
                      className="min-h-9 bg-card"
                    />
                  </div>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setMatchPairs((prev) => [
                      ...prev,
                      {
                        leftId: `l${prev.length + 1}`,
                        leftText: "",
                        rightId: `r${prev.length + 1}`,
                        rightText: "",
                      },
                    ])
                  }
                  className="text-xs"
                >
                  + Thêm cặp nối
                </Button>
              </div>
            )}

            <div className="space-y-1">
              <Label htmlFor="q-expl">Lời giải chi tiết (tùy chọn)</Label>
              <Textarea
                id="q-expl"
                rows={2}
                value={qExplanation}
                onChange={(e) => setQExplanation(e.target.value)}
                placeholder="Giải thích lý do chọn đáp án đúng..."
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="q-tags">
                Knowledge Tags (phân cách bởi dấu ;)
              </Label>
              <Input
                id="q-tags"
                value={qTagsText}
                onChange={(e) => setQTagsText(e.target.value)}
                placeholder="Trợ từ; N4 Ngữ pháp"
                className="min-h-10"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setQDialogOpen(false)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={savingQ}
                className="bg-indigo-600 text-white hover:bg-indigo-700"
              >
                {savingQ && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Lưu câu hỏi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Import Quiz CSV Dialog */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[88vh] overflow-y-auto bg-card">
          <DialogHeader>
            <DialogTitle>Import Câu hỏi Quiz từ Excel / CSV</DialogTitle>
            <DialogDescription>
              Hỗ trợ gom nhóm Đọc hiểu tự động qua cột <code>group_key</code>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  downloadCsvTemplate("quiz-template.csv", QUIZ_TEMPLATE_CSV)
                }
              >
                <Download className="mr-1.5 h-4 w-4" />
                Tải file mẫu CSV
              </Button>
              <input
                ref={csvRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                className="sr-only"
                onChange={handleCsvSelected}
              />
              <Button
                type="button"
                onClick={() => csvRef.current?.click()}
                className="bg-indigo-600 text-white hover:bg-indigo-700"
              >
                <Upload className="mr-1.5 h-4 w-4" />
                Chọn tệp CSV / Excel
              </Button>
            </div>

            {importRows.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2 text-xs">
                  <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/15">
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                    {validCount} dòng hợp lệ
                  </Badge>
                  {errorCount > 0 && (
                    <Badge className="bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30 hover:bg-rose-500/15">
                      <XCircle className="mr-1 h-3.5 w-3.5" />
                      {errorCount} dòng lỗi
                    </Badge>
                  )}
                </div>
                <div className="max-h-72 overflow-auto rounded-lg border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-14">Dòng</TableHead>
                        <TableHead>Nhóm</TableHead>
                        <TableHead>Loại</TableHead>
                        <TableHead>Câu hỏi</TableHead>
                        <TableHead>Trạng thái</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {importRows.map((r) => (
                        <TableRow
                          key={r.rowNumber}
                          className={
                            r.valid ? "bg-emerald-500/10" : "bg-rose-500/10"
                          }
                        >
                          <TableCell className="font-mono text-xs">
                            {r.rowNumber}
                          </TableCell>
                          <TableCell className="text-xs">
                            {String(r.raw.group_key ?? "—")}
                          </TableCell>
                          <TableCell className="text-xs">
                            {String(r.raw.type ?? "")}
                          </TableCell>
                          <TableCell className="text-xs max-w-[240px] truncate">
                            {String(r.raw.prompt ?? "")}
                          </TableCell>
                          <TableCell className="text-xs">
                            {r.valid ? (
                              <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                                Hợp lệ
                              </span>
                            ) : (
                              <span className="text-rose-700 dark:text-rose-300">
                                {r.errors.join("; ")}
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setImportOpen(false)}
            >
              Đóng
            </Button>
            <Button
              type="button"
              disabled={validCount === 0 || isImporting}
              onClick={() => void handleConfirmImport()}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              {isImporting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Nhập {validCount} câu hỏi hợp lệ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
