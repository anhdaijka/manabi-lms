import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { extractExpiredMediaFromSubmission } from "./hygiene.ts";

describe("extractExpiredMediaFromSubmission", () => {
  it("extracts audio_path, image_paths, and feedback audio while keeping text and video_url", () => {
    const result = extractExpiredMediaFromSubmission({
      id: "sub-1",
      manual_payload_json: {
        text: "Đây là bài nói của em",
        video_url: "https://youtu.be/abc123",
        video_embed_url: "https://www.youtube.com/embed/abc123",
        audio_path: "class-1/student-1/audio.m4a",
        audio_duration_sec: 45,
        image_paths: ["class-1/student-1/p1.webp", "class-1/student-1/p2.webp"],
      },
      teacher_feedback_audio_url: "class-1/sub-1/feedback.webm",
    });

    assert.deepEqual(result.submissionMediaPaths, [
      "class-1/student-1/audio.m4a",
      "class-1/student-1/p1.webp",
      "class-1/student-1/p2.webp",
    ]);
    assert.equal(result.feedbackAudioPath, "class-1/sub-1/feedback.webm");
    assert.deepEqual(result.cleanedManualPayload, {
      text: "Đây là bài nói của em",
      video_url: "https://youtu.be/abc123",
      video_embed_url: "https://www.youtube.com/embed/abc123",
      media_cleaned: true,
    });
  });

  it("ignores external https URLs", () => {
    const result = extractExpiredMediaFromSubmission({
      id: "sub-2",
      manual_payload_json: {
        text: "Ghi chú",
        audio_path: "https://cdn.example.com/audio.mp3",
        image_paths: [
          "https://cdn.example.com/img.png",
          "class-1/student-2/local.webp",
        ],
      },
      teacher_feedback_audio_url: "https://cdn.example.com/fb.mp3",
    });

    assert.deepEqual(result.submissionMediaPaths, [
      "class-1/student-2/local.webp",
    ]);
    assert.equal(result.feedbackAudioPath, null);
    assert.deepEqual(result.cleanedManualPayload, {
      text: "Ghi chú",
      audio_path: "https://cdn.example.com/audio.mp3",
      image_paths: ["https://cdn.example.com/img.png"],
      media_cleaned: true,
    });
  });

  it("handles empty or null payloads safely", () => {
    const result = extractExpiredMediaFromSubmission({
      id: "sub-3",
      manual_payload_json: null,
      teacher_feedback_audio_url: null,
    });

    assert.deepEqual(result.submissionMediaPaths, []);
    assert.equal(result.feedbackAudioPath, null);
    assert.deepEqual(result.cleanedManualPayload, {});
  });
});
