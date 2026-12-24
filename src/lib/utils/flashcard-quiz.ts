export interface FlashcardQuizCard {
  id: string;
  front_text: string;
  reading_text: string | null;
  back_meaning: string;
  audio_url?: string | null;
}

export interface FlashcardQuizOption {
  id: string;
  text: string;
}

export interface FlashcardQuizQuestion {
  cardId: string;
  frontText: string;
  readingText: string | null;
  audioUrl: string | null;
  correctOptionId: string;
  options: FlashcardQuizOption[];
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Tự động sinh bộ câu hỏi trắc nghiệm Active Recall (tối đa 4 lựa chọn)
 * trực tiếp từ bộ Flashcard của bài học (0 tốn công soạn thêm).
 */
export function buildFlashcardQuizQuestions(
  cards: FlashcardQuizCard[],
  rng: () => number = Math.random
): FlashcardQuizQuestion[] {
  if (cards.length < 2) return [];

  const shuffledCards = shuffleWithRng(cards, rng);
  return shuffledCards.map((card) => {
    const seenMeanings = new Set<string>([card.back_meaning.trim().toLowerCase()]);
    const distractors: FlashcardQuizOption[] = [];

    const candidates = shuffleWithRng(
      cards.filter((c) => c.id !== card.id),
      rng
    );

    for (const cand of candidates) {
      if (distractors.length >= 3) break;
      const norm = cand.back_meaning.trim().toLowerCase();
      if (!norm || seenMeanings.has(norm)) continue;
      seenMeanings.add(norm);
      distractors.push({ id: cand.id, text: cand.back_meaning });
    }

    const options = shuffleWithRng(
      [{ id: card.id, text: card.back_meaning }, ...distractors],
      rng
    );

    return {
      cardId: card.id,
      frontText: card.front_text,
      readingText: card.reading_text,
      audioUrl: card.audio_url ?? null,
      correctOptionId: card.id,
      options,
    };
  });
}
