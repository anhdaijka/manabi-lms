"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Image from "next/image";
import {
  AlertTriangle,
  AtSign,
  CornerUpLeft,
  Loader2,
  MessageSquare,
  Pin,
  PinOff,
  RefreshCw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { PIXEL_ART_ASSETS } from "@/lib/constants/mascots";
import { useStudyAtmosphere } from "@/components/atmosphere/study-atmosphere-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface DiscussionMember {
  userId: string;
  displayName: string;
  role: "teacher" | "student";
}

export interface DiscussionMessage {
  id: string;
  classroomId: string;
  lessonId: string;
  authorId: string;
  authorName: string;
  authorRole: "teacher" | "student";
  parentId: string | null;
  content: string;
  mentionedUserIds: string[];
  isPinned: boolean;
  isDeleted: boolean;
  createdAt: string;
}

interface LessonDiscussionPanelProps {
  classroomId: string;
  lessonId: string;
  lessonTitle?: string;
  compact?: boolean;
}

function formatMessageTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

/**
 * Safely renders `@Display Name` mentions as highlighted React chips with ZERO dangerouslySetInnerHTML.
 */
function renderSafeMentions(
  content: string,
  members: DiscussionMember[]
): ReactNode {
  if (!content.includes("@") || members.length === 0) {
    return content;
  }

  // Sort longer names first to avoid partial prefix matching
  const sortedNames = members
    .map((m) => m.displayName.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  if (sortedNames.length === 0) return content;

  const escaped = sortedNames.map((n) =>
    n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  );
  const regex = new RegExp(`(@(?:${escaped.join("|")}))`, "g");
  const parts = content.split(regex);

  return parts.map((part, idx) => {
    if (part.startsWith("@") && sortedNames.includes(part.slice(1))) {
      return (
        <span
          key={idx}
          className="inline-block rounded bg-primary/15 px-1 py-0.5 font-semibold text-primary"
        >
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function LessonDiscussionPanel({
  classroomId,
  lessonId,
  lessonTitle,
  compact = false,
}: LessonDiscussionPanelProps) {
  const { awardXp } = useStudyAtmosphere();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [migrationPending, setMigrationPending] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [isTeacher, setIsTeacher] = useState(false);
  const [members, setMembers] = useState<DiscussionMember[]>([]);
  const [messages, setMessages] = useState<DiscussionMessage[]>([]);

  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<DiscussionMessage | null>(null);
  const [mentionedIds, setMentionedIds] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  // @mention popover state
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartPos, setMentionStartPos] = useState<number>(0);
  const [mentionActiveIdx, setMentionActiveIdx] = useState(0);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const msgRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const memberNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) {
      map.set(m.userId, m.displayName);
    }
    return map;
  }, [members]);

  const fetchDiscussion = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      try {
        const res = await fetch(
          `/api/lessons/discussion?classroomId=${encodeURIComponent(classroomId)}&lessonId=${encodeURIComponent(lessonId)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          ok: boolean;
          migrationPending?: boolean;
          currentUserId?: string;
          isTeacher?: boolean;
          members?: DiscussionMember[];
          messages?: DiscussionMessage[];
        };
        if (json.ok) {
          setMigrationPending(Boolean(json.migrationPending));
          setCurrentUserId(json.currentUserId ?? "");
          setIsTeacher(Boolean(json.isTeacher));
          setMembers(json.members ?? []);
          setMessages(json.messages ?? []);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [classroomId, lessonId]
  );

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      try {
        const res = await fetch(
          `/api/lessons/discussion?classroomId=${encodeURIComponent(classroomId)}&lessonId=${encodeURIComponent(lessonId)}`,
          { cache: "no-store" }
        );
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as {
          ok: boolean;
          migrationPending?: boolean;
          currentUserId?: string;
          isTeacher?: boolean;
          members?: DiscussionMember[];
          messages?: DiscussionMessage[];
        };
        if (json.ok && !cancelled) {
          setMigrationPending(Boolean(json.migrationPending));
          setCurrentUserId(json.currentUserId ?? "");
          setIsTeacher(Boolean(json.isTeacher));
          setMembers(json.members ?? []);
          setMessages(json.messages ?? []);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [classroomId, lessonId]);

  // Live Supabase Realtime sync for this classroom + lesson
  useEffect(() => {
    if (migrationPending || !classroomId || !lessonId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`lesson-chat-${classroomId}-${lessonId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "classroom_lesson_messages",
          filter: `lesson_id=eq.${lessonId}`,
        },
        (payload) => {
          const row = payload.new as
            | {
                id?: string;
                classroom_id?: string;
                lesson_id?: string;
                author_id?: string;
                author_role?: string;
                parent_id?: string | null;
                content?: string;
                mentioned_user_ids?: string[];
                is_pinned?: boolean;
                is_deleted?: boolean;
                created_at?: string;
              }
            | undefined;

          if (!row?.id || row.classroom_id !== classroomId) return;

          const normalized: DiscussionMessage = {
            id: row.id,
            classroomId: row.classroom_id,
            lessonId: row.lesson_id ?? lessonId,
            authorId: row.author_id ?? "",
            authorName:
              memberNameMap.get(row.author_id ?? "") ??
              (row.author_role === "teacher" ? "Giáo viên" : "Học viên"),
            authorRole: row.author_role === "teacher" ? "teacher" : "student",
            parentId: row.parent_id ?? null,
            content: row.is_deleted ? "" : (row.content ?? ""),
            mentionedUserIds: Array.isArray(row.mentioned_user_ids)
              ? row.mentioned_user_ids
              : [],
            isPinned: Boolean(row.is_pinned),
            isDeleted: Boolean(row.is_deleted),
            createdAt: row.created_at ?? new Date().toISOString(),
          };

          setMessages((prev) => {
            const exists = prev.some((m) => m.id === normalized.id);
            if (exists) {
              return prev.map((m) =>
                m.id === normalized.id ? { ...m, ...normalized } : m
              );
            }
            return [...prev, normalized];
          });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [classroomId, lessonId, migrationPending, memberNameMap]);

  const mentionSuggestions = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return members
      .filter((m) => m.displayName.toLowerCase().includes(q))
      .slice(0, 6);
  }, [members, mentionQuery]);

  const pinnedMessages = useMemo(
    () => messages.filter((m) => m.isPinned && !m.isDeleted),
    [messages]
  );

  const messageById = useMemo(() => {
    const map = new Map<string, DiscussionMessage>();
    for (const m of messages) map.set(m.id, m);
    return map;
  }, [messages]);

  function jumpToMessage(id: string) {
    const el = msgRefs.current[id];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightedId(id);
      window.setTimeout(() => setHighlightedId(null), 1600);
    }
  }

  function handleDraftChange(val: string, cursorPos: number) {
    setDraft(val);
    const beforeCursor = val.slice(0, cursorPos);
    const match = beforeCursor.match(/(?:^|\s)@([^\s@]{0,24})$/);
    if (match) {
      setMentionQuery(match[1]);
      setMentionStartPos(cursorPos - match[1].length - 1);
      setMentionActiveIdx(0);
    } else {
      setMentionQuery(null);
    }
  }

  function insertMention(member: DiscussionMember) {
    const before = draft.slice(0, mentionStartPos);
    const cursorPos = inputRef.current?.selectionStart ?? draft.length;
    const after = draft.slice(cursorPos);
    const inserted = `@${member.displayName} `;
    const nextVal = `${before}${inserted}${after}`;
    setDraft(nextVal);
    setMentionedIds((prev) =>
      prev.includes(member.userId) ? prev : [...prev, member.userId]
    );
    setMentionQuery(null);
    window.requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el) {
        const pos = before.length + inserted.length;
        el.focus();
        el.setSelectionRange(pos, pos);
      }
    });
  }

  async function handleSend() {
    const text = draft.trim();
    if (!text || sending) return;

    setSending(true);
    try {
      const res = await fetch("/api/lessons/discussion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classroomId,
          lessonId,
          content: text,
          parentId: replyTo?.id ?? null,
          mentionedUserIds: mentionedIds,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: Omit<DiscussionMessage, "authorName">;
      };

      if (!res.ok || !json.ok || !json.message) {
        toast.error(json.error ?? "Không thể gửi tin nhắn.");
        return;
      }

      const fullMsg: DiscussionMessage = {
        ...json.message,
        authorName:
          memberNameMap.get(json.message.authorId) ??
          (json.message.authorRole === "teacher" ? "Giáo viên" : "Bạn"),
      };

      setMessages((prev) =>
        prev.some((m) => m.id === fullMsg.id) ? prev : [...prev, fullMsg]
      );
      setDraft("");
      setReplyTo(null);
      setMentionedIds([]);
      setMentionQuery(null);

      window.requestAnimationFrame(() => {
        listEndRef.current?.scrollIntoView({ behavior: "smooth" });
      });

      // Award +15 XP for active classroom participation (deduped up to 3/day)
      if (!isTeacher) {
        const today = new Date().toISOString().slice(0, 10);
        const myTodayCount = messages.filter(
          (m) =>
            m.authorId === currentUserId &&
            m.createdAt.slice(0, 10) === today &&
            !m.isDeleted
        ).length;
        if (myTodayCount < 3) {
          void awardXp("discussion", 15, {
            dedupeKey: `chat:${today}:${myTodayCount + 1}`,
            reason: "Tích cực hỏi đáp thảo luận cùng lớp học!",
          });
        }
      }
    } finally {
      setSending(false);
    }
  }

  async function handlePatch(
    messageId: string,
    action: "pin" | "unpin" | "delete"
  ) {
    const res = await fetch("/api/lessons/discussion", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, classroomId, action }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      toast.error(json.error ?? "Không thể thực hiện thao tác.");
      return;
    }

    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId) return m;
        if (action === "delete") {
          return { ...m, isDeleted: true, isPinned: false, content: "" };
        }
        return { ...m, isPinned: action === "pin" };
      })
    );
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (mentionQuery !== null && mentionSuggestions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMentionActiveIdx((i) => (i + 1) % mentionSuggestions.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMentionActiveIdx(
          (i) => (i - 1 + mentionSuggestions.length) % mentionSuggestions.length
        );
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insertMention(mentionSuggestions[mentionActiveIdx]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setMentionQuery(null);
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  }

  return (
    <div
      className={cn(
        "flex flex-col clay-card text-card-foreground overflow-hidden",
        compact ? "h-full border-0 rounded-none" : "min-h-[540px] max-h-[680px]"
      )}
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/35 px-4 py-3 shrink-0">
        <div className="min-w-0">
          <p className="text-sm font-bold text-foreground flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-primary shrink-0" />
            <span className="truncate">
              Thảo luận lớp học
              {lessonTitle ? ` · ${lessonTitle}` : ""}
            </span>
          </p>
          <p className="text-[11px] text-muted-foreground">
            {members.length} thành viên · Gõ <code className="font-mono">@</code>{" "}
            để nhắc tên thầy/cô hoặc bạn học
          </p>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => void fetchDiscussion(true)}
          disabled={refreshing}
          className="h-8 w-8 shrink-0"
          title="Tải mới tin nhắn"
        >
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
        </Button>
      </div>

      {/* Pinned Messages Strip */}
      {pinnedMessages.length > 0 && (
        <div className="border-b border-border bg-amber-500/10 px-4 py-2 space-y-1 shrink-0">
          {pinnedMessages.slice(0, 2).map((pm) => (
            <button
              key={pm.id}
              type="button"
              onClick={() => jumpToMessage(pm.id)}
              className="flex w-full items-center gap-2 text-left text-xs hover:underline"
            >
              <Pin className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span className="font-semibold text-foreground shrink-0">
                {pm.authorName}:
              </span>
              <span className="truncate text-muted-foreground">{pm.content}</span>
            </button>
          ))}
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-xs text-muted-foreground gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            Đang tải cuộc thảo luận...
          </div>
        ) : migrationPending ? (
          <div className="rounded-xl border border-amber-400/50 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-semibold">
                Tính năng Thảo luận trực tiếp cần chạy SQL Migration 012
              </p>
              <p className="mt-1 opacity-90">
                Quản trị viên hãy chạy file{" "}
                <code className="font-mono">
                  docs/migrations/012_admin_mascot_xp_and_lesson_chat.sql
                </code>{" "}
                trong Supabase SQL Editor để kích hoạt phòng chat theo từng bài học.
              </p>
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center space-y-3">
            <div className="relative h-32 w-44 overflow-hidden rounded-2xl border border-border shadow-xs">
              <Image
                src={PIXEL_ART_ASSETS.emptyChat}
                alt="Bàn học yên bình chờ câu hỏi đầu tiên"
                fill
                referrerPolicy="no-referrer"
                className="object-cover pixel-art"
              />
            </div>
            <div className="space-y-1 max-w-xs">
              <p className="text-sm font-semibold text-foreground">
                Chưa có câu hỏi nào trong bài này
              </p>
              <p className="text-xs text-muted-foreground">
                Gửi câu hỏi đầu tiên để trao đổi trực tiếp cùng Giáo viên và bạn
                cùng lớp (tặng ngay +15 XP cho Linh vật!).
              </p>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.authorId === currentUserId;
            const parentMsg = msg.parentId
              ? messageById.get(msg.parentId) ?? null
              : null;
            const isHighlighted = highlightedId === msg.id;

            return (
              <div
                key={msg.id}
                ref={(el) => {
                  msgRefs.current[msg.id] = el;
                }}
                className={cn(
                  "group flex flex-col gap-1 transition-all rounded-xl p-1 -mx-1",
                  isMine ? "items-end" : "items-start",
                  isHighlighted && "bg-primary/15 ring-2 ring-primary/30"
                )}
              >
                {/* Author meta row */}
                <div className="flex items-center gap-1.5 px-1 text-[11px]">
                  <span className="font-semibold text-foreground">
                    {msg.authorName}
                  </span>
                  {msg.authorRole === "teacher" && (
                    <Badge className="h-4 px-1.5 text-[9px] bg-indigo-600 text-white hover:bg-indigo-600">
                      Giáo viên
                    </Badge>
                  )}
                  {msg.isPinned && !msg.isDeleted && (
                    <Pin className="h-3 w-3 text-amber-500" />
                  )}
                  <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                    {formatMessageTime(msg.createdAt)}
                  </span>
                </div>

                {/* Bubble */}
                <div
                  className={cn(
                    "max-w-[88%] rounded-2xl border px-3.5 py-2.5 text-sm leading-relaxed shadow-2xs",
                    msg.isDeleted
                      ? "border-dashed border-border bg-muted/40 text-muted-foreground italic text-xs"
                      : isMine
                        ? "border-primary/30 bg-primary/10 text-foreground"
                        : msg.authorRole === "teacher"
                          ? "border-indigo-500/35 bg-indigo-500/10 text-foreground"
                          : "border-border bg-muted/50 text-foreground"
                  )}
                >
                  {parentMsg && !msg.isDeleted && (
                    <button
                      type="button"
                      onClick={() => jumpToMessage(parentMsg.id)}
                      className="mb-2 flex w-full flex-col rounded-lg border-l-2 border-primary bg-background/70 px-2.5 py-1.5 text-left text-[11px] hover:bg-background transition-colors"
                    >
                      <span className="font-semibold text-primary">
                        Trả lời {parentMsg.authorName}
                      </span>
                      <span className="line-clamp-1 text-muted-foreground">
                        {parentMsg.isDeleted
                          ? "Tin nhắn đã được thu hồi"
                          : parentMsg.content}
                      </span>
                    </button>
                  )}

                  {msg.isDeleted ? (
                    <span>Tin nhắn đã được thu hồi.</span>
                  ) : (
                    <p className="whitespace-pre-wrap break-words">
                      {renderSafeMentions(msg.content, members)}
                    </p>
                  )}
                </div>

                {/* Hover / Touch Quick Actions */}
                {!msg.isDeleted && (
                  <div className="flex items-center gap-1 px-1 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => {
                        setReplyTo(msg);
                        inputRef.current?.focus();
                      }}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <CornerUpLeft className="h-3 w-3" />
                      Trả lời
                    </button>

                    {isTeacher && (
                      <button
                        type="button"
                        onClick={() =>
                          void handlePatch(
                            msg.id,
                            msg.isPinned ? "unpin" : "pin"
                          )
                        }
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted hover:text-amber-600"
                      >
                        {msg.isPinned ? (
                          <>
                            <PinOff className="h-3 w-3" />
                            Bỏ ghim
                          </>
                        ) : (
                          <>
                            <Pin className="h-3 w-3" />
                            Ghim
                          </>
                        )}
                      </button>
                    )}

                    {(isMine || isTeacher) && (
                      <button
                        type="button"
                        onClick={() => void handlePatch(msg.id, "delete")}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <Trash2 className="h-3 w-3" />
                        Thu hồi
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {/* Composer Footer */}
      {!migrationPending && (
        <div className="relative border-t border-border bg-muted/25 p-3 space-y-2 shrink-0">
          {/* @Mention Autocomplete Dropdown */}
          {mentionQuery !== null && mentionSuggestions.length > 0 && (
            <div className="absolute bottom-full left-3 right-3 mb-2 z-20 rounded-xl border border-border bg-popover p-1.5 shadow-lg">
              <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Nhắc tên thành viên trong lớp
              </p>
              {mentionSuggestions.map((m, idx) => (
                <button
                  key={m.userId}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    insertMention(m);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors",
                    idx === mentionActiveIdx
                      ? "bg-accent text-accent-foreground font-semibold"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <AtSign className="h-3.5 w-3.5 text-primary" />
                    {m.displayName}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {m.role === "teacher" ? "Giáo viên" : "Học viên"}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Quoted Reply Preview */}
          {replyTo && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-accent/60 px-3 py-1.5 text-xs">
              <div className="min-w-0">
                <span className="font-semibold text-primary">
                  Đang trả lời {replyTo.authorName}:{" "}
                </span>
                <span className="truncate text-muted-foreground">
                  {replyTo.content}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="text-muted-foreground hover:text-foreground shrink-0"
                aria-label="Hủy trả lời"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              rows={2}
              value={draft}
              onChange={(e) =>
                handleDraftChange(
                  e.target.value,
                  e.target.selectionStart ?? e.target.value.length
                )
              }
              onKeyDown={handleKeyDown}
              placeholder="Đặt câu hỏi hoặc trao đổi bài học... (gõ @ để tag tên, Enter để gửi)"
              className="flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <Button
              type="button"
              onClick={() => void handleSend()}
              disabled={sending || !draft.trim()}
              className="h-11 px-4 gap-1.5 shrink-0"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">Gửi</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
