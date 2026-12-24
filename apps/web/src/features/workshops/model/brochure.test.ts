import { describe, expect, it } from "vitest";
import {
  MAX_BROCHURE_BYTES,
  NO_EXTRACTABLE_TEXT_ERROR,
  appendSummaryToDescription,
  formatBrochureSize,
  isNoExtractableTextError,
  validateBrochureFile,
} from "./brochure";

describe("validateBrochureFile", () => {
  it("accepts a valid non-empty PDF within 10 MB", () => {
    expect(
      validateBrochureFile({
        name: "workshop.pdf",
        type: "application/pdf",
        size: 1024,
      }),
    ).toBeNull();
  });

  it("rejects empty files", () => {
    expect(
      validateBrochureFile({
        name: "empty.pdf",
        type: "application/pdf",
        size: 0,
      }),
    ).toBe("empty-file");
  });

  it("rejects files larger than 10 MB", () => {
    expect(
      validateBrochureFile({
        name: "large.pdf",
        type: "application/pdf",
        size: MAX_BROCHURE_BYTES + 1,
      }),
    ).toBe("file-too-large");
  });

  it("rejects non-PDF MIME types", () => {
    expect(
      validateBrochureFile({
        name: "image.png",
        type: "image/png",
        size: 2048,
      }),
    ).toBe("invalid-type");
  });
});

describe("isNoExtractableTextError", () => {
  it("matches the known worker error message case-insensitively", () => {
    expect(isNoExtractableTextError(NO_EXTRACTABLE_TEXT_ERROR)).toBe(true);
    expect(
      isNoExtractableTextError("no extractable text found in pdf brochure"),
    ).toBe(true);
  });

  it("returns false for unrelated or empty messages", () => {
    expect(isNoExtractableTextError("AI provider timeout")).toBe(false);
    expect(isNoExtractableTextError(null)).toBe(false);
  });
});

describe("formatBrochureSize", () => {
  it("formats bytes, kilobytes and megabytes", () => {
    expect(formatBrochureSize(512, "en")).toBe("512 B");
    expect(formatBrochureSize(2048, "en")).toBe("2 KB");
    expect(formatBrochureSize(1_572_864, "en")).toBe("1.5 MB");
    expect(formatBrochureSize(null, "en")).toBe("—");
  });
});

describe("appendSummaryToDescription", () => {
  it("separates existing text and summary with a blank line", () => {
    expect(appendSummaryToDescription("Intro text", "## Summary")).toBe(
      "Intro text\n\n## Summary",
    );
  });

  it("returns summary directly when current description is blank", () => {
    expect(appendSummaryToDescription("   ", "## Summary")).toBe("## Summary");
  });
});
