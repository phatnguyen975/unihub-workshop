import { describe, expect, it, vi } from "vitest";
import type { AuthorizedHttpClient } from "@/shared/transport/http";
import { createHttpNotificationService } from "./httpNotificationService";

function makeClient(
  impl: AuthorizedHttpClient["request"],
): AuthorizedHttpClient {
  return {
    request: impl,
    store: {
      user: () => ({ id: "u-1" }),
      accessToken: () => "tok",
      refreshToken: () => "ref",
    },
  };
}

describe("createHttpNotificationService", () => {
  it("loads unread count", async () => {
    const request = vi.fn().mockResolvedValue({
      kind: "response",
      response: {
        status: 200,
        retryAfterSeconds: null,
        bodyReadable: true,
        body: null,
        envelope: { data: { unreadCount: 5 } },
        problem: null,
      },
    });
    const service = createHttpNotificationService(makeClient(request));
    const result = await service.getUnreadCount();
    expect(request).toHaveBeenCalledWith(
      "GET",
      "/api/v1/notifications/unread-count",
      undefined,
      { signal: undefined, auth: true },
    );
    expect(result).toEqual({ kind: "ok", data: 5 });
  });

  it("lists notifications with unread filter and cursor", async () => {
    const request = vi.fn().mockResolvedValue({
      kind: "response",
      response: {
        status: 200,
        retryAfterSeconds: null,
        bodyReadable: true,
        body: null,
        envelope: {
          data: {
            items: [
              {
                id: "n-1",
                eventKey: "WORKSHOP_RESCHEDULED",
                payload: { workshopTitle: "AI 101" },
                isRead: false,
                createdAt: "2026-10-08T10:00:00Z",
              },
            ],
            unreadCount: 1,
            cursor: { nextCursor: "abc", hasMore: true },
          },
        },
        problem: null,
      },
    });
    const service = createHttpNotificationService(makeClient(request));
    const result = await service.listNotifications({
      filter: "unread",
      cursor: "prev",
      size: 10,
    });
    expect(request).toHaveBeenCalledWith(
      "GET",
      "/api/v1/notifications?size=10&cursor=prev&isRead=false",
      undefined,
      { signal: undefined, auth: true },
    );
    expect(result.kind).toBe("ok");
    if (result.kind === "ok") {
      expect(result.data.items).toHaveLength(1);
      expect(result.data.cursor).toEqual({ nextCursor: "abc", hasMore: true });
    }
  });

  it("maps HTTP errors and offline failures", async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce({
        kind: "response",
        response: {
          status: 403,
          retryAfterSeconds: null,
          bodyReadable: true,
          body: null,
          envelope: null,
          problem: { detail: "Forbidden" },
        },
      })
      .mockResolvedValueOnce({ kind: "network" });

    const service = createHttpNotificationService(makeClient(request));
    expect(await service.markAsRead("n-1")).toEqual({
      kind: "error",
      error: { kind: "forbidden", message: "Forbidden" },
    });
    expect(await service.markAllAsRead()).toEqual({
      kind: "error",
      error: { kind: "offline" },
    });
  });
});
