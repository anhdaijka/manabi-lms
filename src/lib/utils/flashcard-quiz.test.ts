import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildFlashcardQuizQuestions } from "./flashcard-quiz.ts";

describe("buildFlashcardQuizQuestions", () => {
  it("returns empty array when fewer than 2 cards exist", () => {
    assert.deepEqual(
      buildFlashcardQuizQuestions([
        { id: "1", front_text: "犬", reading_text: "いぬ", back_meaning: "Con chó" },
      ]),
      []
    );
  });

  it("builds 1 question per card with up to 4 unique options including the correct answer", () => {
    const cards = [
      { id: "c1", front_text: "勉強", reading_text: "べんきょう", back_meaning: "Học tập" },
      { id: "c2", front_text: "運転", reading_text: "うんてん", back_meaning: "Lái xe" },
      { id: "c3", front_text: "料理", reading_text: "りょうり", back_meaning: "Nấu ăn" },
      { id: "c4", front_text: "予約", reading_text: "よやく", back_meaning: "Đặt trước" },
      { id: "c5", front_text: "約束", reading_text: "やくそく", back_meaning: "Cuộc hẹn" },
    ];
    let seed = 0.25;
    const rng = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    const questions = buildFlashcardQuizQuestions(cards, rng);
    assert.equal(questions.length, 5);
    for (const q of questions) {
      assert.equal(q.options.length, 4);
      assert.ok(q.options.some((o) => o.id === q.correctOptionId));
      const uniqueTexts = new Set(q.options.map((o) => o.text));
      assert.equal(uniqueTexts.size, 4);
    }
  });
});
