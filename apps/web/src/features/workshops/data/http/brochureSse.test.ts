import { describe, expect, it } from "vitest";
import { parseBrochureSummaryFrame } from "./brochureSse";

const WORKSHOP_ID = "b2a3f0b8-22f9-4b6a-9a54-1a8d8d1f20f4";
const OTHER_WORKSHOP_ID = "99999999-22f9-4b6a-9a54-1a8d8d1f20f4";
const JOB_ID = "3fa85f64-5717-4562-b3fc-2c963f66afa6";

describe("parseBrochureSummaryFrame", () => {
  it("parses ai.summary.completed for matching workshopId", () => {
    const frame = [
      "event: ai.summary.completed",
      `data: ${JSON.stringify({
        eventId: "evt-1",
        eventType: "ai.summary.completed",
        timestamp: "2026-12-24T10:00:00Z",
        payload: {
          jobId: JOB_ID,
          workshopId: WORKSHOP_ID,
          resultText: "## Summary\n\n**Objectives:** Learn AI",
        },
      })}`,
    ].join("\n");

    expect(parseBrochureSummaryFrame(frame, WORKSHOP_ID)).toEqual({
      type: "ai.summary.completed",
      jobId: JOB_ID,
      workshopId: WORKSHOP_ID,
      resultText: "## Summary\n\n**Objectives:** Learn AI",
    });
  });

  it("parses ai.summary.failed for matching workshopId", () => {
    const frame = `data: ${JSON.stringify({
      eventType: "ai.summary.failed",
      payload: {
        jobId: JOB_ID,
        workshopId: WORKSHOP_ID.toUpperCase(),
        errorMessage: "No extractable text found in PDF brochure",
      },
    })}`;

    expect(parseBrochureSummaryFrame(frame, WORKSHOP_ID)).toEqual({
      type: "ai.summary.failed",
      jobId: JOB_ID,
      workshopId: WORKSHOP_ID.toUpperCase(),
      errorMessage: "No extractable text found in PDF brochure",
    });
  });

  it("ignores events for a different workshopId", () => {
    const frame = `data: ${JSON.stringify({
      eventType: "ai.summary.completed",
      payload: {
        jobId: JOB_ID,
        workshopId: OTHER_WORKSHOP_ID,
        resultText: "Ignored",
      },
    })}`;

    expect(parseBrochureSummaryFrame(frame, WORKSHOP_ID)).toBeNull();
  });

  it("ignores unrelated event types and malformed JSON", () => {
    expect(parseBrochureSummaryFrame("data: {broken", WORKSHOP_ID)).toBeNull();
    expect(
      parseBrochureSummaryFrame(
        `data: ${JSON.stringify({ eventType: "attendance.updated", payload: { workshopId: WORKSHOP_ID } })}`,
        WORKSHOP_ID,
      ),
    ).toBeNull();
  });
});
