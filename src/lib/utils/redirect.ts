/**
 * Đảm bảo đường dẫn redirect nội bộ an toàn (tránh open redirect).
 * Chỉ cho phép path tương đối bắt đầu bằng `/` và không bắt đầu bằng `//`.
 */
export function sanitizeRedirectPath(
  raw: string | null | undefined,
  fallback = "/learn"
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return fallback;
  }
  // Tránh vòng lặp redirect quay lại login/register
  if (trimmed.startsWith("/login") || trimmed.startsWith("/register")) {
    return fallback;
  }
  return trimmed;
}
