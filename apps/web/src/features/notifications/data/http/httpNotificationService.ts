import { isRecord } from "@/shared/lib/typeGuards";
import type {
  AuthorizedHttpClient,
  TransportResponse,
} from "@/shared/transport/http";
import type {
  MarkAllReadResult,
  MarkNotificationReadResult,
  NotificationFailure,
  NotificationItem,
  NotificationPage,
} from "../../model/notification";
import type {
  ListNotificationsParams,
  NotificationResult,
  NotificationService,
} from "../../services/notificationContract";

function parseNotificationItem(raw: unknown): NotificationItem | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.id !== "string" ||
    typeof raw.eventKey !== "string" ||
    typeof raw.isRead !== "boolean" ||
    typeof raw.createdAt !== "string"
  ) {
    return null;
  }

  return {
    id: raw.id,
    eventKey: raw.eventKey,
    payload: isRecord(raw.payload) ? raw.payload : {},
    isRead: raw.isRead,
    readAt: typeof raw.readAt === "string" ? raw.readAt : null,
    actionUrl: typeof raw.actionUrl === "string" ? raw.actionUrl : null,
    createdAt: raw.createdAt,
  };
}

function mapFailure(response: TransportResponse): NotificationFailure {
  const detail = response.problem?.detail ?? response.problem?.title;
  switch (response.status) {
    case 400:
    case 422:
      return { kind: "bad-request", message: detail };
    case 401:
      return { kind: "unauthorized", message: detail };
    case 403:
      return { kind: "forbidden", message: detail };
    case 404:
      return { kind: "not-found", message: detail };
    case 429:
      return {
        kind: "rate-limited",
        message: detail,
        retryAfterSeconds: response.retryAfterSeconds,
      };
    default:
      return { kind: "unavailable", message: detail };
  }
}

export function createHttpNotificationService(
  client: AuthorizedHttpClient,
): NotificationService {
  return {
    async getUnreadCount(
      signal?: AbortSignal,
    ): Promise<NotificationResult<number>> {
      const res = await client.request(
        "GET",
        "/api/v1/notifications/unread-count",
        undefined,
        { signal, auth: true },
      );
      if (res.kind !== "response") {
        return { kind: "error", error: { kind: "offline" } };
      }
      if (res.response.status < 200 || res.response.status >= 300) {
        return { kind: "error", error: mapFailure(res.response) };
      }
      const data = res.response.envelope?.data;
      const count =
        data && typeof data.unreadCount === "number" ? data.unreadCount : null;
      if (count === null) {
        return { kind: "error", error: { kind: "unavailable" } };
      }
      return { kind: "ok", data: count };
    },

    async listNotifications(
      params: ListNotificationsParams = {},
      signal?: AbortSignal,
    ): Promise<NotificationResult<NotificationPage>> {
      const query = new URLSearchParams();
      if (params.size !== undefined) query.set("size", String(params.size));
      if (params.cursor) query.set("cursor", params.cursor);
      if (params.filter === "unread") query.set("isRead", "false");

      const qs = query.toString();
      const path = qs ? `/api/v1/notifications?${qs}` : "/api/v1/notifications";
      const res = await client.request("GET", path, undefined, {
        signal,
        auth: true,
      });
      if (res.kind !== "response") {
        return { kind: "error", error: { kind: "offline" } };
      }
      if (res.response.status < 200 || res.response.status >= 300) {
        return { kind: "error", error: mapFailure(res.response) };
      }

      const data = res.response.envelope?.data;
      if (!data || !Array.isArray(data.items) || !isRecord(data.cursor)) {
        return { kind: "error", error: { kind: "unavailable" } };
      }

      const items = data.items
        .map(parseNotificationItem)
        .filter((item): item is NotificationItem => item !== null);
      const unreadCount =
        typeof data.unreadCount === "number" ? data.unreadCount : 0;
      const nextCursor =
        typeof data.cursor.nextCursor === "string"
          ? data.cursor.nextCursor
          : null;
      const hasMore = Boolean(data.cursor.hasMore);

      return {
        kind: "ok",
        data: { items, unreadCount, cursor: { nextCursor, hasMore } },
      };
    },

    async markAsRead(
      id: string,
      signal?: AbortSignal,
    ): Promise<NotificationResult<MarkNotificationReadResult>> {
      const res = await client.request(
        "PATCH",
        `/api/v1/notifications/${encodeURIComponent(id)}/read`,
        undefined,
        { signal, auth: true },
      );
      if (res.kind !== "response") {
        return { kind: "error", error: { kind: "offline" } };
      }
      if (res.response.status < 200 || res.response.status >= 300) {
        return { kind: "error", error: mapFailure(res.response) };
      }

      const data = res.response.envelope?.data;
      const notification = data
        ? parseNotificationItem(data.notification)
        : null;
      if (!notification || typeof data?.unreadCount !== "number") {
        return { kind: "error", error: { kind: "unavailable" } };
      }

      return {
        kind: "ok",
        data: { notification, unreadCount: data.unreadCount },
      };
    },

    async markAllAsRead(
      signal?: AbortSignal,
    ): Promise<NotificationResult<MarkAllReadResult>> {
      const res = await client.request(
        "PATCH",
        "/api/v1/notifications/read-all",
        undefined,
        { signal, auth: true },
      );
      if (res.kind !== "response") {
        return { kind: "error", error: { kind: "offline" } };
      }
      if (res.response.status < 200 || res.response.status >= 300) {
        return { kind: "error", error: mapFailure(res.response) };
      }

      const data = res.response.envelope?.data;
      if (
        !data ||
        typeof data.updatedCount !== "number" ||
        typeof data.unreadCount !== "number"
      ) {
        return { kind: "error", error: { kind: "unavailable" } };
      }

      return {
        kind: "ok",
        data: {
          updatedCount: data.updatedCount,
          unreadCount: data.unreadCount,
        },
      };
    },
  };
}
