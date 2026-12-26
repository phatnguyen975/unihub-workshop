import { z } from "zod";
import type { SseStreamClient } from "@/shared/transport";
import type {
  NotificationsStreamHandlers,
  NotificationsStreamService,
} from "../../services/notificationsService";

const notificationNewEnvelopeSchema = z.object({
  eventId: z.string().uuid(),
  eventType: z.literal("notification.new"),
  timestamp: z.string(),
  payload: z.object({
    id: z.string().uuid(),
    title: z.string(),
    type: z.string(),
    linkUrl: z.string().optional(),
    createdAt: z.string(),
  }),
});

const notificationReadEnvelopeSchema = z.object({
  eventId: z.string().uuid(),
  eventType: z.literal("notification.read"),
  timestamp: z.string(),
  payload: z.object({
    id: z.string().uuid().optional(),
    all: z.boolean(),
    unreadCount: z.number().int().nonnegative(),
    readAt: z.string(),
  }),
});

export function createNotificationsStreamService(
  sseClient: SseStreamClient,
): NotificationsStreamService {
  return {
    subscribe(handlers: NotificationsStreamHandlers): () => void {
      return sseClient.subscribe({
        events: {
          "notification.new": (rawData) => {
            if (!handlers.onNotificationNew) {
              return;
            }
            let raw: unknown;
            try {
              raw = JSON.parse(rawData);
            } catch {
              return;
            }
            const parsed = notificationNewEnvelopeSchema.safeParse(raw);
            if (!parsed.success) {
              return;
            }
            handlers.onNotificationNew(parsed.data.payload);
          },
          "notification.read": (rawData) => {
            if (!handlers.onNotificationRead) {
              return;
            }
            let raw: unknown;
            try {
              raw = JSON.parse(rawData);
            } catch {
              return;
            }
            const parsed = notificationReadEnvelopeSchema.safeParse(raw);
            if (!parsed.success) {
              return;
            }
            handlers.onNotificationRead(parsed.data.payload);
          },
        },
        onConnectionStateChange: handlers.onConnectionStateChange,
        onUnauthorized: handlers.onUnauthorized,
      });
    },
  };
}
