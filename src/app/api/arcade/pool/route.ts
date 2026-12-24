import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  extractVocabFromMarkdown,
  STARTER_PACK_ITEMS,
  TIER_MULTIPLIERS,
  type GameVocabItem,
  type KnowledgeTier,
} from "@/lib/games/curriculum-extractor";
import type { SubjectType } from "@/lib/schemas/contracts";

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Bạn cần đăng nhập để chơi Manabi Arcade." },
        { status: 401 }
      );
    }

    const filterLessonId = req.nextUrl.searchParams.get("lessonId");
    const filterClassroomId = req.nextUrl.searchParams.get("classroomId");

    // 1. Fetch active enrollments with courses
    const { data: enrollments } = await supabase
      .from("enrollments")
      .select(
        "classroom_id, classrooms ( id, name, course_id, courses ( id, title, subject_type ) )"
      )
      .eq("student_id", user.id)
      .eq("status", "active");

    const activeClasses = (enrollments ?? [])
      .map((e) => {
        const cls =
          e.classrooms && !Array.isArray(e.classrooms) ? e.classrooms : null;
        const course =
          cls?.courses && !Array.isArray(cls.courses) ? cls.courses : null;
        if (!cls || !course) return null;
        return {
          classroomId: cls.id,
          classroomName: cls.name,
          courseId: course.id,
          courseTitle: course.title,
          subjectType: course.subject_type as SubjectType,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .filter((x) => !filterClassroomId || x.classroomId === filterClassroomId);

    if (activeClasses.length === 0) {
      return NextResponse.json({
        ok: true,
        usingStarterPack: true,
        items: STARTER_PACK_ITEMS,
        classrooms: [],
        stats: {
          learnedCount: STARTER_PACK_ITEMS.filter(
            (i) => i.masteryTier === "learned"
          ).length,
          currentCount: STARTER_PACK_ITEMS.filter(
            (i) => i.masteryTier === "current"
          ).length,
          unchartedCount: STARTER_PACK_ITEMS.filter(
            (i) => i.masteryTier === "uncharted"
          ).length,
          classroomCount: 0,
        },
      });
    }

    const classroomIds = activeClasses.map((c) => c.classroomId);
    const courseIds = Array.from(new Set(activeClasses.map((c) => c.courseId)));

    // 2. Fetch lesson progress, modules/lessons, and module unlock rules in parallel
    const [progressRes, modulesRes, rulesRes] = await Promise.all([
      supabase
        .from("lesson_progress")
        .select("classroom_id, lesson_id, is_completed, last_accessed_at")
        .eq("student_id", user.id)
        .in("classroom_id", classroomIds),
      supabase
        .from("modules")
        .select(
          "id, course_id, sort_order, lessons ( id, title, sort_order )"
        )
        .in("course_id", courseIds)
        .order("sort_order", { ascending: true }),
      supabase
        .from("classroom_module_rules")
        .select("classroom_id, module_id, is_unlocked, unlock_at")
        .in("classroom_id", classroomIds),
    ]);

    const completedSet = new Set<string>();
    const accessedSet = new Set<string>();
    for (const p of progressRes.data ?? []) {
      const key = `${p.classroom_id}::${p.lesson_id}`;
      if (p.is_completed) completedSet.add(key);
      accessedSet.add(key);
    }

    const nowMs = Date.now();
    const unlockedRuleSet = new Set<string>();
    for (const r of rulesRes.data ?? []) {
      const byTime = r.unlock_at ? new Date(r.unlock_at).getTime() <= nowMs : false;
      if (r.is_unlocked || byTime) {
        unlockedRuleSet.add(`${r.classroom_id}::${r.module_id}`);
      }
    }

    // Build ordered lesson metadata with exact masteryTier (learned vs current vs uncharted!)
    interface LessonMeta {
      lessonId: string;
      lessonTitle: string;
      classroomId: string;
      subjectType: SubjectType;
      masteryTier: KnowledgeTier;
    }

    const lessonMetaMap = new Map<string, LessonMeta>();

    for (const cls of activeClasses) {
      const courseModules = (modulesRes.data ?? []).filter(
        (m) => m.course_id === cls.courseId
      );

      let foundFirstUncompleted = false;
      for (const mod of courseModules) {
        const isUnlocked = unlockedRuleSet.has(`${cls.classroomId}::${mod.id}`);
        if (!isUnlocked) continue;

        const lessons = (Array.isArray(mod.lessons) ? mod.lessons : [])
          .slice()
          .sort((a, b) => a.sort_order - b.sort_order);

        for (const les of lessons) {
          const key = `${cls.classroomId}::${les.id}`;
          let tier: KnowledgeTier;
          if (completedSet.has(key)) {
            tier = "learned";
          } else if (
            filterLessonId === les.id ||
            accessedSet.has(key) ||
            !foundFirstUncompleted
          ) {
            tier = "current";
            foundFirstUncompleted = true;
          } else {
            tier = "uncharted";
          }

          // If a specific lesson was requested, focus on it + learned lessons + 1 uncharted lesson
          if (!lessonMetaMap.has(les.id)) {
            lessonMetaMap.set(les.id, {
              lessonId: les.id,
              lessonTitle: les.title,
              classroomId: cls.classroomId,
              subjectType: cls.subjectType,
              masteryTier: tier,
            });
          }
        }
      }
    }

    const allLessonIds = Array.from(lessonMetaMap.keys());
    if (allLessonIds.length === 0) {
      return NextResponse.json({
        ok: true,
        usingStarterPack: true,
        items: STARTER_PACK_ITEMS,
        classrooms: activeClasses,
        stats: {
          learnedCount: STARTER_PACK_ITEMS.filter(
            (i) => i.masteryTier === "learned"
          ).length,
          currentCount: STARTER_PACK_ITEMS.filter(
            (i) => i.masteryTier === "current"
          ).length,
          unchartedCount: STARTER_PACK_ITEMS.filter(
            (i) => i.masteryTier === "uncharted"
          ).length,
          classroomCount: activeClasses.length,
        },
      });
    }

    // 3. Pull BOTH flashcards AND richtext markdown blocks across those lessons!
    const [decksRes, blocksRes] = await Promise.all([
      supabase
        .from("flashcard_decks")
        .select(
          "lesson_id, flashcards ( id, front_text, reading_text, back_meaning, han_viet )"
        )
        .in("lesson_id", allLessonIds),
      supabase
        .from("lesson_blocks")
        .select("lesson_id, content_json")
        .in("lesson_id", allLessonIds)
        .eq("type", "richtext"),
    ]);

    const extracted: GameVocabItem[] = [];
    const dedupeTerm = new Set<string>();

    // Flashcards first (highest fidelity!)
    for (const deck of decksRes.data ?? []) {
      const meta = lessonMetaMap.get(deck.lesson_id);
      if (!meta) continue;
      const cards = Array.isArray(deck.flashcards) ? deck.flashcards : [];
      for (const card of cards) {
        const term = card.front_text.trim();
        const meaning = card.back_meaning.trim();
        if (!term || !meaning) continue;
        const key = `${term.toLowerCase()}::${meta.masteryTier}`;
        if (dedupeTerm.has(key)) continue;
        dedupeTerm.add(key);

        extracted.push({
          id: `fc-${card.id}`,
          term,
          reading: (card.reading_text ?? "").trim() || term,
          meaning,
          hanViet: card.han_viet,
          subjectType: meta.subjectType,
          lessonId: meta.lessonId,
          lessonTitle: meta.lessonTitle,
          classroomId: meta.classroomId,
          masteryTier: meta.masteryTier,
          xpMultiplier: TIER_MULTIPLIERS[meta.masteryTier],
        });
      }
    }

    // Markdown vocabulary tables & furigana bullets second!
    for (const block of blocksRes.data ?? []) {
      const meta = lessonMetaMap.get(block.lesson_id);
      if (!meta) continue;
      const content =
        block.content_json &&
        typeof block.content_json === "object" &&
        !Array.isArray(block.content_json)
          ? (block.content_json as Record<string, unknown>)
          : {};
      const md = typeof content.markdown === "string" ? content.markdown : "";
      if (!md) continue;

      const mdItems = extractVocabFromMarkdown(md, meta);
      for (const item of mdItems) {
        const key = `${item.term.toLowerCase()}::${meta.masteryTier}`;
        if (dedupeTerm.has(key)) continue;
        dedupeTerm.add(key);
        extracted.push(item);
      }
    }

    // If a specific lesson was requested, prioritize its items first
    const orderedItems = filterLessonId
      ? [
          ...extracted.filter((i) => i.lessonId === filterLessonId),
          ...extracted.filter((i) => i.lessonId !== filterLessonId),
        ]
      : extracted;

    const usingStarterPack = orderedItems.length < 4;
    const finalItems = usingStarterPack
      ? [...orderedItems, ...STARTER_PACK_ITEMS]
      : orderedItems;

    return NextResponse.json({
      ok: true,
      usingStarterPack,
      items: finalItems.slice(0, 120),
      classrooms: activeClasses,
      stats: {
        learnedCount: finalItems.filter((i) => i.masteryTier === "learned")
          .length,
        currentCount: finalItems.filter((i) => i.masteryTier === "current")
          .length,
        unchartedCount: finalItems.filter((i) => i.masteryTier === "uncharted")
          .length,
        classroomCount: activeClasses.length,
      },
    });
  } catch {
    return NextResponse.json({
      ok: true,
      usingStarterPack: true,
      items: STARTER_PACK_ITEMS,
      classrooms: [],
      stats: {
        learnedCount: STARTER_PACK_ITEMS.filter(
          (i) => i.masteryTier === "learned"
        ).length,
        currentCount: STARTER_PACK_ITEMS.filter(
          (i) => i.masteryTier === "current"
        ).length,
        unchartedCount: STARTER_PACK_ITEMS.filter(
          (i) => i.masteryTier === "uncharted"
        ).length,
        classroomCount: 0,
      },
    });
  }
}
