import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isTrustedStudyAudioEmbedUrl } from "@/lib/parsers/audio-embed-url";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ presets: [], migrationReady: true });
    }

    const { data, error } = await supabase
      .from("study_audio_presets")
      .select("id, title, provider, embed_url, mood_tag, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      // Zero-downtime fallback if Migration 011 has not been applied yet
      return NextResponse.json({ presets: [], migrationReady: false });
    }

    const safePresets = (data ?? []).filter((item) =>
      isTrustedStudyAudioEmbedUrl(item.embed_url)
    );

    return NextResponse.json({ presets: safePresets, migrationReady: true });
  } catch {
    return NextResponse.json({ presets: [], migrationReady: false });
  }
}
