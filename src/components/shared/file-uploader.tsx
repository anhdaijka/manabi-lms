"use client";

import { useRef, useState } from "react";
import { FileAudio, FileText, ImageIcon, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { uploadStorageFile } from "@/lib/storage/client";
import type { StorageBucket } from "@/lib/storage/paths";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FileUploaderProps {
  bucket: StorageBucket;
  buildPath: (fileName: string) => string;
  kind: "pdf" | "audio" | "image";
  label?: string;
  onUploaded: (result: {
    path: string;
    fileName: string;
    sizeBytes: number;
    contentType: string;
  }) => void;
  disabled?: boolean;
  capture?: "environment" | "user";
  className?: string;
}

const ACCEPT_BY_KIND = {
  pdf: "application/pdf,.pdf",
  audio: "audio/mpeg,audio/mp4,audio/webm,.mp3,.m4a,.webm",
  image: "image/webp,image/jpeg,image/png,.webp,.jpg,.jpeg,.png",
};

const ICON_BY_KIND = {
  pdf: FileText,
  audio: FileAudio,
  image: ImageIcon,
};

export function FileUploader({
  bucket,
  buildPath,
  kind,
  label,
  onUploaded,
  disabled,
  capture,
  className,
}: FileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const Icon = ICON_BY_KIND[kind];

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const targetName =
        kind === "image"
          ? `${file.name.replace(/\.[^.]+$/, "") || "image"}.webp`
          : file.name;
      const path = buildPath(targetName);
      const result = await uploadStorageFile({
        bucket,
        path,
        file,
        compressIfImage: kind === "image",
      });
      toast.success(`Đã tải lên ${file.name}`);
      onUploaded({
        path: result.path,
        fileName: file.name,
        sizeBytes: result.sizeBytes,
        contentType: result.contentType,
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Tải tệp lên thất bại."
      );
    } finally {
      setIsUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  return (
    <div className={cn("inline-flex items-center", className)}>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_BY_KIND[kind]}
        capture={capture}
        className="sr-only"
        onChange={handleFileChange}
        disabled={disabled || isUploading}
      />
      <Button
        type="button"
        variant="outline"
        disabled={disabled || isUploading}
        onClick={() => inputRef.current?.click()}
        className="min-h-11 gap-2"
      >
        {isUploading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Đang tải lên...
          </>
        ) : (
          <>
            <Icon className="h-4 w-4 text-muted-foreground" />
            <span>{label ?? `Chọn tệp ${kind.toUpperCase()}`}</span>
            <Upload className="h-3.5 w-3.5 text-muted-foreground/80" />
          </>
        )}
      </Button>
    </div>
  );
}
