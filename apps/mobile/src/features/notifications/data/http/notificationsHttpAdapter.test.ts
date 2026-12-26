import { ApiError, type HttpClient } from "@/shared/transport";
import { INVALID_NOTIFICATIONS_RESPONSE_ERROR } from "../../model/notificationErrorMapper";
import { createNotificationsHttpAdapter } from "./notificationsHttpAdapter";

const NOTIF_ID = "e4b1c2d3-1111-4aaa-8bbb-000000000001";
const WORKSHOP_ID = "8e4b9b3b-9c1a-4a8d-9f6b-3c8b7f9f2c10";

function makeMockHttpClient(requestImpl: HttpClient["request"]): HttpClient {
  return { request: requestImpl };
}

describe("createNotificationsHttpAdapter", () => {
  it("lists notifications with query params and allows omitted null fields", async () => {
    const request = jest.fn().mockResolvedValue({
      items: [
        {
          id: NOTIF_ID,
          eventKey: "WORKSHOP_RESCHEDULED",
          payload: {
            workshopId: WORKSHOP_ID,
            workshopTitle: "Career Sprint 101",
          },
          isRead: false,
          createdAt: "2026-10-08T10:00:00Z",
        },
      ],
      unreadCount: 3,
      cursor: { hasMore: false },
    });

    const adapter = createNotificationsHttpAdapter(makeMockHttpClient(request));
    const page = await adapter.list({
      cursor: "abc123",
      size: 20,
      isRead: false,
    });

    expect(request).toHaveBeenCalledWith(
      "/api/v1/notifications?cursor=abc123&size=20&isRead=false",
      { method: "GET" },
    );
    expect(page.unreadCount).toBe(3);
    expect(page.items[0]?.readAt).toBeUndefined();
    expect(page.items[0]?.actionUrl).toBeUndefined();
    expect(page.cursor.nextCursor).toBeUndefined();
    expect(page.cursor.hasMore).toBe(false);
  });

  it("throws INVALID_NOTIFICATIONS_RESPONSE_ERROR on malformed list response", async () => {
    const request = jest.fn().mockResolvedValue({ items: "not-an-array" });
    const adapter = createNotificationsHttpAdapter(makeMockHttpClient(request));

    await expect(adapter.list({})).rejects.toThrow(
      INVALID_NOTIFICATIONS_RESPONSE_ERROR,
    );
  });

  it("gets unread count", async () => {
    const request = jest.fn().mockResolvedValue({ unreadCount: 7 });
    const adapter = createNotificationsHttpAdapter(makeMockHttpClient(request));

    const result = await adapter.getUnreadCount();
    expect(request).toHaveBeenCalledWith("/api/v1/notifications/unread-count", {
      method: "GET",
    });
    expect(result.unreadCount).toBe(7);
  });

  it("marks single notification as read", async () => {
    const request = jest.fn().mockResolvedValue({
      notification: {
        id: NOTIF_ID,
        eventKey: "WORKSHOP_RESCHEDULED",
        payload: { workshopId: WORKSHOP_ID },
        isRead: true,
        readAt: "2026-10-08T15:30:00Z",
        createdAt: "2026-10-08T10:00:00Z",
      },
      unreadCount: 2,
    });
    const adapter = createNotificationsHttpAdapter(makeMockHttpClient(request));

    const result = await adapter.markRead(NOTIF_ID);
    expect(request).toHaveBeenCalledWith(
      `/api/v1/notifications/${encodeURIComponent(NOTIF_ID)}/read`,
      { method: "PATCH" },
    );
    expect(result.notification.isRead).toBe(true);
    expect(result.unreadCount).toBe(2);
  });

  it("marks all notifications as read", async () => {
    const request = jest.fn().mockResolvedValue({
      updatedCount: 5,
      unreadCount: 0,
    });
    const adapter = createNotificationsHttpAdapter(makeMockHttpClient(request));

    const result = await adapter.markAllRead();
    expect(request).toHaveBeenCalledWith("/api/v1/notifications/read-all", {
      method: "PATCH",
    });
    expect(result).toEqual({ updatedCount: 5, unreadCount: 0 });
  });

  it("propagates ApiError unchanged", async () => {
    const apiError = new ApiError({
      status: 403,
      type: "urn:unihub:error:forbidden",
      title: "Forbidden",
      detail: "Denied",
    });
    const request = jest.fn().mockRejectedValue(apiError);
    const adapter = createNotificationsHttpAdapter(makeMockHttpClient(request));

    await expect(adapter.markRead(NOTIF_ID)).rejects.toBe(apiError);
  });
});
