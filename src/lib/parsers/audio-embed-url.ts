import type { StudyAudioProvider } from "@/lib/schemas/contracts";

export interface ParsedStudyAudioUrl {
  provider: StudyAudioProvider;
  sourceUrl: string;
  embedUrl: string;
}

const YOUTUBE_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const YOUTUBE_LIST_ID_RE = /^[a-zA-Z0-9_-]{10,64}$/;
const SPOTIFY_PATH_RE = /^\/(?:intl-[a-z]{2}\/)?(?:embed\/)?(track|playlist|album|episode)\/([a-zA-Z0-9]{22})(?:\/.*)?$/;

/**
 * Strict HTTPS allowlist parser for Admin-curated study audio embeds.
 * Accepts only official YouTube, Spotify, and SoundCloud URLs and normalizes
 * them into safe, sandbox-friendly iframe embed URLs.
 */
export function parseStudyAudioUrl(
  rawInput: string
): { ok: true; data: ParsedStudyAudioUrl } | { ok: false; error: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: "Vui lòng nhập đường dẫn nhạc." };
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: "Đường dẫn không đúng định dạng URL (cần bắt đầu bằng https://).",
    };
  }

  if (url.protocol !== "https:") {
    return {
      ok: false,
      error: "Chỉ chấp nhận đường dẫn HTTPS an toàn từ YouTube, Spotify hoặc SoundCloud.",
    };
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");

  // 1. YouTube & YouTube Music
  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "music.youtube.com" ||
    host === "youtube-nocookie.com" ||
    host === "youtu.be"
  ) {
    let videoId: string | null = null;
    const listId = url.searchParams.get("list");

    if (host === "youtu.be") {
      const seg = url.pathname.split("/").filter(Boolean)[0] ?? "";
      if (YOUTUBE_VIDEO_ID_RE.test(seg)) videoId = seg;
    } else if (url.pathname === "/watch") {
      const v = url.searchParams.get("v") ?? "";
      if (YOUTUBE_VIDEO_ID_RE.test(v)) videoId = v;
    } else if (
      url.pathname.startsWith("/embed/") ||
      url.pathname.startsWith("/live/") ||
      url.pathname.startsWith("/shorts/")
    ) {
      const seg = url.pathname.split("/").filter(Boolean)[1] ?? "";
      if (YOUTUBE_VIDEO_ID_RE.test(seg)) videoId = seg;
    }

    if (videoId) {
      const params = new URLSearchParams({
        rel: "0",
        modestbranding: "1",
      });
      if (listId && YOUTUBE_LIST_ID_RE.test(listId)) {
        params.set("list", listId);
      }
      return {
        ok: true,
        data: {
          provider: "youtube",
          sourceUrl: url.toString(),
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`,
        },
      };
    }

    if (listId && YOUTUBE_LIST_ID_RE.test(listId)) {
      return {
        ok: true,
        data: {
          provider: "youtube",
          sourceUrl: url.toString(),
          embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(listId)}`,
        },
      };
    }

    return {
      ok: false,
      error: "Không nhận diện được ID video hoặc playlist YouTube hợp lệ.",
    };
  }

  // 2. Spotify
  if (host === "open.spotify.com") {
    const match = url.pathname.match(SPOTIFY_PATH_RE);
    if (!match) {
      return {
        ok: false,
        error:
          "Vui lòng dán link bài hát, album hoặc playlist hợp lệ từ open.spotify.com.",
      };
    }
    const [, kind, id] = match;
    return {
      ok: true,
      data: {
        provider: "spotify",
        sourceUrl: `https://open.spotify.com/${kind}/${id}`,
        embedUrl: `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator&theme=0`,
      },
    };
  }

  // 3. SoundCloud
  if (host === "soundcloud.com" || host === "m.soundcloud.com") {
    const cleanPath = url.pathname.replace(/\/+$/, "");
    const segments = cleanPath.split("/").filter(Boolean);
    if (segments.length < 2) {
      return {
        ok: false,
        error:
          "Vui lòng dán link cụ thể tới track hoặc playlist trên soundcloud.com.",
      };
    }
    const canonicalSource = `https://soundcloud.com${cleanPath}`;
    const embedParams = new URLSearchParams({
      url: canonicalSource,
      color: "#059669",
      auto_play: "false",
      hide_related: "true",
      show_comments: "false",
      show_user: "true",
      show_reposts: "false",
      show_teaser: "false",
    });
    return {
      ok: true,
      data: {
        provider: "soundcloud",
        sourceUrl: canonicalSource,
        embedUrl: `https://w.soundcloud.com/player/?${embedParams.toString()}`,
      },
    };
  }

  return {
    ok: false,
    error:
      "Nền tảng chưa được hỗ trợ. Chỉ chấp nhận liên kết từ YouTube, Spotify hoặc SoundCloud.",
  };
}

export function isTrustedStudyAudioEmbedUrl(urlStr: string): boolean {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    return (
      host === "www.youtube-nocookie.com" ||
      host === "open.spotify.com" ||
      host === "w.soundcloud.com"
    );
  } catch {
    return false;
  }
}

export const STUDY_AUDIO_MOOD_TAGS = [
  "Chill Lo-fi",
  "Piano nhẹ",
  "Mưa đêm",
  "Tập trung sâu",
  "Giáng Sinh",
  "Tết",
  "Halloween",
  "Trung Thu",
  "Mùa Xuân",
  "Mùa Thu",
] as const;
