import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  gradeQuestion,
  gradeQuiz,
  normalizeAnswerText,
} from "./auto-grader.ts";

describe("normalizeAnswerText", () => {
  it("normalizes fullwidth ASCII, ideographic spaces, and case", () => {
    assert.equal(normalizeAnswerText("　Ｈｅｌｌｏ　　Ｗｏｒｌｄ　"), "hello world");
    assert.equal(normalizeAnswerText("ＡＢＣ", true), "ABC");
    assert.equal(normalizeAnswerText("  勉強  "), "勉強");
  });
});

describe("gradeQuestion (6 question types)", () => {
  it("grades single_choice", () => {
    const q = {
      id: "11111111-1111-1111-1111-111111111111",
      type: "single_choice" as const,
      points: 2,
      knowledge_tags: ["Ngữ pháp"],
      options_json: [],
      correct_answer_json: { option_id: "c" },
    };
    assert.deepEqual(gradeQuestion(q, "c"), { isCorrect: true, pointsEarned: 2 });
    assert.deepEqual(gradeQuestion(q, "a"), { isCorrect: false, pointsEarned: 0 });
    assert.deepEqual(gradeQuestion(q, null), { isCorrect: false, pointsEarned: 0 });
  });

  it("grades multi_choice regardless of order", () => {
    const q = {
      id: "22222222-2222-2222-2222-222222222222",
      type: "multi_choice" as const,
      points: 2,
      knowledge_tags: [],
      options_json: [],
      correct_answer_json: { option_ids: ["a", "c"] },
    };
    assert.equal(gradeQuestion(q, ["c", "a"]).isCorrect, true);
    assert.equal(gradeQuestion(q, ["a"]).isCorrect, false);
    assert.equal(gradeQuestion(q, ["a", "b", "c"]).isCorrect, false);
  });

  it("grades true_false", () => {
    const q = {
      id: "33333333-3333-3333-3333-333333333333",
      type: "true_false" as const,
      points: 1,
      knowledge_tags: [],
      options_json: [],
      correct_answer_json: { value: true },
    };
    assert.equal(gradeQuestion(q, true).isCorrect, true);
    assert.equal(gradeQuestion(q, "true").isCorrect, true);
    assert.equal(gradeQuestion(q, false).isCorrect, false);
  });

  it("grades fill_blank with fullwidth/trim normalization", () => {
    const q = {
      id: "44444444-4444-4444-4444-444444444444",
      type: "fill_blank" as const,
      points: 1,
      knowledge_tags: [],
      options_json: { case_sensitive: false },
      correct_answer_json: { accepted_answers: ["べんきょう", "勉強", "benkyou"] },
    };
    assert.equal(gradeQuestion(q, "　勉強　").isCorrect, true);
    assert.equal(gradeQuestion(q, "Ｂｅｎｋｙｏｕ").isCorrect, true);
    assert.equal(gradeQuestion(q, "たべる").isCorrect, false);
  });

  it("grades ordering strictly by sequence", () => {
    const q = {
      id: "55555555-5555-5555-5555-555555555555",
      type: "ordering" as const,
      points: 2,
      knowledge_tags: [],
      options_json: {},
      correct_answer_json: { ordered_ids: ["2", "4", "1", "3"] },
    };
    assert.equal(gradeQuestion(q, ["2", "4", "1", "3"]).isCorrect, true);
    assert.equal(gradeQuestion(q, ["2", "1", "4", "3"]).isCorrect, false);
  });

  it("grades matching pairs map", () => {
    const q = {
      id: "66666666-6666-6666-6666-666666666666",
      type: "matching" as const,
      points: 2,
      knowledge_tags: [],
      options_json: {},
      correct_answer_json: { pairs: { l1: "r2", l2: "r1" } },
    };
    assert.equal(gradeQuestion(q, { l2: "r1", l1: "r2" }).isCorrect, true);
    assert.equal(gradeQuestion(q, { l1: "r2" }).isCorrect, false);
    assert.equal(gradeQuestion(q, { l1: "r1", l2: "r2" }).isCorrect, false);
  });
});

describe("gradeQuiz", () => {
  it("scales total score to targetMaxScore", () => {
    const res = gradeQuiz(
      [
        {
          id: "a1111111-1111-1111-1111-111111111111",
          type: "single_choice",
          points: 2,
          knowledge_tags: ["Kanji"],
          options_json: [],
          correct_answer_json: { option_id: "a" },
        },
        {
          id: "a2222222-2222-2222-2222-222222222222",
          type: "true_false",
          points: 2,
          knowledge_tags: ["Ngữ pháp"],
          options_json: [],
          correct_answer_json: { value: false },
        },
      ],
      {
        "a1111111-1111-1111-1111-111111111111": "a",
        "a2222222-2222-2222-2222-222222222222": true,
      },
      10
    );
    assert.equal(res.score, 5);
    assert.equal(res.maxScore, 10);
    assert.equal(res.details.length, 2);
  });
});
