export type SlideProvider = "canva" | "google_slides" | "powerpoint";
export type VideoProvider = "youtube" | "vimeo" | "google_drive" | "loom";
export type EmbedProvider = SlideProvider | VideoProvider;

export type ParseEmbedResult =
  | {
      ok: true;
      rawUrl: string;
      embedUrl: string;
      provider: EmbedProvider;
      kind: "slide" | "video";
    }
  | { ok: false; error: string };

const PROVIDER_LABELS: Record<EmbedProvider, string> = {
  canva: "Canva",
  google_slides: "Google Slides",
  powerpoint: "PowerPoint Online",
  youtube: "YouTube",
  vimeo: "Vimeo",
  google_drive: "Google Drive",
  loom: "Loom",
};

export function getEmbedProviderLabel(provider: EmbedProvider | string): string {
  return PROVIDER_LABELS[provider as EmbedProvider] ?? "Embed";
}

function validateKind(
  result: { rawUrl: string; embedUrl: string; provider: EmbedProvider; kind: "slide" | "video" },
  expectedKind?: "slide" | "video"
): ParseEmbedResult {
  if (expectedKind === "slide" && result.kind !== "slide") {
    return {
      ok: false,
      error:
        "Link này là video. Vui lòng dán link Slide (Canva, Google Slides, hoặc PowerPoint Online).",
    };
  }
  if (expectedKind === "video" && result.kind !== "video") {
    return {
      ok: false,
      error:
        "Link này là Slide. Vui lòng dán link Video (YouTube, Vimeo, Google Drive, hoặc Loom).",
    };
  }
  return { ok: true, ...result };
}

/**
 * Kiểm tra whitelist domain và chuyển đổi link chia sẻ thông thường sang link iframe embed chuẩn.
 */
export function parseEmbedUrl(
  rawUrl: string,
  expectedKind?: "slide" | "video"
): ParseEmbedResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, error: "Vui lòng nhập đường dẫn URL." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: "Đường dẫn không hợp lệ. Vui lòng nhập URL đầy đủ bắt đầu bằng https://",
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      ok: false,
      error: "Chỉ chấp nhận đường dẫn bảo mật HTTPS (https://).",
    };
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;

  // 1. Canva
  if (host === "canva.com" || host === "www.canva.com") {
    const match = path.match(/\/design\/([A-Za-z0-9_-]+)/);
    if (!match) {
      return {
        ok: false,
        error: "Link Canva chưa đúng định dạng (/design/{id}/view).",
      };
    }
    return validateKind(
      {
        rawUrl: trimmed,
        embedUrl: `https://www.canva.com/design/${match[1]}/view?embed`,
        provider: "canva",
        kind: "slide",
      },
      expectedKind
    );
  }

  // 2. Google Slides
  if (host === "docs.google.com") {
    const match = path.match(/\/presentation\/d\/([A-Za-z0-9_-]+)/);
    if (!match) {
      return {
        ok: false,
        error: "Chỉ hỗ trợ Google Slides (/presentation/d/{id}/...) từ docs.google.com.",
      };
    }
    return validateKind(
      {
        rawUrl: trimmed,
        embedUrl: `https://docs.google.com/presentation/d/${match[1]}/embed?start=false&loop=false`,
        provider: "google_slides",
        kind: "slide",
      },
      expectedKind
    );
  }

  // 3. PowerPoint Online (OneDrive / SharePoint)
  if (
    host === "onedrive.live.com" ||
    host.endsWith(".sharepoint.com")
  ) {
    const isEmbed =
      path.toLowerCase().includes("/embed") ||
      parsed.searchParams.get("action")?.toLowerCase() === "embedview";
    if (!isEmbed) {
      return {
        ok: false,
        error:
          "Vui lòng dùng link Embed của PowerPoint Online (chứa /embed hoặc action=embedview).",
      };
    }
    return validateKind(
      {
        rawUrl: trimmed,
        embedUrl: parsed.toString(),
        provider: "powerpoint",
        kind: "slide",
      },
      expectedKind
    );
  }

  // 4. YouTube (watch, shorts, embed, youtu.be)
  if (
    host === "youtube.com" ||
    host === "www.youtube.com" ||
    host === "m.youtube.com" ||
    host === "www.youtube-nocookie.com"
  ) {
    let videoId = parsed.searchParams.get("v");
    if (!videoId) {
      const m = path.match(/\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{6,})/);
      videoId = m?.[1] ?? null;
    }
    if (!videoId) {
      return { ok: false, error: "Không tìm thấy ID video YouTube hợp lệ." };
    }
    return validateKind(
      {
        rawUrl: trimmed,
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
        provider: "youtube",
        kind: "video",
      },
      expectedKind
    );
  }

  if (host === "youtu.be") {
    const videoId = path.replace(/^\/+/, "").split("/")[0];
    if (!videoId || !/^[A-Za-z0-9_-]{6,}$/.test(videoId)) {
      return { ok: false, error: "Link youtu.be không hợp lệ." };
    }
    return validateKind(
      {
        rawUrl: trimmed,
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
        provider: "youtube",
        kind: "video",
      },
      expectedKind
    );
  }

  // 5. Vimeo
  if (host === "vimeo.com" || host === "www.vimeo.com" || host === "player.vimeo.com") {
    const match = path.match(/\/(?:video\/)?(\d+)/);
    if (!match) {
      return { ok: false, error: "Không tìm thấy ID video Vimeo hợp lệ." };
    }
    return validateKind(
      {
        rawUrl: trimmed,
        embedUrl: `https://player.vimeo.com/video/${match[1]}`,
        provider: "vimeo",
        kind: "video",
      },
      expectedKind
    );
  }

  // 6. Google Drive
  if (host === "drive.google.com") {
    const match = path.match(/\/file\/d\/([A-Za-z0-9_-]+)/);
    if (!match) {
      return {
        ok: false,
        error: "Link Google Drive phải có dạng https://drive.google.com/file/d/{id}/view.",
      };
    }
    return validateKind(
      {
        rawUrl: trimmed,
        embedUrl: `https://drive.google.com/file/d/${match[1]}/preview`,
        provider: "google_drive",
        kind: "video",
      },
      expectedKind
    );
  }

  // 7. Loom
  if (host === "loom.com" || host === "www.loom.com") {
    const match = path.match(/\/(?:share|embed)\/([A-Za-z0-9]+)/);
    if (!match) {
      return { ok: false, error: "Link Loom không hợp lệ (/share/{id})." };
    }
    return validateKind(
      {
        rawUrl: trimmed,
        embedUrl: `https://www.loom.com/embed/${match[1]}`,
        provider: "loom",
        kind: "video",
      },
      expectedKind
    );
  }

  return {
    ok: false,
    error:
      "Tên miền không nằm trong danh sách cho phép. Hỗ trợ: Canva, Google Slides, PowerPoint Online, YouTube, Vimeo, Google Drive, Loom.",
  };
}
