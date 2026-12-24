export const MISTAKE_COOLDOWN_MINUTES = 30;
export const MISTAKE_MASTERY_STREAK = 2;

export interface MistakeReviewTransitionInput {
  wrongCount: number;
  consecutiveCorrect: number;
  lastReviewedAt: string | Date | null;
  isCorrect: boolean;
  now?: Date;
}

export interface MistakeReviewTransitionResult {
  wrongCount: number;
  consecutiveCorrect: number;
  isMastered: boolean;
  cooldownSkipped: boolean;
}

/**
 * Logic chuyển trạng thái cho Sổ tay Lỗi sai Thông minh (Smart Mistake Loop):
 * - Trả lời sai: reset consecutiveCorrect = 0, tăng wrongCount, isMastered = false.
 * - Trả lời đúng: chỉ tăng consecutiveCorrect nếu cách lần ôn trước >= 30 phút.
 * - Đạt consecutiveCorrect >= 2 -> isMastered = true (thoát khỏi danh sách cần ôn).
 */
export function computeMistakeReviewTransition(
  input: MistakeReviewTransitionInput
): MistakeReviewTransitionResult {
  const now = input.now ?? new Date();

  if (!input.isCorrect) {
    return {
      wrongCount: input.wrongCount + 1,
      consecutiveCorrect: 0,
      isMastered: false,
      cooldownSkipped: false,
    };
  }

  const lastMs = input.lastReviewedAt
    ? new Date(input.lastReviewedAt).getTime()
    : null;
  const cooldownMs = MISTAKE_COOLDOWN_MINUTES * 60 * 1000;
  const inCooldown = lastMs !== null && now.getTime() - lastMs < cooldownMs;

  if (inCooldown) {
    return {
      wrongCount: input.wrongCount,
      consecutiveCorrect: input.consecutiveCorrect,
      isMastered: input.consecutiveCorrect >= MISTAKE_MASTERY_STREAK,
      cooldownSkipped: true,
    };
  }

  const nextStreak = input.consecutiveCorrect + 1;
  return {
    wrongCount: input.wrongCount,
    consecutiveCorrect: nextStreak,
    isMastered: nextStreak >= MISTAKE_MASTERY_STREAK,
    cooldownSkipped: false,
  };
}

export interface WeakTopicSummary {
  tag: string;
  activeMistakeCount: number;
  totalWrongCount: number;
}

export function aggregateWeakTopics(
  mistakes: Array<{ wrong_count: number; knowledge_tags: string[] }>
): WeakTopicSummary[] {
  const map = new Map<string, WeakTopicSummary>();

  for (const m of mistakes) {
    const tags = m.knowledge_tags.length > 0 ? m.knowledge_tags : ["Chưa gắn nhãn"];
    for (const tag of tags) {
      const existing = map.get(tag) ?? {
        tag,
        activeMistakeCount: 0,
        totalWrongCount: 0,
      };
      existing.activeMistakeCount += 1;
      existing.totalWrongCount += m.wrong_count;
      map.set(tag, existing);
    }
  }

  return [...map.values()].sort(
    (a, b) =>
      b.activeMistakeCount - a.activeMistakeCount ||
      b.totalWrongCount - a.totalWrongCount
  );
}
