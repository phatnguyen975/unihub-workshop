import { act, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import type { NotificationsLocalStore } from "../data/local/notificationsLocalStore";
import { NotificationsProvider } from "./NotificationsProvider";
import type {
  NotificationsService,
  NotificationsStreamHandlers,
  NotificationsStreamService,
} from "./notificationsService";
import { useNotificationsUnreadCount } from "./useNotificationsUnreadCount";

function makeStore(initial = 0): NotificationsLocalStore {
  let count = initial;
  return {
    replaceSnapshot: jest.fn(async () => undefined),
    upsertItems: jest.fn(async () => undefined),
    saveUnreadCount: jest.fn(async (_u: string, next: number) => {
      count = next;
    }),
    getUnreadCount: jest.fn(async () => count),
    listCached: jest.fn(async () => ({
      items: [],
      unreadCount: count,
      lastSyncedAt: null,
    })),
    markRead: jest.fn(async () => undefined),
    markAllRead: jest.fn(async () => undefined),
  };
}

function makeService(unreadCount = 4): NotificationsService & {
  getUnreadCount: jest.Mock;
} {
  return {
    list: jest.fn(),
    getUnreadCount: jest.fn(async () => ({ unreadCount })),
    markRead: jest.fn(),
    markAllRead: jest.fn(),
  };
}

function makeStream(): {
  service: NotificationsStreamService;
  emit: (fn: (h: NotificationsStreamHandlers) => void) => void;
} {
  let captured: NotificationsStreamHandlers | null = null;
  return {
    service: {
      subscribe(handlers) {
        captured = handlers;
        return () => {
          captured = null;
        };
      },
    },
    emit(fn) {
      if (captured) {
        fn(captured);
      }
    },
  };
}

function BadgeProbe({
  ownerUserId,
  isOnline,
}: {
  ownerUserId: string | null;
  isOnline: boolean;
}) {
  const { unreadCount } = useNotificationsUnreadCount({
    ownerUserId,
    isOnline,
  });
  return <Text testID="badge">{String(unreadCount)}</Text>;
}

describe("useNotificationsUnreadCount", () => {
  it("hydrates from SQLite, fetches remote unread count, and reacts to SSE events", async () => {
    const store = makeStore(2);
    const service = makeService(5);
    const stream = makeStream();

    await render(
      <NotificationsProvider
        notificationsService={service}
        notificationsLocalStore={store}
        notificationsStreamService={stream.service}
      >
        <BadgeProbe ownerUserId="user-1" isOnline={true} />
      </NotificationsProvider>,
    );

    expect(await screen.findByText("5")).toBeTruthy();
    expect(store.saveUnreadCount).toHaveBeenCalledWith(
      "user-1",
      5,
      expect.any(String),
    );

    // notification.read updates badge directly
    await act(async () => {
      stream.emit((h) =>
        h.onNotificationRead?.({
          id: "e4b1c2d3-1111-4aaa-8bbb-000000000001",
          all: false,
          unreadCount: 3,
          readAt: "2026-10-08T15:00:00Z",
        }),
      );
    });
    expect(screen.getByTestId("badge").props.children).toBe("3");

    // notification.new triggers REST refetch
    service.getUnreadCount.mockResolvedValueOnce({ unreadCount: 6 });
    await act(async () => {
      stream.emit((h) =>
        h.onNotificationNew?.({
          id: "e4b1c2d3-9999-4aaa-8bbb-000000000009",
          title: "New Workshop",
          type: "STAFF_ASSIGNED_TO_WORKSHOP",
          createdAt: "2026-10-08T16:00:00Z",
        }),
      );
    });
    expect(await screen.findByText("6")).toBeTruthy();
  });

  it("resets unread count to 0 when ownerUserId is null", async () => {
    const store = makeStore(9);
    const service = makeService(9);
    const stream = makeStream();

    await render(
      <NotificationsProvider
        notificationsService={service}
        notificationsLocalStore={store}
        notificationsStreamService={stream.service}
      >
        <BadgeProbe ownerUserId={null} isOnline={true} />
      </NotificationsProvider>,
    );

    expect(screen.getByTestId("badge").props.children).toBe("0");
    expect(service.getUnreadCount).not.toHaveBeenCalled();
  });
});
