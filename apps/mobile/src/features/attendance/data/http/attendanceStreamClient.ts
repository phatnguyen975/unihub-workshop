import { z } from "zod";
import {
  createSseStreamClient,
  type EventSourceEventLike,
  type EventSourceLike,
  type EventSourceOptionsLike,
  type SseStreamClient,
} from "@/shared/transport";
import type {
  AttendanceStreamHandlers,
  AttendanceStreamService,
} from "../../services/attendanceStreamService";

export type { EventSourceEventLike, EventSourceLike, EventSourceOptionsLike };

export interface AttendanceStreamClientConfig {
  readonly baseUrl: string;
  readonly getAccessToken: () => Promise<string | null>;
  readonly createEventSource?: (
    url: string,
    options: EventSourceOptionsLike,
  ) => EventSourceLike;
}

const attendanceUpdatedEnvelopeSchema = z.object({
  eventId: z.string().uuid(),
  eventType: z.literal("attendance.updated"),
  timestamp: z.string(),
  payload: z.object({
    workshopId: z.string().uuid(),
    checkedInCount: z.number().int().nonnegative(),
    capacity: z.number().int().nonnegative(),
    lastSyncedAt: z.string(),
  }),
});

export function createAttendanceStreamService(
  sseClient: SseStreamClient,
): AttendanceStreamService {
  return {
    subscribe(handlers: AttendanceStreamHandlers): () => void {
      return sseClient.subscribe({
        events: {
          "attendance.updated": (rawData) => {
            let raw: unknown;
            try {
              raw = JSON.parse(rawData);
            } catch {
              return;
            }
            const parsed = attendanceUpdatedEnvelopeSchema.safeParse(raw);
            if (!parsed.success) {
              return;
            }
            handlers.onAttendanceUpdated(parsed.data.payload);
          },
        },
        onConnectionStateChange: handlers.onConnectionStateChange,
        onUnauthorized: handlers.onUnauthorized,
      });
    },
  };
}

export function createAttendanceStreamClient(
  config: AttendanceStreamClientConfig,
): AttendanceStreamService {
  const sseClient = createSseStreamClient(config);
  return createAttendanceStreamService(sseClient);
}
