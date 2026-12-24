import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { NotificationService } from "../services/notificationContract";
import { NotificationsProvider } from "./NotificationsContext";
import { NotificationsPage } from "./NotificationsPage";

function makeService(): NotificationService {
  return {
    getUnreadCount: vi.fn().mockResolvedValue({ kind: "ok", data: 1 }),
    listNotifications: vi
      .fn()
      .mockResolvedValueOnce({
        kind: "ok",
        data: {
          items: [
            {
              id: "n-1",
              eventKey: "WORKSHOP_REGISTERED",
              payload: { workshopTitle: "AI 101" },
              isRead: false,
              actionUrl: "/workshops/ai-101",
              createdAt: "2026-10-08T10:00:00Z",
            },
          ],
          unreadCount: 1,
          cursor: { nextCursor: "c-2", hasMore: true },
        },
      })
      .mockResolvedValueOnce({
        kind: "ok",
        data: {
          items: [
            {
              id: "n-2",
              eventKey: "USER_PROVISIONED",
              payload: {},
              isRead: true,
              readAt: "2026-10-08T09:00:00Z",
              createdAt: "2026-10-08T08:00:00Z",
            },
          ],
          unreadCount: 1,
          cursor: { hasMore: false },
        },
      }),
    markAsRead: vi.fn().mockResolvedValue({
      kind: "ok",
      data: {
        notification: {
          id: "n-1",
          eventKey: "WORKSHOP_REGISTERED",
          payload: { workshopTitle: "AI 101" },
          isRead: true,
          readAt: "2026-10-08T10:05:00Z",
          createdAt: "2026-10-08T10:00:00Z",
        },
        unreadCount: 0,
      },
    }),
    markAllAsRead: vi.fn().mockResolvedValue({
      kind: "ok",
      data: { updatedCount: 1, unreadCount: 0 },
    }),
  };
}

describe("NotificationsPage", () => {
  it("loads first page and appends next page on Load more", async () => {
    const service = makeService();
    render(
      <LocaleProvider>
        <MemoryRouter>
          <NotificationsProvider service={service} enabled={true}>
            <NotificationsPage role="STUDENT" />
          </NotificationsProvider>
        </MemoryRouter>
      </LocaleProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/AI 101/)).toBeInTheDocument();
    });

    const loadMore = screen.getByRole("button", { name: /load more/i });
    fireEvent.click(loadMore);

    await waitFor(() => {
      expect(screen.getByText(/Account created/i)).toBeInTheDocument();
    });
  });
});
