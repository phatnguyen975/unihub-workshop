import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { NotificationService } from "../services/notificationContract";
import { NotificationBell } from "./NotificationBell";
import { NotificationsProvider } from "./NotificationsContext";

function makeService(): NotificationService {
  return {
    getUnreadCount: vi.fn().mockResolvedValue({ kind: "ok", data: 2 }),
    listNotifications: vi.fn().mockResolvedValue({
      kind: "ok",
      data: {
        items: [
          {
            id: "n-1",
            eventKey: "WORKSHOP_REGISTERED",
            payload: { workshopTitle: "React Workshop" },
            isRead: false,
            actionUrl: "/workshops/react-workshop",
            createdAt: "2026-10-08T10:00:00Z",
          },
        ],
        unreadCount: 2,
        cursor: { hasMore: false },
      },
    }),
    markAsRead: vi.fn().mockResolvedValue({
      kind: "ok",
      data: {
        notification: {
          id: "n-1",
          eventKey: "WORKSHOP_REGISTERED",
          payload: { workshopTitle: "React Workshop" },
          isRead: true,
          readAt: "2026-10-08T10:05:00Z",
          actionUrl: "/workshops/react-workshop",
          createdAt: "2026-10-08T10:00:00Z",
        },
        unreadCount: 1,
      },
    }),
    markAllAsRead: vi.fn().mockResolvedValue({
      kind: "ok",
      data: { updatedCount: 2, unreadCount: 0 },
    }),
  };
}

describe("NotificationBell", () => {
  it("shows unread badge, opens popover, and dismisses on Escape", async () => {
    const service = makeService();
    render(
      <LocaleProvider>
        <MemoryRouter>
          <NotificationsProvider service={service} enabled={true}>
            <NotificationBell role="STUDENT" />
          </NotificationsProvider>
        </MemoryRouter>
      </LocaleProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("notification-badge")).toHaveTextContent("2");
    });

    const trigger = screen.getByRole("button", { name: /notifications/i });
    fireEvent.click(trigger);

    await waitFor(() => {
      expect(screen.getByText(/React Workshop/)).toBeInTheDocument();
    });

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
