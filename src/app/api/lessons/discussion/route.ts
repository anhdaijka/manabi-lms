import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const CreateMessageSchema = z.object({
  classroomId: z.string().uuid(),
  lessonId: z.string().uuid(),
  content: z
    .string()
    .trim()
    .min(1, "Nội dung tin nhắn không được để trống.")
    .max(2000, "Tin nhắn tối đa 2.000 ký tự."),
  parentId: z.string().uuid().optional().nullable(),
  mentionedUserIds: z.array(z.string().uuid()).max(10).optional().default([]),
});

const PatchMessageSchema = z.object({
  messageId: z.string().uuid(),
  classroomId: z.string().uuid(),
  action: z.enum(["pin", "unpin", "delete"]),
});

function isMissingMigration012(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "42883" ||
    error.code === "PGRST202" ||
    error.code === "PGRST205" ||
    Boolean(error.message?.includes("classroom_lesson_messages"))
  );
}

export async function GET(req: NextRequest) {
  try {
    const classroomId = req.nextUrl.searchParams.get("classroomId");
    const lessonId = req.nextUrl.searchParams.get("lessonId");

    if (!classroomId || !lessonId) {
      return NextResponse.json(
        { ok: false, error: "Thiếu classroomId hoặc lessonId." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Bạn cần đăng nhập để xem thảo luận lớp." },
        { status: 401 }
      );
    }

    const [teacherRes, adminRes, membersRes, messagesRes] = await Promise.all([
      supabase.rpc("is_classroom_teacher", { p_classroom_id: classroomId }),
      supabase.rpc("is_platform_admin"),
      supabase.rpc("get_classroom_mentionable_members", {
        p_classroom_id: classroomId,
      }),
      supabase
        .from("classroom_lesson_messages")
        .select(
          "id, classroom_id, lesson_id, author_id, author_role, parent_id, content, mentioned_user_ids, is_pinned, is_deleted, created_at"
        )
        .eq("classroom_id", classroomId)
        .eq("lesson_id", lessonId)
        .order("created_at", { ascending: true })
        .limit(200),
    ]);

    if (
      isMissingMigration012(messagesRes.error) ||
      isMissingMigration012(membersRes.error)
    ) {
      return NextResponse.json({
        ok: true,
        migrationPending: true,
        currentUserId: user.id,
        isTeacher: Boolean(teacherRes.data === true || adminRes.data === true),
        members: [],
        messages: [],
      });
    }

    if (messagesRes.error) {
      return NextResponse.json(
        {
          ok: false,
          error: "Bạn không có quyền truy cập khu vực thảo luận của lớp này.",
        },
        { status: 403 }
      );
    }

    const members = (membersRes.data ?? []).map((m) => ({
      userId: m.user_id,
      displayName: m.display_name,
      role: m.role === "teacher" ? ("teacher" as const) : ("student" as const),
    }));

    const memberNameMap = new Map<string, string>();
    for (const m of members) {
      memberNameMap.set(m.userId, m.displayName);
    }

    const messages = (messagesRes.data ?? []).map((msg) => ({
      id: msg.id,
      classroomId: msg.classroom_id,
      lessonId: msg.lesson_id,
      authorId: msg.author_id,
      authorName:
        memberNameMap.get(msg.author_id) ??
        (msg.author_role === "teacher" ? "Giáo viên" : "Học viên"),
      authorRole:
        msg.author_role === "teacher"
          ? ("teacher" as const)
          : ("student" as const),
      parentId: msg.parent_id,
      content: msg.is_deleted ? "" : msg.content,
      mentionedUserIds: msg.mentioned_user_ids ?? [],
      isPinned: msg.is_pinned,
      isDeleted: msg.is_deleted,
      createdAt: msg.created_at,
    }));

    return NextResponse.json({
      ok: true,
      migrationPending: false,
      currentUserId: user.id,
      isTeacher: Boolean(teacherRes.data === true || adminRes.data === true),
      members,
      messages,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Không thể tải dữ liệu thảo luận lúc này." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Bạn cần đăng nhập để gửi tin nhắn." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as unknown;
    const parsed = CreateMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? "Dữ liệu tin nhắn không hợp lệ.",
        },
        { status: 400 }
      );
    }

    // Derive authoritative role server-side so students can NEVER spoof teacher badge
    const [teacherRes, adminRes] = await Promise.all([
      supabase.rpc("is_classroom_teacher", {
        p_classroom_id: parsed.data.classroomId,
      }),
      supabase.rpc("is_platform_admin"),
    ]);

    const authorRole =
      teacherRes.data === true || adminRes.data === true
        ? "teacher"
        : "student";

    const { data: inserted, error } = await supabase
      .from("classroom_lesson_messages")
      .insert({
        classroom_id: parsed.data.classroomId,
        lesson_id: parsed.data.lessonId,
        author_id: user.id,
        author_role: authorRole,
        parent_id: parsed.data.parentId ?? null,
        content: parsed.data.content,
        mentioned_user_ids: parsed.data.mentionedUserIds,
      })
      .select(
        "id, classroom_id, lesson_id, author_id, author_role, parent_id, content, mentioned_user_ids, is_pinned, is_deleted, created_at"
      )
      .single();

    if (error) {
      if (isMissingMigration012(error)) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Vui lòng chạy SQL Migration 012 trên Supabase để kích hoạt Thảo luận lớp học.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        {
          ok: false,
          error: "Không thể gửi tin nhắn. Kiểm tra quyền thành viên lớp học.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: {
        id: inserted.id,
        classroomId: inserted.classroom_id,
        lessonId: inserted.lesson_id,
        authorId: inserted.author_id,
        authorRole: inserted.author_role as "teacher" | "student",
        parentId: inserted.parent_id,
        content: inserted.content,
        mentionedUserIds: inserted.mentioned_user_ids ?? [],
        isPinned: inserted.is_pinned,
        isDeleted: inserted.is_deleted,
        createdAt: inserted.created_at,
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Lỗi máy chủ khi gửi tin nhắn." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Bạn cần đăng nhập trước." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as unknown;
    const parsed = PatchMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Yêu cầu không hợp lệ." },
        { status: 400 }
      );
    }

    const [teacherRes, adminRes] = await Promise.all([
      supabase.rpc("is_classroom_teacher", {
        p_classroom_id: parsed.data.classroomId,
      }),
      supabase.rpc("is_platform_admin"),
    ]);

    const isTeacher = teacherRes.data === true || adminRes.data === true;

    if (parsed.data.action === "pin" || parsed.data.action === "unpin") {
      if (!isTeacher) {
        return NextResponse.json(
          { ok: false, error: "Chỉ Giáo viên mới có thể ghim tin nhắn." },
          { status: 403 }
        );
      }

      const { error } = await supabase
        .from("classroom_lesson_messages")
        .update({ is_pinned: parsed.data.action === "pin" })
        .eq("id", parsed.data.messageId)
        .eq("classroom_id", parsed.data.classroomId);

      if (error) {
        return NextResponse.json(
          { ok: false, error: "Không thể cập nhật trạng thái ghim." },
          { status: 400 }
        );
      }

      return NextResponse.json({ ok: true });
    }

    // Soft-delete (own message OR classroom teacher)
    const { data: existing } = await supabase
      .from("classroom_lesson_messages")
      .select("author_id")
      .eq("id", parsed.data.messageId)
      .eq("classroom_id", parsed.data.classroomId)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json(
        { ok: false, error: "Không tìm thấy tin nhắn." },
        { status: 404 }
      );
    }

    if (!isTeacher && existing.author_id !== user.id) {
      return NextResponse.json(
        { ok: false, error: "Bạn chỉ có thể thu hồi tin nhắn của chính mình." },
        { status: 403 }
      );
    }

    const { error } = await supabase
      .from("classroom_lesson_messages")
      .update({ is_deleted: true, is_pinned: false })
      .eq("id", parsed.data.messageId)
      .eq("classroom_id", parsed.data.classroomId);

    if (error) {
      return NextResponse.json(
        { ok: false, error: "Không thể thu hồi tin nhắn." },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Lỗi máy chủ khi xử lý tin nhắn." },
      { status: 500 }
    );
  }
}
