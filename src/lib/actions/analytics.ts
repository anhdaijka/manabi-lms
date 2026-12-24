"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/workspaces";

export async function resolveBookmarkAction({
  classroomId,
  bookmarkId,
  isResolved,
}: {
  classroomId: string;
  bookmarkId: string;
  isResolved: boolean;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { error } = await supabase
    .from("student_bookmarks")
    .update({ is_resolved: isResolved })
    .eq("id", bookmarkId)
    .eq("classroom_id", classroomId);

  if (error) {
    return { ok: false, error: "Không thể cập nhật trạng thái giải đáp." };
  }

  revalidatePath("/studio");
  revalidatePath(`/studio/classrooms/${classroomId}/analytics`);
  return { ok: true, data: undefined };
}
