import { describe, expect, it } from "vitest";
import {
  classifyIngestionOutcome,
  extractSourceFileName,
  isArtifactUrlExpired,
  matchesIngestionFilter,
  mergeIngestionPages,
  type IngestionJobReport,
} from "./ingestion";

const makeReport = (
  overrides: Partial<IngestionJobReport> = {},
): IngestionJobReport => ({
  id: "11111111-1111-4111-8111-111111111111",
  sourceFileKey: "inbox/faculty-of-science/students_2026-08-31.csv",
  outcome: "COMPLETED",
  processedRowCount: 850,
  rejectedRowCount: 0,
  completedAt: "2026-08-31T02:15:30Z",
  artifactAvailable: false,
  ...overrides,
});

describe("ingestion model helpers", () => {
  it("extracts basename from sourceFileKey", () => {
    expect(
      extractSourceFileName("inbox/faculty-of-science/students_2026-08-31.csv"),
    ).toBe("students_2026-08-31.csv");
    expect(extractSourceFileName("students.csv")).toBe("students.csv");
  });

  it("classifies outcomes accurately", () => {
    expect(
      classifyIngestionOutcome(
        makeReport({ outcome: "COMPLETED", rejectedRowCount: 0 }),
      ),
    ).toBe("COMPLETED_CLEAN");
    expect(
      classifyIngestionOutcome(
        makeReport({ outcome: "COMPLETED", rejectedRowCount: 5 }),
      ),
    ).toBe("COMPLETED_WITH_REJECTS");
    expect(
      classifyIngestionOutcome(
        makeReport({ outcome: "FILE_REJECTED", rejectedRowCount: 0 }),
      ),
    ).toBe("FILE_REJECTED");
  });

  it("matches client-side outcome filters", () => {
    const clean = makeReport({ outcome: "COMPLETED", rejectedRowCount: 0 });
    const withRejects = makeReport({
      outcome: "COMPLETED",
      rejectedRowCount: 3,
    });
    const rejected = makeReport({
      outcome: "FILE_REJECTED",
      rejectedRowCount: 0,
    });

    expect(matchesIngestionFilter(clean, "all")).toBe(true);
    expect(matchesIngestionFilter(clean, "COMPLETED_CLEAN")).toBe(true);
    expect(matchesIngestionFilter(clean, "COMPLETED_WITH_REJECTS")).toBe(false);
    expect(matchesIngestionFilter(withRejects, "COMPLETED_WITH_REJECTS")).toBe(
      true,
    );
    expect(matchesIngestionFilter(rejected, "FILE_REJECTED")).toBe(true);
  });

  it("merges cursor pages without duplicate IDs", () => {
    const a = makeReport({ id: "a" });
    const b = makeReport({ id: "b" });
    const c = makeReport({ id: "c" });
    const merged = mergeIngestionPages([a, b], [b, c]);
    expect(merged.map((item) => item.id)).toEqual(["a", "b", "c"]);
  });

  it("checks artifact URL expiry", () => {
    const base = Date.parse("2026-08-31T02:15:00Z");
    expect(isArtifactUrlExpired("2026-08-31T02:30:00Z", base)).toBe(false);
    expect(isArtifactUrlExpired("2026-08-31T02:15:00Z", base)).toBe(true);
    expect(isArtifactUrlExpired("2026-08-31T02:10:00Z", base)).toBe(true);
    expect(isArtifactUrlExpired("invalid", base)).toBe(true);
  });
});
