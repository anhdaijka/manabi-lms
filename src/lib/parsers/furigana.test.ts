import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseFurigana, stripFurigana } from "./furigana.ts";

describe("parseFurigana", () => {
  it("returns empty array for empty input", () => {
    assert.deepEqual(parseFurigana(""), []);
  });

  it("keeps plain text untouched", () => {
    assert.deepEqual(parseFurigana("Xin chào 日本語"), [
      { type: "text", value: "Xin chào 日本語" },
    ]);
  });

  it("parses single and multiple ruby tokens", () => {
    const tokens = parseFurigana(
      "毎日[日本語](にほんご)を[勉強](べんきょう)します。"
    );
    assert.deepEqual(tokens, [
      { type: "text", value: "毎日" },
      { type: "ruby", base: "日本語", reading: "にほんご" },
      { type: "text", value: "を" },
      { type: "ruby", base: "勉強", reading: "べんきょう" },
      { type: "text", value: "します。" },
    ]);
  });

  it("handles mixed Vietnamese and Japanese", () => {
    assert.equal(
      stripFurigana("Tôi [勉強](べんきょう) [日本語](にほんご) mỗi ngày"),
      "Tôi 勉強 日本語 mỗi ngày"
    );
  });

  it("keeps malformed brackets as plain text", () => {
    assert.deepEqual(parseFurigana("[chữ thường] và [漢字](   )"), [
      { type: "text", value: "[chữ thường] và " },
      { type: "text", value: "[漢字](   )" },
    ]);
  });

  it("treats XSS payloads strictly as literal text", () => {
    const payload = '<script>alert("xss")</script>[漢字](かんじ)';
    const tokens = parseFurigana(payload);
    assert.deepEqual(tokens, [
      { type: "text", value: '<script>alert("xss")</script>' },
      { type: "ruby", base: "漢字", reading: "かんじ" },
    ]);
  });

  it("does not misparse Markdown links as furigana ruby", () => {
    const tokens = parseFurigana(
      "Xem [tài liệu](https://example.com/a) tại đây"
    );
    assert.deepEqual(tokens, [
      { type: "text", value: "Xem " },
      { type: "text", value: "[tài liệu](https://example.com/a)" },
      { type: "text", value: " tại đây" },
    ]);
  });
});
