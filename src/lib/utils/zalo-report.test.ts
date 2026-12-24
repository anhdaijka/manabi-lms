import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  formatClassReminderZaloReport,
  formatPersonalZaloReport,
} from "./zalo-report.ts";

describe("zalo-report formatters", () => {
  it("formats personal report with missing items and teacher note", () => {
    const text = formatPersonalZaloReport({
      classroomName: "N4 K05",
      studentName: "Nguyễn Minh",
      updatedAt: new Date("2026-12-21T00:00:00.000Z"),
      completedLessons: 2,
      unlockedLessons: 4,
      submittedCount: 1,
      totalAssigned: 2,
      avgScore: 8.5,
      missingOrRedoTitles: ["Kaiwa Tuần 1"],
      topWeakTags: [{ tag: "Trợ từ", count: 3 }],
      customNote: "Tiếp tục phát huy nhé!",
    });

    assert.ok(text.includes("📊 BÁO CÁO HỌC TẬP — N4 K05"));
    assert.ok(text.includes("50%"));
    assert.ok(text.includes("8.5/10"));
    assert.ok(text.includes("• Kaiwa Tuần 1"));
    assert.ok(text.includes("Trợ từ (3 câu)"));
    assert.ok(text.includes("Tiếp tục phát huy nhé!"));
  });

  it("formats personal report when nothing is missing", () => {
    const text = formatPersonalZaloReport({
      classroomName: "N4 K05",
      studentName: "Lan",
      updatedAt: new Date("2026-12-21T00:00:00.000Z"),
      completedLessons: 4,
      unlockedLessons: 4,
      submittedCount: 2,
      totalAssigned: 2,
      avgScore: null,
      missingOrRedoTitles: [],
      topWeakTags: [],
    });

    assert.ok(text.includes("Chưa có"));
    assert.ok(text.includes("Không có (đã hoàn thành đủ!)"));
    assert.ok(text.includes("Đang nắm tốt kiến thức!"));
  });

  it("formats class reminder report", () => {
    const text = formatClassReminderZaloReport({
      classroomName: "N4 K05",
      assignmentTitle: "Quiz Bài 1",
      dueAtFormatted: "20:00 22/12/2026",
      doneNames: ["Minh", "An"],
      missingNames: ["Bình"],
      directAssignmentUrl: "http://localhost:3000/learn/classrooms/1",
    });

    assert.ok(text.includes("📢 NHẮC BÀI TẬP — N4 K05"));
    assert.ok(text.includes("Đã hoàn thành (2/3): Minh, An"));
    assert.ok(text.includes("Chưa nộp (1): Bình"));
    assert.ok(text.includes("http://localhost:3000/learn/classrooms/1"));
  });
});
