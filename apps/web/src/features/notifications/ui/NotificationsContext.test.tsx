import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { NotificationService } from "../services/notificationContract";
import { NotificationsProvider } from "./NotificationsContext";
import { useNotifications } from "./useNotifications";

function Probe() {
  const { unreadCount, markAllAsRead, markAsRead } = useNotifications();
  return (
    <div>
      <span data-testid="count">{unreadCount}</span>
      <button onClick={() => void markAsRead("n-1")}>Read one</button>
      <button onClick={() => void markAllAsRead()}>Read all</button>
    </div>
  );
}

function makeService(): NotificationService {
  return {
    getUnreadCount: vi.fn().mockResolvedValue({ kind: "ok", data: 3 }),
    listNotifications: vi.fn(),
    markAsRead: vi.fn().mockResolvedValue({
      kind: "ok",
      data: {
        notification: {
          id: "n-1",
          eventKey: "WORKSHOP_REGISTERED",
          payload: {},
          isRead: true,
          readAt: "2026-10-08T10:00:00Z",
          createdAt: "2026-10-08T09:00:00Z",
        },
        unreadCount: 2,
      },
    }),
    markAllAsRead: vi.fn().mockResolvedValue({
      kind: "ok",
      data: { updatedCount: 2, unreadCount: 0 },
    }),
  };
}

describe("NotificationsProvider", () => {
  it("loads initial unread count and syncs mark-read updates", async () => {
    const service = makeService();
    render(
      <NotificationsProvider service={service} enabled={true}>
        <Probe />
      </NotificationsProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("count")).toHaveTextContent("3");
    });

    await act(async () => {
      screen.getByRole("button", { name: "Read one" }).click();
    });
    await waitFor(() => {
      expect(screen.getByTestId("count")).toHaveTextContent("2");
    });

    await act(async () => {
      screen.getByRole("button", { name: "Read all" }).click();
    });
    await waitFor(() => {
      expect(screen.getByTestId("count")).toHaveTextContent("0");
    });
  });

  it("stays idle with zero count when disabled", () => {
    const service = makeService();
    render(
      <NotificationsProvider service={service} enabled={false}>
        <Probe />
      </NotificationsProvider>,
    );
    expect(screen.getByTestId("count")).toHaveTextContent("0");
    expect(service.getUnreadCount).not.toHaveBeenCalled();
  });
});
