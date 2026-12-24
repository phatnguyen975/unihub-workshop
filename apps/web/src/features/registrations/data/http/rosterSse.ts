import { isRecord, readString } from "@/shared/lib/typeGuards";
import {
  startAuthenticatedSseStream,
  type SseStreamOptions,
} from "@/shared/transport/sse";
import type { RegistrationUpdatedEvent } from "../../model/roster";
import type { RosterStreamHandlers } from "../../services/rosterContract";

export type RosterSseOptions = SseStreamOptions;

/**
 * Parses a single raw SSE frame (`event:` / `data:` lines) into a validated
 * `registration.updated` payload when it matches `workshopId`.
 */
export function parseRegistrationUpdatedFrame(
  rawFrame: string,
  workshopId: string,
): RegistrationUpdatedEvent | null {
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
  if (envelopeType !== "registration.updated") return null;

  const payload = isRecord(parsed.payload) ? parsed.payload : null;
  if (!payload) return null;

  const eventWorkshopId = readString(payload.workshopId);
  if (
    !eventWorkshopId ||
    eventWorkshopId.toLowerCase() !== workshopId.toLowerCase()
  ) {
    return null;
  }

  const confirmedCount = readNonNegativeNumber(payload.confirmedCount);
  const pendingCount = readNonNegativeNumber(payload.pendingCount);
  const capacity = readNonNegativeNumber(payload.capacity);
  const availableSeats = readNonNegativeNumber(payload.availableSeats);
  const lastUpdatedAt = readString(payload.lastUpdatedAt);

  if (
    confirmedCount === null ||
    pendingCount === null ||
    capacity === null ||
    availableSeats === null ||
    !lastUpdatedAt
  ) {
    return null;
  }

  return {
    workshopId: eventWorkshopId,
    confirmedCount,
    pendingCount,
    capacity,
    availableSeats,
    lastUpdatedAt,
  };
}

function readNonNegativeNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return value;
  }
  return null;
}

/**
 * Opens an authenticated `fetch()` SSE stream to `/api/v1/stream/events`
 * sending `Authorization: Bearer <JWT>` in headers (never query params).
 * Degrades cleanly to `manual` state if the token is missing, the stream
 * returns a non-OK status, or the connection drops.
 */
export function startRosterSseStream(
  options: RosterSseOptions,
  workshopId: string,
  handlers: RosterStreamHandlers,
  signal: AbortSignal,
): void {
  startAuthenticatedSseStream(
    options,
    {
      onFrame: (frame) => {
        const event = parseRegistrationUpdatedFrame(frame, workshopId);
        if (event) {
          handlers.onEvent(event);
        }
      },
      onStateChange: handlers.onStateChange,
    },
    signal,
  );
}
