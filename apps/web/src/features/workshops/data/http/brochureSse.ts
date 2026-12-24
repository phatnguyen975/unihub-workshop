import { isRecord, readString } from "@/shared/lib/typeGuards";
import {
  startAuthenticatedSseStream,
  type SseStreamOptions,
  type SseStreamState,
} from "@/shared/transport/sse";
import type { BrochureSummaryEvent } from "../../model/brochure";

export type BrochureSummarySseOptions = SseStreamOptions;

export interface BrochureSummaryStreamHandlers {
  onEvent: (event: BrochureSummaryEvent) => void;
  onStateChange: (state: SseStreamState) => void;
}

/**
 * Parses a raw SSE frame into a validated `ai.summary.completed` or
 * `ai.summary.failed` event matching `workshopId`.
 */
export function parseBrochureSummaryFrame(
  rawFrame: string,
  workshopId: string,
): BrochureSummaryEvent | null {
  let eventName = "";
  const dataLines: string[] = [];

  for (const rawLine of rawFrame.split(/\r?\n/)) {
    if (rawLine.startsWith(":") || rawLine.trim() === "") continue;
    if (rawLine.startsWith("event:")) {
      eventName = rawLine.slice(6).trim();
    } else if (rawLine.startsWith("data:")) {
      dataLines.push(rawLine.slice(5).trimStart());
    }
  }

  if (dataLines.length === 0) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(dataLines.join("\n"));
  } catch {
    return null;
  }

  if (!isRecord(parsed)) return null;
  const envelopeType = readString(parsed.eventType) ?? eventName;
  if (
    envelopeType !== "ai.summary.completed" &&
    envelopeType !== "ai.summary.failed"
  ) {
    return null;
  }

  const payload = isRecord(parsed.payload) ? parsed.payload : null;
  if (!payload) return null;

  const eventWorkshopId = readString(payload.workshopId);
  const jobId = readString(payload.jobId);
  if (
    !eventWorkshopId ||
    !jobId ||
    eventWorkshopId.toLowerCase() !== workshopId.toLowerCase()
  ) {
    return null;
  }

  if (envelopeType === "ai.summary.completed") {
    return {
      type: "ai.summary.completed",
      jobId,
      workshopId: eventWorkshopId,
      resultText: readString(payload.resultText) ?? "",
    };
  }

  return {
    type: "ai.summary.failed",
    jobId,
    workshopId: eventWorkshopId,
    errorMessage: readString(payload.errorMessage) ?? "",
  };
}

export function startBrochureSummarySseStream(
  options: BrochureSummarySseOptions,
  workshopId: string,
  handlers: BrochureSummaryStreamHandlers,
  signal: AbortSignal,
): void {
  startAuthenticatedSseStream(
    options,
    {
      onFrame: (frame) => {
        const event = parseBrochureSummaryFrame(frame, workshopId);
        if (event) {
          handlers.onEvent(event);
        }
      },
      onStateChange: handlers.onStateChange,
    },
    signal,
  );
}
