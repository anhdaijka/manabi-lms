import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { DAILY_GAME_XP_CAP } from "@/lib/constants/mascots";

const AwardXpPayloadSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("award"),
    source: z.enum([
      "lesson_complete",
      "submission",
      "pomodoro",
      "flashcards",
      "discussion",
      "daily_streak",
      "daily_quest",
      "minigame_defense",
      "minigame_boss",
      "minigame_link",
    ]),
    xpDelta: z.number().int().min(0).max(120),
    dedupeKey: z.string().trim().max(160).optional(),
    score: z.number().int().min(0).max(1000000).optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  }),
  z.object({
    action: z.literal("select_pet"),
    petId: z.enum(["mochi", "kitsune", "koro", "hoot", "bao", "sora"]),
  }),
]);

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({
        authenticated: false,
        xpTotal: 0,
        selectedPetId: "mochi",
        dailyGameXpUsed: 0,
        dailyGameXpCap: DAILY_GAME_XP_CAP,
        highScores: { defense: 0, boss: 0, link: 0 },
      });
    }

    const startOfUtcDay = new Date();
    startOfUtcDay.setUTCHours(0, 0, 0, 0);

    const [profileRes, eventsRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("xp_total, selected_pet_id")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("student_xp_events")
        .select("source, xp_delta, score, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(200),
    ]);

    // Graceful degradation if Migration 012 hasn't been applied yet
    if (profileRes.error || eventsRes.error) {
      return NextResponse.json({
        authenticated: true,
        migrationPending: true,
        xpTotal: 0,
        selectedPetId: "mochi",
        dailyGameXpUsed: 0,
        dailyGameXpCap: DAILY_GAME_XP_CAP,
        highScores: { defense: 0, boss: 0, link: 0 },
      });
    }

    const events = eventsRes.data ?? [];
    let dailyGameXpUsed = 0;
    const highScores = { defense: 0, boss: 0, link: 0 };

    for (const ev of events) {
      const evTime = new Date(ev.created_at).getTime();
      if (ev.source.startsWith("minigame_") && evTime >= startOfUtcDay.getTime()) {
        dailyGameXpUsed += ev.xp_delta;
      }
      if (ev.source === "minigame_defense" && ev.score > highScores.defense) {
        highScores.defense = ev.score;
      }
      if (ev.source === "minigame_boss" && ev.score > highScores.boss) {
        highScores.boss = ev.score;
      }
      if (ev.source === "minigame_link" && ev.score > highScores.link) {
        highScores.link = ev.score;
      }
    }

    return NextResponse.json({
      authenticated: true,
      migrationPending: false,
      xpTotal: profileRes.data?.xp_total ?? 0,
      selectedPetId: profileRes.data?.selected_pet_id ?? "mochi",
      dailyGameXpUsed,
      dailyGameXpCap: DAILY_GAME_XP_CAP,
      highScores,
    });
  } catch {
    return NextResponse.json(
      { authenticated: false, xpTotal: 0, selectedPetId: "mochi" },
      { status: 200 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json();
    const parsed = AwardXpPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Dữ liệu XP không hợp lệ." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: false, authenticated: false, error: "Chưa đăng nhập." },
        { status: 401 }
      );
    }

    if (parsed.data.action === "select_pet") {
      const { error } = await supabase
        .from("profiles")
        .update({ selected_pet_id: parsed.data.petId })
        .eq("id", user.id);

      if (error) {
        return NextResponse.json({
          ok: true,
          localOnly: true,
          selectedPetId: parsed.data.petId,
        });
      }

      return NextResponse.json({
        ok: true,
        selectedPetId: parsed.data.petId,
      });
    }

    const { data, error } = await supabase.rpc("award_student_xp", {
      p_source: parsed.data.source,
      p_xp_delta: parsed.data.xpDelta,
      p_dedupe_key: parsed.data.dedupeKey ?? null,
      p_score: parsed.data.score ?? 0,
      p_metadata: (parsed.data.metadata ?? {}) as unknown as import("@/types/database").Json,
    });

    if (error) {
      // Fallback safely if Migration 012 has not been applied yet
      return NextResponse.json({
        ok: true,
        localOnly: true,
        awardedXp: parsed.data.xpDelta,
      });
    }

    const row = Array.isArray(data) ? data[0] : data;
    return NextResponse.json({
      ok: true,
      awardedXp: row?.awarded_xp ?? 0,
      newXpTotal: row?.new_xp_total ?? 0,
      dailyGameXpUsed: row?.daily_game_xp_used ?? 0,
      capped: Boolean(row?.capped),
      duplicate: Boolean(row?.duplicate),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Không thể cập nhật XP lúc này." },
      { status: 500 }
    );
  }
}
