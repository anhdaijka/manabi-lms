export const PRODUCTION_APP_HOST = "manabi-os.vercel.app";
export const PRODUCTION_APP_URL = `https://${PRODUCTION_APP_HOST}`;

export function isLocalHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

export function getClientAppOrigin(): string {
  if (typeof window !== "undefined" && isLocalHost(window.location.hostname)) {
    return window.location.origin;
  }
  return PRODUCTION_APP_URL;
}

export function getServerAppOrigin(requestUrl: string): string {
  try {
    const parsed = new URL(requestUrl);
    if (process.env.NODE_ENV === "development" || isLocalHost(parsed.hostname)) {
      return parsed.origin;
    }
  } catch {
    // Fallback to canonical production URL if requestUrl cannot be parsed.
  }
  return PRODUCTION_APP_URL;
}
