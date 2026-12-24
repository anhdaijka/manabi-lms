"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Volume2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  createFlashcardAction,
  deleteFlashcardAction,
  ensureFlashcardDeckAction,
  updateFlashcardAction,
} from "@/lib/actions/flashcards";
import {
  downloadCsvTemplate,
  FLASHCARD_TEMPLATE_CSV,
  parseSpreadsheetFile,
  validateFlashcardRows,
  type ValidatedImportRow,
} from "@/lib/parsers/csv-import";
import type { CsvFlashcardRow, TtsLang } from "@/lib/schemas/contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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

export interface StudioFlashcardItem {
  id: string;
  deck_id: string;
  front_text: string;
  reading_text: string | null;
  han_viet: string | null;
  back_meaning: string;
  example_sentence: string | null;
  example_translation: string | null;
  audio_url: string | null;
  sort_order: number;
}

interface FlashcardDeckEditorProps {
  courseId: string;
  lessonId: string;
  initialDeckId: string | null;
  ttsLang: TtsLang;
  canEdit: boolean;
  cards: StudioFlashcardItem[];
  onCardsChange: (next: StudioFlashcardItem[]) => void;
}

export function FlashcardDeckEditor({
  courseId,
  lessonId,
  initialDeckId,
  ttsLang,
  canEdit,
  cards,
  onCardsChange,
}: FlashcardDeckEditorProps) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [deckId, setDeckId] = useState<string | null>(initialDeckId);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<StudioFlashcardItem | null>(
    null
  );
  const [isSaving, setIsSaving] = useState(false);

  const [frontText, setFrontText] = useState("");
  const [readingText, setReadingText] = useState("");
  const [hanViet, setHanViet] = useState("");
  const [backMeaning, setBackMeaning] = useState("");
  const [exampleSentence, setExampleSentence] = useState("");
  const [exampleTranslation, setExampleTranslation] = useState("");

  // Import CSV dialog
  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState<
    ValidatedImportRow<CsvFlashcardRow>[]
  >([]);
  const [isImporting, setIsImporting] = useState(false);

  function speak(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      toast.error("Trình duyệt không hỗ trợ Web Speech TTS.");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = ttsLang;
    utter.rate = 0.9;
    window.speechSynthesis.speak(utter);
  }

  async function ensureDeck(): Promise<string | null> {
    if (deckId) return deckId;
    const res = await ensureFlashcardDeckAction(courseId, lessonId);
    if (!res.ok) {
      toast.error(res.error);
      return null;
    }
    setDeckId(res.data.deckId);
    return res.data.deckId;
  }

  function openAdd() {
    setEditingCard(null);
    setFrontText("");
    setReadingText("");
    setHanViet("");
    setBackMeaning("");
    setExampleSentence("");
    setExampleTranslation("");
    setDialogOpen(true);
  }

  function openEdit(card: StudioFlashcardItem) {
    setEditingCard(card);
    setFrontText(card.front_text);
    setReadingText(card.reading_text ?? "");
    setHanViet(card.han_viet ?? "");
    setBackMeaning(card.back_meaning);
    setExampleSentence(card.example_sentence ?? "");
    setExampleTranslation(card.example_translation ?? "");
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        front_text: frontText,
        reading_text: readingText,
        han_viet: hanViet,
        back_meaning: backMeaning,
        example_sentence: exampleSentence,
        example_translation: exampleTranslation,
        audio_url: editingCard?.audio_url ?? undefined,
      };

      if (editingCard) {
        const res = await updateFlashcardAction(
          courseId,
          lessonId,
          editingCard.id,
          payload
        );
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        onCardsChange(
          cards.map((c) =>
            c.id === editingCard.id
              ? {
                  ...c,
                  front_text: frontText.trim(),
                  reading_text: readingText.trim() || null,
                  han_viet: hanViet.trim() || null,
                  back_meaning: backMeaning.trim(),
                  example_sentence: exampleSentence.trim() || null,
                  example_translation: exampleTranslation.trim() || null,
                }
              : c
          )
        );
        toast.success("Đã cập nhật thẻ Flashcard!");
      } else {
        const activeDeckId = await ensureDeck();
        if (!activeDeckId) return;
        const res = await createFlashcardAction(
          courseId,
          lessonId,
          activeDeckId,
          cards.length,
          payload
        );
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        onCardsChange([
          ...cards,
          {
            id: res.data.id,
            deck_id: activeDeckId,
            front_text: frontText.trim(),
            reading_text: readingText.trim() || null,
            han_viet: hanViet.trim() || null,
            back_meaning: backMeaning.trim(),
            example_sentence: exampleSentence.trim() || null,
            example_translation: exampleTranslation.trim() || null,
            audio_url: null,
            sort_order: cards.length,
          },
        ]);
        toast.success("Đã thêm thẻ mới!");
      }
      setDialogOpen(false);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(card: StudioFlashcardItem) {
    if (!window.confirm(`Xóa thẻ "${card.front_text}"?`)) return;
    const res = await deleteFlashcardAction(courseId, lessonId, card.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    onCardsChange(cards.filter((c) => c.id !== card.id));
    toast.success("Đã xóa thẻ Flashcard.");
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rawRows = await parseSpreadsheetFile(file);
      if (rawRows.length === 0) {
        toast.error("Tệp không có dòng dữ liệu nào.");
        return;
      }
      setImportRows(validateFlashcardRows(rawRows));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Lỗi đọc tệp CSV/Excel.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleConfirmImport() {
    const validRows = importRows
      .filter((r) => r.valid && r.data)
      .map((r) => r.data!);
    if (validRows.length === 0) {
      toast.error("Không có dòng hợp lệ nào để nhập.");
      return;
    }

    setIsImporting(true);
    try {
      const activeDeckId = await ensureDeck();
      if (!activeDeckId) return;

      const resp = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "flashcards",
          courseId,
          lessonId,
          deckId: activeDeckId,
          rows: validRows,
        }),
      });
      const json = (await resp.json()) as {
        importedCount?: number;
        error?: string;
      };
      if (!resp.ok) {
        toast.error(json.error || "Import thất bại.");
        return;
      }
      toast.success(`Đã nhập thành công ${json.importedCount} thẻ Flashcard!`);
      setImportOpen(false);
      setImportRows([]);
      router.refresh();
    } finally {
      setIsImporting(false);
    }
  }

  const validCount = importRows.filter((r) => r.valid).length;
  const errorCount = importRows.length - validCount;

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            Tổng cộng <strong>{cards.length}</strong> thẻ từ vựng trong bài học.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setImportRows([]);
                setImportOpen(true);
              }}
              className="min-h-10 bg-card"
            >
              <Upload className="mr-1.5 h-4 w-4" />
              Import Excel / CSV
            </Button>
            <Button
              type="button"
              onClick={openAdd}
              className="min-h-10 bg-indigo-600 text-white hover:bg-indigo-700"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Thêm thẻ mới
            </Button>
          </div>
        </div>
      )}

      {cards.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card py-12 text-center space-y-2">
          <p className="font-semibold text-foreground">
            Chưa có thẻ Flashcard nào
          </p>
          <p className="text-sm text-muted-foreground">
            Thêm thẻ thủ công hoặc nhập hàng loạt từ tệp CSV / Excel.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[130px]">Mặt trước</TableHead>
                <TableHead className="min-w-[120px]">Cách đọc</TableHead>
                <TableHead className="min-w-[110px]">Hán Việt</TableHead>
                <TableHead className="min-w-[150px]">Nghĩa</TableHead>
                <TableHead className="min-w-[200px]">Ví dụ</TableHead>
                <TableHead className="text-right min-w-[120px]">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cards.map((card) => (
                <TableRow key={card.id}>
                  <TableCell className="font-semibold text-foreground text-base">
                    {card.front_text}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {card.reading_text || "—"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground uppercase">
                    {card.han_viet || "—"}
                  </TableCell>
                  <TableCell className="text-foreground">
                    {card.back_meaning}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-[260px] truncate">
                    {card.example_sentence || "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => speak(card.reading_text || card.front_text)}
                        aria-label="Nghe phát âm TTS"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-emerald-500/15 hover:text-emerald-700"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(card)}
                            aria-label="Sửa thẻ"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground/80 hover:bg-muted hover:text-foreground"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(card)}
                            aria-label="Xóa thẻ"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground/80 hover:bg-rose-500/15 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Add / Edit Flashcard Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg bg-card">
          <DialogHeader>
            <DialogTitle>
              {editingCard ? "Chỉnh sửa thẻ Flashcard" : "Thêm thẻ Flashcard"}
            </DialogTitle>
            <DialogDescription>
              Ví dụ hỗ trợ cú pháp Furigana `[毎日](まいにち)`.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="fc-front">Từ vựng / Kanji *</Label>
                <Input
                  id="fc-front"
                  value={frontText}
                  onChange={(e) => setFrontText(e.target.value)}
                  placeholder="勉強"
                  className="min-h-10"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fc-reading">Cách đọc (Furigana)</Label>
                <Input
                  id="fc-reading"
                  value={readingText}
                  onChange={(e) => setReadingText(e.target.value)}
                  placeholder="べんきょう"
                  className="min-h-10"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="fc-hanviet">Âm Hán Việt</Label>
                <Input
                  id="fc-hanviet"
                  value={hanViet}
                  onChange={(e) => setHanViet(e.target.value)}
                  placeholder="MIỄN CƯỜNG"
                  className="min-h-10"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fc-meaning">Nghĩa *</Label>
                <Input
                  id="fc-meaning"
                  value={backMeaning}
                  onChange={(e) => setBackMeaning(e.target.value)}
                  placeholder="Học tập"
                  className="min-h-10"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="fc-ex">Câu ví dụ (hỗ trợ Furigana)</Label>
              <Input
                id="fc-ex"
                value={exampleSentence}
                onChange={(e) => setExampleSentence(e.target.value)}
                placeholder="[毎日](まいにち)[日本語](にほんご)を[勉強](べんきょう)します。"
                className="min-h-10"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="fc-ex-tr">Dịch nghĩa câu ví dụ</Label>
              <Input
                id="fc-ex-tr"
                value={exampleTranslation}
                onChange={(e) => setExampleTranslation(e.target.value)}
                placeholder="Mỗi ngày tôi đều học tiếng Nhật."
                className="min-h-10"
              />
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
                Lưu thẻ
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Bulk CSV / Excel Import Dialog */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[88vh] overflow-y-auto bg-card">
          <DialogHeader>
            <DialogTitle>Import Flashcard từ Excel / CSV</DialogTitle>
            <DialogDescription>
              Bước 1: Tải file mẫu → Bước 2: Tải file lên để kiểm tra lỗi từng
              dòng → Bước 3: Xác nhận nhập các dòng hợp lệ.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  downloadCsvTemplate(
                    "flashcard-template.csv",
                    FLASHCARD_TEMPLATE_CSV
                  )
                }
                className="min-h-10"
              >
                <Download className="mr-1.5 h-4 w-4" />
                Tải file mẫu CSV
              </Button>

              <input
                ref={fileRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                className="sr-only"
                onChange={handleFileSelected}
              />
              <Button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="min-h-10 bg-indigo-600 text-white hover:bg-indigo-700"
              >
                <Upload className="mr-1.5 h-4 w-4" />
                Chọn tệp CSV / Excel
              </Button>
            </div>

            {importRows.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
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
                        <TableHead className="w-16">Dòng</TableHead>
                        <TableHead>Mặt trước</TableHead>
                        <TableHead>Nghĩa</TableHead>
                        <TableHead>Trạng thái</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {importRows.map((row) => (
                        <TableRow
                          key={row.rowNumber}
                          className={
                            row.valid ? "bg-emerald-500/10" : "bg-rose-500/10"
                          }
                        >
                          <TableCell className="font-mono text-xs">
                            {row.rowNumber}
                          </TableCell>
                          <TableCell className="text-sm font-medium">
                            {String(row.raw.front_text ?? "")}
                          </TableCell>
                          <TableCell className="text-sm">
                            {String(row.raw.back_meaning ?? "")}
                          </TableCell>
                          <TableCell className="text-xs">
                            {row.valid ? (
                              <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                                Hợp lệ
                              </span>
                            ) : (
                              <span className="text-rose-700 dark:text-rose-300">
                                {row.errors.join("; ")}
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
              className="min-h-10"
            >
              Đóng
            </Button>
            <Button
              type="button"
              disabled={validCount === 0 || isImporting}
              onClick={() => void handleConfirmImport()}
              className="min-h-10 bg-emerald-600 text-white hover:bg-emerald-700"
            >
              {isImporting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Nhập {validCount} dòng hợp lệ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
