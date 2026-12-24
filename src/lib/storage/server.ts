import { createClient } from "@/lib/supabase/server";
import { isStoragePath, type StorageBucket } from "@/lib/storage/paths";

/**
 * Tạo Signed URL ngắn hạn phía Server cho tệp trong private bucket.
 * Nếu `pathOrUrl` đã là URL ngoài (`https://...`), trả nguyên URL đó.
 */
export async function resolveMediaUrl(
  bucket: StorageBucket,
  pathOrUrl: string | null | undefined,
  expiresInSec = 3600
): Promise<string | null> {
  if (!pathOrUrl) return null;
  if (!isStoragePath(pathOrUrl)) return pathOrUrl;

  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(pathOrUrl, expiresInSec);

  if (error || !data) return null;
  return data.signedUrl;
}
