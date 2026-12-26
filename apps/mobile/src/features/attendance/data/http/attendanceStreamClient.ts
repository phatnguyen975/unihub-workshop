import EventSource from "react-native-sse";
import { z } from "zod";
import type {
  AttendanceStreamHandlers,
  AttendanceStreamService,
} from "../../services/attendanceStreamService";

export interface EventSourceOptionsLike {
  readonly headers: Record<string, string>;
  readonly pollingInterval?: number;
}

export interface EventSourceEventLike {
  readonly data?: string | null;
  readonly xhrStatus?: number;
}

export interface EventSourceLike {
  addEventListener(
    eventName: string,
    listener: (event: EventSourceEventLike) => void,
  ): void;
  removeAllEventListeners(): void;
  close(): void;
}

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

export function createAttendanceStreamClient(
  config: AttendanceStreamClientConfig,
): AttendanceStreamService {
  const baseUrl = config.baseUrl.replace(/\/+$/, "");
  const streamUrl = `${baseUrl}/api/v1/stream/events`;
  const createSource =
    config.createEventSource ??
    ((url: string, options: EventSourceOptionsLike): EventSourceLike =>
      new EventSource(url, options));

  return {
    subscribe(handlers: AttendanceStreamHandlers): () => void {
      let disposed = false;
      let source: EventSourceLike | null = null;
      let hasOpenedOnce = false;

      const teardown = () => {
        if (source) {
          source.removeAllEventListeners();
          source.close();
          source = null;
        }
      };

      handlers.onConnectionStateChange("connecting");

      void config
        .getAccessToken()
        .then((token) => {
          if (disposed) {
            return;
          }
          if (!token) {
            handlers.onConnectionStateChange("error");
            handlers.onUnauthorized?.();
            return;
          }

          source = createSource(streamUrl, {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "text/event-stream",
            },
            pollingInterval: 3000,
          });

          source.addEventListener("open", () => {
            if (disposed) {
              return;
            }
            hasOpenedOnce = true;
            handlers.onConnectionStateChange("connected");
          });

          source.addEventListener("attendance.updated", (event) => {
            if (disposed || !event.data) {
              return;
            }
            let raw: unknown;
            try {
              raw = JSON.parse(event.data);
            } catch {
              return;
            }
            const parsed = attendanceUpdatedEnvelopeSchema.safeParse(raw);
            if (!parsed.success) {
              return;
            }
            handlers.onAttendanceUpdated(parsed.data.payload);
          });

          source.addEventListener("error", (event) => {
            if (disposed) {
              return;
            }
            if (event.xhrStatus === 401 || event.xhrStatus === 403) {
              teardown();
              handlers.onConnectionStateChange("error");
              if (event.xhrStatus === 401) {
                handlers.onUnauthorized?.();
              }
              return;
            }
            handlers.onConnectionStateChange(
              hasOpenedOnce ? "reconnecting" : "error",
            );
          });
        })
        .catch(() => {
          if (!disposed) {
            handlers.onConnectionStateChange("error");
          }
        });

      return () => {
        disposed = true;
        teardown();
      };
    },
  };
}
