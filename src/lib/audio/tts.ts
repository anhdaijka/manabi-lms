import type { TtsLang } from "@/lib/schemas/contracts";

/**
 * Strips `[base](reading)` annotations so browser TTS reads natural base text.
 */
export function stripRubyMarkup(raw: string): string {
  return raw
    .replace(/\[([^\[\]]+)\]\(([^()]+)\)/g, "$1")
    .replace(/[`*_~]/g, "")
    .trim();
}

export function speakText(
  rawText: string,
  lang: TtsLang = "ja-JP",
  rate = 1
): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return false;
  }
  const clean = stripRubyMarkup(rawText);
  if (!clean) return false;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = lang;
    utterance.rate = Math.max(0.6, Math.min(1.4, rate));

    const voices = window.speechSynthesis.getVoices();
    const prefix = lang.split("-")[0].toLowerCase();
    const preferred =
      voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ??
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (preferred) {
      utterance.voice = preferred;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
