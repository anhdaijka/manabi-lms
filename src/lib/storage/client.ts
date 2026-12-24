"use client";

import imageCompression from "browser-image-compression";
import { createClient } from "@/lib/supabase/client";
import { BUCKET_LIMITS, type StorageBucket } from "@/lib/storage/paths";

/**
 * Nén ảnh phía trình duyệt về WebP <= 300KB trước khi tải lên Supabase Storage.
 */
export async function compressImageToWebP(file: File): Promise<File> {
  const compressed = await imageCompression(file, {
    maxWidthOrHeight: 1600,
    fileType: "image/webp",
    maxSizeMB: 0.3,
    useWebWorker: true,
  });

  const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
  return new File([compressed], `${baseName}.webp`, {
    type: "image/webp",
  });
}

export async function uploadStorageFile({
  bucket,
  path,
  file,
  compressIfImage = true,
}: {
  bucket: StorageBucket;
  path: string;
  file: File;
  compressIfImage?: boolean;
}): Promise<{ path: string; sizeBytes: number; contentType: string }> {
  const limits = BUCKET_LIMITS[bucket];
  const isImage = file.type.startsWith("image/");

  const targetFile =
    isImage && compressIfImage ? await compressImageToWebP(file) : file;

  if (!limits.allowedMimes.includes(targetFile.type)) {
    throw new Error(
      `Định dạng tệp (${targetFile.type || "không xác định"}) không được hỗ trợ cho kho ${bucket}.`
    );
  }

  if (targetFile.size > limits.maxBytes) {
    const maxMb = Math.round(limits.maxBytes / (1024 * 1024));
    throw new Error(`Tệp vượt quá dung lượng tối đa ${maxMb}MB.`);
  }

  const supabase = createClient();
  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(path, targetFile, {
      contentType: targetFile.type,
      upsert: false,
    });

  if (error || !data) {
    throw new Error(error?.message || "Tải tệp lên thất bại.");
  }

  return {
    path: data.path,
    sizeBytes: targetFile.size,
    contentType: targetFile.type,
  };
}

export async function getClientSignedUrl(
  bucket: StorageBucket,
  path: string,
  expiresInSec = 3600
): Promise<string | null> {
  const supabase = createClient();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresInSec);

  if (error || !data) return null;
  return data.signedUrl;
}

export async function deleteStorageFile(
  bucket: StorageBucket,
  path: string
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) {
    throw new Error(error.message || "Không thể xóa tệp khỏi bộ nhớ.");
  }
}
