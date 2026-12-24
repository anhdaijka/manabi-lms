"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, RotateCcw, Square, Upload } from "lucide-react";
import { toast } from "sonner";
import { uploadStorageFile } from "@/lib/storage/client";
import type { StorageBucket } from "@/lib/storage/paths";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AudioRecorderProps {
  bucket: StorageBucket;
  buildPath: (fileName: string) => string;
  maxSeconds?: number;
  onUploaded: (result: {
    path: string;
    durationSec: number;
    contentType: string;
  }) => void;
  onReset?: () => void;
  existingPreviewUrl?: string | null;
  disabled?: boolean;
  className?: string;
}

function pickSupportedMimeType(): string {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return "";
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return "";
}

function mimeToExt(mime: string): string {
  if (mime.includes("mp4") || mime.includes("aac")) return "m4a";
  return "webm";
}

function cleanMime(mime: string): string {
  return mime.split(";")[0].trim() || "audio/webm";
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function AudioRecorder({
  bucket,
  buildPath,
  maxSeconds = 180,
  onUploaded,
  onReset,
  existingPreviewUrl,
  disabled,
  className,
}: AudioRecorderProps) {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);

  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedMime, setRecordedMime] = useState("audio/webm");
  const [previewUrl, setPreviewUrl] = useState<string | null>(
    existingPreviewUrl ?? null
  );
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedOk, setUploadedOk] = useState(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function stopRecording() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }

  async function startRecording() {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast.error("Trình duyệt không hỗ trợ ghi âm trực tiếp.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedMimeType();
      const options: MediaRecorderOptions = {
        audioBitsPerSecond: 32000,
        ...(mimeType ? { mimeType } : {}),
      };

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, options);
      } catch {
        // Fallback cho một số phiên bản iOS Safari không chấp nhận tùy chọn bitrate/mimeType kết hợp
        recorder = new MediaRecorder(stream);
      }
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      elapsedRef.current = 0;
      setElapsedSec(0);
      setUploadedOk(false);

      const finalMime = cleanMime(recorder.mimeType || mimeType || "audio/webm");
      setRecordedMime(finalMime);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: finalMime });
        setRecordedBlob(blob);
        const url = URL.createObjectURL(blob);
        setPreviewUrl((prev) => {
          if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
          return url;
        });
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
      };

      recorder.start(1000);
      setIsRecording(true);

      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSec(elapsedRef.current);
        if (elapsedRef.current >= maxSeconds) {
          stopRecording();
          toast.info(`Đã đạt giới hạn ghi âm ${formatTimer(maxSeconds)}.`);
        }
      }, 1000);
    } catch {
      toast.error(
        "Không truy cập được micro. Vui lòng cấp quyền micro trong trình duyệt."
      );
    }
  }

  async function handleUpload() {
    if (!recordedBlob) return;
    setIsUploading(true);
    try {
      const ext = mimeToExt(recordedMime);
      const file = new File([recordedBlob], `recording.${ext}`, {
        type: recordedMime,
      });
      const path = buildPath(file.name);
      const res = await uploadStorageFile({
        bucket,
        path,
        file,
        compressIfImage: false,
      });
      setUploadedOk(true);
      toast.success("Đã tải bản ghi âm lên!");
      onUploaded({
        path: res.path,
        durationSec: Math.max(1, elapsedSec),
        contentType: res.contentType,
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Tải bản ghi âm thất bại."
      );
    } finally {
      setIsUploading(false);
    }
  }

  function handleReset() {
    setRecordedBlob(null);
    setElapsedSec(0);
    setUploadedOk(false);
    setPreviewUrl((prev) => {
      if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return null;
    });
    onReset?.();
  }

  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-muted/50 p-4 space-y-3",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "h-2.5 w-2.5 rounded-full",
              isRecording ? "bg-rose-500 animate-pulse" : "bg-slate-300"
            )}
          />
          <span className="font-mono text-sm font-semibold text-foreground">
            {formatTimer(elapsedSec)} / {formatTimer(maxSeconds)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!isRecording && !recordedBlob && (
            <Button
              type="button"
              disabled={disabled}
              onClick={() => void startRecording()}
              className="min-h-11 bg-rose-600 text-white hover:bg-rose-700"
            >
              <Mic className="mr-2 h-4 w-4" />
              Bắt đầu ghi âm
            </Button>
          )}

          {isRecording && (
            <Button
              type="button"
              onClick={stopRecording}
              className="min-h-11 bg-slate-900 text-white hover:bg-slate-800"
            >
              <Square className="mr-2 h-4 w-4" />
              Dừng ghi
            </Button>
          )}

          {!isRecording && recordedBlob && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={handleReset}
                disabled={isUploading}
                className="min-h-11 bg-card"
              >
                <RotateCcw className="mr-1.5 h-4 w-4" />
                Ghi lại
              </Button>
              {!uploadedOk && (
                <Button
                  type="button"
                  disabled={disabled || isUploading}
                  onClick={() => void handleUpload()}
                  className="min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  {isUploading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="mr-2 h-4 w-4" />
                  )}
                  Dùng bản ghi này
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {previewUrl && (
        <audio controls playsInline src={previewUrl} className="w-full h-10" />
      )}

      {uploadedOk && (
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
          Đã đính kèm bản ghi âm thành công ✓
        </p>
      )}
    </div>
  );
}
