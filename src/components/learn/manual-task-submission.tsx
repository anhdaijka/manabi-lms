"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Loader2,
  Send,
  Trash2,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { submitManualTaskAction } from "@/lib/actions/manual-submissions";
import { parseEmbedUrl } from "@/lib/parsers/embed-url";
import { buildSubmissionMediaPath } from "@/lib/storage/paths";
import type { ManualSubmissionType } from "@/lib/schemas/contracts";
import {
  FuriganaProvider,
  FuriganaToggle,
} from "@/components/shared/furigana-provider";
import { RichFuriganaMarkdown } from "@/components/shared/rich-furigana-markdown";
import { EmbedPlayer } from "@/components/shared/embed-player";
import { AudioPlayer } from "@/components/shared/audio-player";
import { AudioRecorder } from "@/components/shared/audio-recorder";
import { FileUploader } from "@/components/shared/file-uploader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ManualTaskSubmissionProps {
  classroomId: string;
  lessonId: string;
  studentId: string;
  enableFurigana: boolean;
  backHref: string;
  assignment: {
    id: string;
    title: string;
    instructions: string | null;
    max_score: number;
    allowed_submission_types: ManualSubmissionType[];
    rubric_text?: string;
    sample_answer?: string;
  };
  dueAt: string | null;
  latestSubmission: {
    id: string;
    attempt_number: number;
    status: "in_progress" | "submitted" | "graded" | "redo_requested";
    score: number | null;
    teacher_feedback_text: string | null;
    teacher_feedback_audio_url: string | null;
    manual_payload: {
      text?: string;
      video_url?: string;
      video_embed_url?: string;
      audio_path?: string;
      audio_duration_sec?: number;
      image_paths?: string[];
    };
    signed_audio_url?: string | null;
    signed_image_urls?: string[];
  } | null;
}

export function ManualTaskSubmission({
  classroomId,
  lessonId,
  studentId,
  enableFurigana,
  backHref,
  assignment,
  dueAt,
  latestSubmission,
}: ManualTaskSubmissionProps) {
  const router = useRouter();
  const [uploadKey] = useState(
    () =>
      latestSubmission?.status === "redo_requested"
        ? `redo-${latestSubmission.id}-${latestSubmission.attempt_number + 1}`
        : (latestSubmission?.id ?? `draft-${assignment.id}`)
  );

  const allowed = new Set(assignment.allowed_submission_types);
  const canSubmit =
    !latestSubmission ||
    latestSubmission.status === "in_progress" ||
    latestSubmission.status === "redo_requested";

  // Pre-populate text & videoUrl on redo_requested so students can revise instead of retyping!
  const [text, setText] = useState(
    latestSubmission?.manual_payload.text ?? ""
  );
  const [videoUrl, setVideoUrl] = useState(
    latestSubmission?.manual_payload.video_url ?? ""
  );
  const [showVideoPreview, setShowVideoPreview] = useState(false);
  const [audioPath, setAudioPath] = useState<string>("");
  const [audioDuration, setAudioDuration] = useState<number | undefined>(
    undefined
  );
  const [imagePaths, setImagePaths] = useState<string[]>([]);
  const [zoomImgUrl, setZoomImgUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const parsedVideo = videoUrl.trim()
    ? parseEmbedUrl(videoUrl, "video")
    : null;

  const hasSubmittedContent = Boolean(
    latestSubmission &&
      (latestSubmission.manual_payload.text ||
        latestSubmission.manual_payload.video_url ||
        latestSubmission.signed_audio_url ||
        (latestSubmission.signed_image_urls &&
          latestSubmission.signed_image_urls.length > 0))
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await submitManualTaskAction({
        classroomId,
        lessonId,
        assignmentId: assignment.id,
        rawPayload: {
          text: allowed.has("text") ? text : undefined,
          video_url: allowed.has("video_url") ? videoUrl : undefined,
          audio_path: allowed.has("audio_record")
            ? audioPath || undefined
            : undefined,
          audio_duration_sec: audioDuration,
          image_paths: allowed.has("image_upload") ? imagePaths : undefined,
        },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Đã nộp bài thành công! Chờ giáo viên chấm điểm.");
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <FuriganaProvider enabled={enableFurigana}>
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href={backHref}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted"
              aria-label="Quay lại bài học"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">
                Bài tập Nói / Viết • Tối đa {assignment.max_score} điểm
              </p>
              <h1 className="truncate font-bold text-foreground">
                {assignment.title}
              </h1>
            </div>
          </div>
          <FuriganaToggle />
        </div>

        {/* Instructions & Rubric */}
        <Card className="bg-card border-border shadow-xs">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Đề bài &amp; Yêu cầu</CardTitle>
              {dueAt && (
                <Badge
                  variant="outline"
                  className="text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/30"
                >
                  Hạn nộp: {new Date(dueAt).toLocaleString("vi-VN")}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {assignment.instructions ? (
              <RichFuriganaMarkdown markdown={assignment.instructions} />
            ) : (
              <p className="text-sm text-muted-foreground">
                Hoàn thành bài làm và gửi theo các định dạng bên dưới.
              </p>
            )}
            {assignment.rubric_text && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs sm:text-sm text-amber-900 dark:text-amber-300">
                <p className="font-semibold mb-1">Tiêu chí chấm điểm:</p>
                <p className="whitespace-pre-wrap">{assignment.rubric_text}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Teacher Feedback Banner */}
        {latestSubmission &&
          (latestSubmission.status === "graded" ||
            latestSubmission.status === "redo_requested") && (
            <Card
              className={
                latestSubmission.status === "graded"
                  ? "border-emerald-500/40 bg-emerald-500/10"
                  : "border-amber-500/40 bg-amber-500/10"
              }
            >
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">
                    Phản hồi của Giáo viên (Lần nộp #
                    {latestSubmission.attempt_number})
                  </CardTitle>
                  <Badge
                    className={
                      latestSubmission.status === "graded"
                        ? "bg-emerald-600 text-white hover:bg-emerald-600"
                        : "bg-amber-500 text-white hover:bg-amber-500"
                    }
                  >
                    {latestSubmission.status === "graded"
                      ? `Đạt • ${latestSubmission.score ?? 0}/${assignment.max_score}`
                      : "Cần làm lại"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {latestSubmission.teacher_feedback_text && (
                  <p className="whitespace-pre-wrap text-foreground">
                    {latestSubmission.teacher_feedback_text}
                  </p>
                )}
                {latestSubmission.teacher_feedback_audio_url && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Audio sửa phát âm từ Giáo viên:
                    </p>
                    <AudioPlayer src={latestSubmission.teacher_feedback_audio_url} />
                  </div>
                )}
                {latestSubmission.status === "graded" &&
                  assignment.sample_answer && (
                    <div className="rounded-lg border border-emerald-500/30 bg-card p-3 space-y-1">
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        Bài mẫu tham khảo:
                      </p>
                      <RichFuriganaMarkdown markdown={assignment.sample_answer} />
                    </div>
                  )}
              </CardContent>
            </Card>
          )}

        {/* Submitted Waiting State */}
        {latestSubmission && latestSubmission.status === "submitted" && (
          <Card className="border-sky-500/30 bg-sky-500/10">
            <CardContent className="py-6 text-center space-y-2">
              <CheckCircle2 className="h-9 w-9 mx-auto text-sky-600" />
              <p className="font-semibold text-foreground">
                Đã nộp bài thành công (Lần #{latestSubmission.attempt_number})
              </p>
              <p className="text-sm text-muted-foreground">
                Bài làm của bạn đang chờ giáo viên chấm điểm và nhận xét.
              </p>
            </CardContent>
          </Card>
        )}

        {/* View Own Submitted Work (History / Reference) */}
        {latestSubmission &&
          latestSubmission.status !== "in_progress" &&
          hasSubmittedContent && (
            <Card className="bg-card border-border shadow-xs">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base text-foreground">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  {latestSubmission.status === "redo_requested"
                    ? `Bài đã nộp lần trước (#${latestSubmission.attempt_number})`
                    : `Bài bạn đã nộp (#${latestSubmission.attempt_number})`}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {latestSubmission.manual_payload.text && (
                  <div className="rounded-lg border border-border bg-muted/50 p-3 text-sm text-foreground whitespace-pre-wrap">
                    {latestSubmission.manual_payload.text}
                  </div>
                )}

                {latestSubmission.manual_payload.video_embed_url && (
                  <EmbedPlayer
                    embedUrl={latestSubmission.manual_payload.video_embed_url}
                    rawUrl={
                      latestSubmission.manual_payload.video_url ??
                      latestSubmission.manual_payload.video_embed_url
                    }
                    provider="video"
                  />
                )}

                {latestSubmission.signed_audio_url && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Bản ghi âm đã nộp:
                    </p>
                    <AudioPlayer src={latestSubmission.signed_audio_url} />
                  </div>
                )}

                {latestSubmission.signed_image_urls &&
                  latestSubmission.signed_image_urls.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-muted-foreground">
                        Ảnh đã nộp (bấm để phóng to):
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {latestSubmission.signed_image_urls.map((url, idx) => (
                          <button
                            key={url}
                            type="button"
                            onClick={() => setZoomImgUrl(url)}
                            className="overflow-hidden rounded-lg border border-border bg-muted/50 aspect-square hover:border-emerald-400"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={url}
                              alt={`Ảnh đã nộp ${idx + 1}`}
                              className="h-full w-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
              </CardContent>
            </Card>
          )}

        {/* Zoom Image Modal */}
        {zoomImgUrl && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
            onClick={() => setZoomImgUrl(null)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={zoomImgUrl}
              alt="Xem ảnh lớn"
              className="max-h-[90vh] max-w-[95vw] rounded-lg object-contain bg-card"
            />
          </div>
        )}

        {/* Submission Form */}
        {canSubmit && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Card className="bg-card border-border shadow-xs">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  {latestSubmission?.status === "redo_requested"
                    ? "Chỉnh sửa & nộp lại bài làm"
                    : "Nộp bài làm của bạn"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {allowed.has("text") && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="manual-text">Văn bản / Đoạn viết</Label>
                      <span className="text-xs text-muted-foreground/80">
                        {text.length} ký tự
                      </span>
                    </div>
                    <Textarea
                      id="manual-text"
                      rows={5}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="Nhập câu trả lời hoặc bài viết Sakubun của bạn..."
                    />
                  </div>
                )}

                {allowed.has("video_url") && (
                  <div className="space-y-2">
                    <Label htmlFor="manual-video">
                      Link Video (YouTube Unlisted, Google Drive, Loom)
                    </Label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Input
                        id="manual-video"
                        value={videoUrl}
                        onChange={(e) => {
                          setVideoUrl(e.target.value);
                          setShowVideoPreview(false);
                        }}
                        placeholder="https://youtu.be/... hoặc https://drive.google.com/file/d/..."
                        className="min-h-11 flex-1"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setShowVideoPreview(true)}
                        className="min-h-11 shrink-0"
                      >
                        <Video className="mr-1.5 h-4 w-4" />
                        Kiểm tra link
                      </Button>
                    </div>
                    {showVideoPreview &&
                      parsedVideo &&
                      (parsedVideo.ok ? (
                        <EmbedPlayer
                          embedUrl={parsedVideo.embedUrl}
                          rawUrl={parsedVideo.rawUrl}
                          provider={parsedVideo.provider}
                        />
                      ) : (
                        <p className="text-xs text-rose-600">
                          {parsedVideo.error}
                        </p>
                      ))}
                  </div>
                )}

                {allowed.has("audio_record") && (
                  <div className="space-y-2">
                    <Label>Ghi âm trực tiếp (tối đa 3 phút)</Label>
                    <AudioRecorder
                      bucket="submission-media"
                      maxSeconds={180}
                      buildPath={(f) =>
                        buildSubmissionMediaPath(
                          classroomId,
                          studentId,
                          uploadKey,
                          f
                        )
                      }
                      onUploaded={({ path, durationSec }) => {
                        setAudioPath(path);
                        setAudioDuration(durationSec);
                      }}
                      onReset={() => {
                        setAudioPath("");
                        setAudioDuration(undefined);
                      }}
                    />
                  </div>
                )}

                {allowed.has("image_upload") && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>
                        Ảnh chụp vở / bài viết (tối đa 5 ảnh, nén WebP)
                      </Label>
                      <span className="text-xs text-muted-foreground/80">
                        {imagePaths.length}/5 ảnh
                      </span>
                    </div>
                    {imagePaths.length < 5 && (
                      <FileUploader
                        bucket="submission-media"
                        kind="image"
                        label="Chụp / Chọn ảnh vở từ thư viện"
                        buildPath={(f) =>
                          buildSubmissionMediaPath(
                            classroomId,
                            studentId,
                            uploadKey,
                            f
                          )
                        }
                        onUploaded={({ path }) =>
                          setImagePaths((prev) => [...prev, path].slice(0, 5))
                        }
                      />
                    )}
                    {imagePaths.length > 0 && (
                      <div className="space-y-1.5">
                        {imagePaths.map((p, idx) => (
                          <div
                            key={p}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/50 pl-3 pr-1 py-1 text-xs"
                          >
                            <span className="truncate font-mono text-foreground/90">
                              Ảnh #{idx + 1}: {p.split("/").pop()}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setImagePaths((prev) =>
                                  prev.filter((item) => item !== p)
                                )
                              }
                              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground/80 hover:bg-rose-500/15 hover:text-rose-600"
                              aria-label="Xóa ảnh"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-12 bg-emerald-600 text-white hover:bg-emerald-700 text-base font-semibold"
                >
                  {isSubmitting ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="mr-2 h-4 w-4" />
                  )}
                  {latestSubmission?.status === "redo_requested"
                    ? "Nộp lại bài làm"
                    : "Nộp bài ngay"}
                </Button>
              </CardContent>
            </Card>
          </form>
        )}
      </div>
    </FuriganaProvider>
  );
}
