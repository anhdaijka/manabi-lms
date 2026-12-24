import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  aggregateWeakTopics,
  computeMistakeReviewTransition,
} from "./mistake-engine.ts";

describe("computeMistakeReviewTransition", () => {
  const baseTime = new Date("2026-12-21T10:00:00.000Z");

  it("resets consecutiveCorrect and increments wrongCount on wrong answer", () => {
    const res = computeMistakeReviewTransition({
      wrongCount: 2,
      consecutiveCorrect: 1,
      lastReviewedAt: new Date("2026-12-21T08:00:00.000Z"),
      isCorrect: false,
      now: baseTime,
    });
    assert.deepEqual(res, {
      wrongCount: 3,
      consecutiveCorrect: 0,
      isMastered: false,
      cooldownSkipped: false,
    });
  });

  it("increments to 1 on first correct review", () => {
    const res = computeMistakeReviewTransition({
      wrongCount: 1,
      consecutiveCorrect: 0,
      lastReviewedAt: null,
      isCorrect: true,
      now: baseTime,
    });
    assert.deepEqual(res, {
      wrongCount: 1,
      consecutiveCorrect: 1,
      isMastered: false,
      cooldownSkipped: false,
    });
  });

  it("skips incrementing when reviewed again within 30 minutes", () => {
    const res = computeMistakeReviewTransition({
      wrongCount: 1,
      consecutiveCorrect: 1,
      lastReviewedAt: new Date("2026-12-21T09:45:00.000Z"), // 15m ago
      isCorrect: true,
      now: baseTime,
    });
    assert.deepEqual(res, {
      wrongCount: 1,
      consecutiveCorrect: 1,
      isMastered: false,
      cooldownSkipped: true,
    });
  });

  it("marks mastered on second correct review after 30 minutes", () => {
    const res = computeMistakeReviewTransition({
      wrongCount: 2,
      consecutiveCorrect: 1,
      lastReviewedAt: new Date("2026-12-21T09:20:00.000Z"), // 40m ago
      isCorrect: true,
      now: baseTime,
    });
    assert.deepEqual(res, {
      wrongCount: 2,
      consecutiveCorrect: 2,
      isMastered: true,
      cooldownSkipped: false,
    });
  });
});

describe("aggregateWeakTopics", () => {
  it("groups and sorts weak topics descending", () => {
    const topics = aggregateWeakTopics([
      { wrong_count: 3, knowledge_tags: ["Trợ từ", "N4"] },
      { wrong_count: 1, knowledge_tags: ["Trợ từ"] },
      { wrong_count: 5, knowledge_tags: ["Kanji"] },
    ]);
    assert.equal(topics[0].tag, "Trợ từ");
    assert.equal(topics[0].activeMistakeCount, 2);
    assert.equal(topics[0].totalWrongCount, 4);
    assert.equal(topics[1].tag, "Kanji");
  });
});
