import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseEmbedUrl } from "./embed-url.ts";

describe("parseEmbedUrl", () => {
  it("normalizes Canva edit/view links to embed URL", () => {
    const res = parseEmbedUrl(
      "https://www.canva.com/design/DAF123abc/edit?utm=foo",
      "slide"
    );
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.provider, "canva");
      assert.equal(res.embedUrl, "https://www.canva.com/design/DAF123abc/view?embed");
    }
  });

  it("normalizes Google Slides links", () => {
    const res = parseEmbedUrl(
      "https://docs.google.com/presentation/d/1AbCdEf_123/edit#slide=id.p",
      "slide"
    );
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.provider, "google_slides");
      assert.equal(
        res.embedUrl,
        "https://docs.google.com/presentation/d/1AbCdEf_123/embed?start=false&loop=false"
      );
    }
  });

  it("accepts PowerPoint Online embed URLs", () => {
    const res = parseEmbedUrl(
      "https://onedrive.live.com/embed?resid=123&authkey=xyz",
      "slide"
    );
    assert.equal(res.ok, true);
    if (res.ok) assert.equal(res.provider, "powerpoint");
  });

  it("normalizes YouTube watch, shorts, and youtu.be URLs", () => {
    for (const url of [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ",
      "https://www.youtube.com/shorts/dQw4w9WgXcQ",
    ]) {
      const res = parseEmbedUrl(url, "video");
      assert.equal(res.ok, true);
      if (res.ok) {
        assert.equal(res.provider, "youtube");
        assert.equal(
          res.embedUrl,
          "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0"
        );
      }
    }
  });

  it("normalizes Vimeo, Google Drive, and Loom URLs", () => {
    const vimeo = parseEmbedUrl("https://vimeo.com/123456789", "video");
    assert.equal(vimeo.ok, true);
    if (vimeo.ok) assert.equal(vimeo.embedUrl, "https://player.vimeo.com/video/123456789");

    const drive = parseEmbedUrl(
      "https://drive.google.com/file/d/1XYZ_abc/view?usp=sharing",
      "video"
    );
    assert.equal(drive.ok, true);
    if (drive.ok) assert.equal(drive.embedUrl, "https://drive.google.com/file/d/1XYZ_abc/preview");

    const loom = parseEmbedUrl("https://www.loom.com/share/abc123def456", "video");
    assert.equal(loom.ok, true);
    if (loom.ok) assert.equal(loom.embedUrl, "https://www.loom.com/embed/abc123def456");
  });

  it("rejects non-whitelisted domains, javascript:, and http:", () => {
    assert.equal(parseEmbedUrl("https://evil.example.com/embed").ok, false);
    assert.equal(parseEmbedUrl("javascript:alert(1)").ok, false);
    assert.equal(parseEmbedUrl("http://www.youtube.com/watch?v=dQw4w9WgXcQ").ok, false);
  });

  it("rejects mismatched slide vs video kind", () => {
    assert.equal(
      parseEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ", "slide").ok,
      false
    );
    assert.equal(
      parseEmbedUrl("https://www.canva.com/design/DAF123/view", "video").ok,
      false
    );
  });
});
