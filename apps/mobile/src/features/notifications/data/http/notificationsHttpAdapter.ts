import { z } from "zod";
import type { HttpClient } from "@/shared/transport";
import { INVALID_NOTIFICATIONS_RESPONSE_ERROR } from "../../model/notificationErrorMapper";
import type {
  MarkAllReadResult,
  NotificationItem,
  NotificationReadResult,
  NotificationsPage,
  NotificationsQuery,
  UnreadCountResult,
} from "../../model/notificationTypes";
import type { NotificationsService } from "../../services/notificationsService";

const notificationItemSchema = z.object({
  id: z.string().uuid(),
  eventKey: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
  isRead: z.boolean(),
  readAt: z.string().optional(),
  actionUrl: z.string().optional(),
  createdAt: z.string(),
});

const notificationsPageSchema = z.object({
  items: z.array(notificationItemSchema),
  unreadCount: z.number().int().nonnegative(),
  cursor: z.object({
    nextCursor: z.string().optional(),
    hasMore: z.boolean(),
  }),
});

const unreadCountSchema = z.object({
  unreadCount: z.number().int().nonnegative(),
});

const notificationReadSchema = z.object({
  notification: notificationItemSchema,
  unreadCount: z.number().int().nonnegative(),
});

const markAllReadSchema = z.object({
  updatedCount: z.number().int().nonnegative(),
  unreadCount: z.number().int().nonnegative(),
});

function buildListPath(query: NotificationsQuery): string {
  const params = new URLSearchParams();
  if (query.cursor !== undefined && query.cursor.length > 0) {
    params.set("cursor", query.cursor);
  }
  if (query.size !== undefined) {
    params.set("size", String(query.size));
  }
  if (query.isRead !== undefined) {
    params.set("isRead", String(query.isRead));
  }
  const qs = params.toString();
  return qs.length > 0
    ? `/api/v1/notifications?${qs}`
    : "/api/v1/notifications";
}

function normalizeItem(
  raw: z.infer<typeof notificationItemSchema>,
): NotificationItem {
  return {
    id: raw.id,
    eventKey: raw.eventKey,
    payload: raw.payload,
    isRead: raw.isRead,
    createdAt: raw.createdAt,
    ...(raw.readAt !== undefined ? { readAt: raw.readAt } : {}),
    ...(raw.actionUrl !== undefined ? { actionUrl: raw.actionUrl } : {}),
  };
}

export function createNotificationsHttpAdapter(
  httpClient: HttpClient,
): NotificationsService {
  return {
    async list(query: NotificationsQuery): Promise<NotificationsPage> {
      const data = await httpClient.request<unknown>(buildListPath(query), {
        method: "GET",
      });
      const parsed = notificationsPageSchema.safeParse(data);
      if (!parsed.success) {
        throw new Error(INVALID_NOTIFICATIONS_RESPONSE_ERROR);
      }
      return {
        items: parsed.data.items.map(normalizeItem),
        unreadCount: parsed.data.unreadCount,
        cursor: {
          hasMore: parsed.data.cursor.hasMore,
          ...(parsed.data.cursor.nextCursor !== undefined
            ? { nextCursor: parsed.data.cursor.nextCursor }
            : {}),
        },
      };
    },

    async getUnreadCount(): Promise<UnreadCountResult> {
      const data = await httpClient.request<unknown>(
        "/api/v1/notifications/unread-count",
        { method: "GET" },
      );
      const parsed = unreadCountSchema.safeParse(data);
      if (!parsed.success) {
        throw new Error(INVALID_NOTIFICATIONS_RESPONSE_ERROR);
      }
      return parsed.data;
    },

    async markRead(notificationId: string): Promise<NotificationReadResult> {
      const data = await httpClient.request<unknown>(
        `/api/v1/notifications/${encodeURIComponent(notificationId)}/read`,
        { method: "PATCH" },
      );
      const parsed = notificationReadSchema.safeParse(data);
      if (!parsed.success) {
        throw new Error(INVALID_NOTIFICATIONS_RESPONSE_ERROR);
      }
      return {
        notification: normalizeItem(parsed.data.notification),
        unreadCount: parsed.data.unreadCount,
      };
    },

    async markAllRead(): Promise<MarkAllReadResult> {
      const data = await httpClient.request<unknown>(
        "/api/v1/notifications/read-all",
        { method: "PATCH" },
      );
      const parsed = markAllReadSchema.safeParse(data);
      if (!parsed.success) {
        throw new Error(INVALID_NOTIFICATIONS_RESPONSE_ERROR);
      }
      return parsed.data;
    },
  };
}
