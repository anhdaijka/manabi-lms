import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  assignMatchPair,
  formatQuestionAnswerReadable,
  getQuestionCompletionState,
  unpairMatch,
  unpairMatchByRight,
} from "./quiz-helpers.ts";

describe("matching pair helpers (strict 1-to-1)", () => {
  it("removes previous owner when reassigning a right item", () => {
    const start = { l1: "r1", l2: "r2" };
    const next = assignMatchPair(start, "l3", "r1");
    assert.deepEqual(next, { l2: "r2", l3: "r1" });
  });

  it("overwrites previous right item when reassigning a left item", () => {
    const start = { l1: "r1", l2: "r2" };
    const next = assignMatchPair(start, "l1", "r3");
    assert.deepEqual(next, { l2: "r2", l1: "r3" });
  });

  it("unpairs by left or right id", () => {
    const start = { l1: "r1", l2: "r2" };
    assert.deepEqual(unpairMatch(start, "l1"), { l2: "r2" });
    assert.deepEqual(unpairMatchByRight(start, "r2"), { l1: "r1" });
  });
});

describe("getQuestionCompletionState", () => {
  it("detects empty, partial, and complete for matching", () => {
    const q = {
      type: "matching",
      options_json: {
        left_items: [
          { id: "l1", text: "A" },
          { id: "l2", text: "B" },
          { id: "l3", text: "C" },
        ],
      },
    };
    assert.equal(getQuestionCompletionState(q, undefined), "empty");
    assert.equal(getQuestionCompletionState(q, {}), "empty");
    assert.equal(getQuestionCompletionState(q, { l1: "r1" }), "partial");
    assert.equal(
      getQuestionCompletionState(q, { l1: "r1", l2: "r2", l3: "r3" }),
      "complete"
    );
  });

  it("detects empty, partial, and complete for ordering", () => {
    const q = {
      type: "ordering",
      options_json: {
        items: [
          { id: "i1", text: "私は" },
          { id: "i2", text: "日本語が" },
          { id: "i3", text: "話せます" },
        ],
      },
    };
    assert.equal(getQuestionCompletionState(q, []), "empty");
    assert.equal(getQuestionCompletionState(q, ["i1"]), "partial");
    assert.equal(getQuestionCompletionState(q, ["i1", "i2", "i3"]), "complete");
  });
});

describe("formatQuestionAnswerReadable", () => {
  it("renders readable text for ordering instead of raw IDs", () => {
    const q = {
      type: "ordering",
      options_json: {
        items: [
          { id: "i1", text: "[私](わたし)は" },
          { id: "i2", text: "[日本語](にほんご)が" },
          { id: "i3", text: "[話](はな)せます" },
        ],
      },
    };
    const res = formatQuestionAnswerReadable(q, { ordered_ids: ["i1", "i2", "i3"] });
    assert.deepEqual(res, {
      kind: "list",
      items: ["[私](わたし)は", "[日本語](にほんご)が", "[話](はな)せます"],
      separator: " → ",
    });
  });

  it("renders readable pairs for matching instead of l1↔r3", () => {
    const q = {
      type: "matching",
      options_json: {
        left_items: [
          { id: "l1", text: "運転" },
          { id: "l2", text: "予約" },
        ],
        right_items: [
          { id: "r1", text: "Đặt trước" },
          { id: "r2", text: "Lái xe" },
        ],
      },
    };
    const res = formatQuestionAnswerReadable(q, { pairs: { l2: "r1", l1: "r2" } });
    assert.deepEqual(res, {
      kind: "pairs",
      pairs: [
        { leftId: "l1", leftText: "運転", rightId: "r2", rightText: "Lái xe" },
        { leftId: "l2", leftText: "予約", rightId: "r1", rightText: "Đặt trước" },
      ],
    });
  });
});
