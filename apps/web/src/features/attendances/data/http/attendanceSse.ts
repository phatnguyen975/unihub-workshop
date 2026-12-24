import { isRecord, readString } from "@/shared/lib/typeGuards";
import {
  startAuthenticatedSseStream,
  type SseStreamOptions,
} from "@/shared/transport/sse";
import type { AttendanceUpdatedEvent } from "../../model/attendance";
import type { AttendanceStreamHandlers } from "../../services/attendanceContract";

export type AttendanceSseOptions = SseStreamOptions;

/**
 * Parses a single raw SSE frame (`event:` / `data:` lines) into a validated
 * `attendance.updated` payload when it matches `workshopId`.
 */
export function parseAttendanceUpdatedFrame(
  rawFrame: string,
  workshopId: string,
): AttendanceUpdatedEvent | null {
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
  if (envelopeType !== "attendance.updated") return null;

  const payload = isRecord(parsed.payload) ? parsed.payload : null;
  if (!payload) return null;

  const eventWorkshopId = readString(payload.workshopId);
  if (
    !eventWorkshopId ||
    eventWorkshopId.toLowerCase() !== workshopId.toLowerCase()
  ) {
    return null;
  }

  const checkedInCount = readNonNegativeNumber(payload.checkedInCount);
  const capacity = readNonNegativeNumber(payload.capacity);
  const lastSyncedAt = readString(payload.lastSyncedAt);

  if (checkedInCount === null || capacity === null || !lastSyncedAt) {
    return null;
  }

  return {
    workshopId: eventWorkshopId,
    checkedInCount,
    capacity,
    lastSyncedAt,
  };
}

function readNonNegativeNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return value;
  }
  return null;
}

export function startAttendanceSseStream(
  options: AttendanceSseOptions,
  workshopId: string,
  handlers: AttendanceStreamHandlers,
  signal: AbortSignal,
): void {
  startAuthenticatedSseStream(
    options,
    {
      onFrame: (frame) => {
        const event = parseAttendanceUpdatedFrame(frame, workshopId);
        if (event) {
          handlers.onEvent(event);
        }
      },
      onStateChange: handlers.onStateChange,
    },
    signal,
  );
}
