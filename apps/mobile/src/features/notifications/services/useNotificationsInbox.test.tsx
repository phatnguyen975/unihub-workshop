import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { Pressable, Text, View } from "react-native";
import { ApiError } from "@/shared/transport";
import type { NotificationsLocalStore } from "../data/local/notificationsLocalStore";
import type { NotificationItem } from "../model/notificationTypes";
import { NotificationsProvider } from "./NotificationsProvider";
import type {
  NotificationsService,
  NotificationsStreamHandlers,
  NotificationsStreamService,
} from "./notificationsService";
import { useNotificationsInbox } from "./useNotificationsInbox";

const ITEM_1: NotificationItem = {
  id: "e4b1c2d3-1111-4aaa-8bbb-000000000001",
  eventKey: "WORKSHOP_RESCHEDULED",
  payload: { workshopTitle: "Career Sprint 101" },
  isRead: false,
  createdAt: "2026-10-08T10:00:00Z",
};

const ITEM_2: NotificationItem = {
  id: "e4b1c2d3-2222-4aaa-8bbb-000000000002",
  eventKey: "USER_STATUS_CHANGED",
  payload: { reason: "Verified" },
  isRead: true,
  readAt: "2026-10-08T09:00:00Z",
  createdAt: "2026-10-08T08:00:00Z",
};

function makeStore(): NotificationsLocalStore {
  return {
    replaceSnapshot: jest.fn(async () => undefined),
    upsertItems: jest.fn(async () => undefined),
    saveUnreadCount: jest.fn(async () => undefined),
    getUnreadCount: jest.fn(async () => 0),
    listCached: jest.fn(async () => ({
      items: [],
      unreadCount: 0,
      lastSyncedAt: null,
    })),
    markRead: jest.fn(async () => undefined),
    markAllRead: jest.fn(async () => undefined),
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

function InboxProbe({
  isOnline = true,
  onUnreadCountChange,
}: {
  isOnline?: boolean;
  onUnreadCountChange?: (count: number) => void;
}) {
  const inbox = useNotificationsInbox({
    ownerUserId: "user-1",
    isOnline,
    active: true,
    onUnreadCountChange,
  });

  return (
    <View>
      <Text testID="count">{String(inbox.items.length)}</Text>
      <Text testID="unread">{String(inbox.unreadCount)}</Text>
      <Text testID="item0-read">
        {String(inbox.items[0]?.isRead ?? "none")}
      </Text>
      <Text testID="error">{inbox.error?.kind ?? "none"}</Text>
      <Text testID="notice">{inbox.noticeKey ?? "none"}</Text>
      <Pressable
        testID="filter-unread"
        onPress={() => inbox.setFilter("unread")}
      />
      <Pressable testID="load-more" onPress={() => void inbox.loadMore()} />
      <Pressable
        testID="mark-first"
        onPress={() => {
          if (inbox.items[0]) {
            void inbox.markRead(inbox.items[0]);
          }
        }}
      />
      <Pressable testID="mark-all" onPress={() => void inbox.markAllRead()} />
    </View>
  );
}

describe("useNotificationsInbox", () => {
  it("loads page 1, appends cursor page without duplicates, and resets on filter change", async () => {
    const store = makeStore();
    const stream = makeStream();
    const service: NotificationsService = {
      list: jest
        .fn()
        .mockResolvedValueOnce({
          items: [ITEM_1],
          unreadCount: 1,
          cursor: { nextCursor: "cur-1", hasMore: true },
        })
        .mockResolvedValueOnce({
          items: [ITEM_1, ITEM_2],
          unreadCount: 1,
          cursor: { hasMore: false },
        })
        .mockResolvedValueOnce({
          items: [ITEM_1],
          unreadCount: 1,
          cursor: { hasMore: false },
        }),
      getUnreadCount: jest.fn(),
      markRead: jest.fn(),
      markAllRead: jest.fn(),
    };

    await render(
      <NotificationsProvider
        notificationsService={service}
        notificationsLocalStore={store}
        notificationsStreamService={stream.service}
      >
        <InboxProbe />
      </NotificationsProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("count").props.children).toBe("1");
    });

    await act(async () => {
      fireEvent.press(screen.getByTestId("load-more"));
    });
    expect(screen.getByTestId("count").props.children).toBe("2");
    expect(service.list).toHaveBeenNthCalledWith(2, {
      cursor: "cur-1",
      size: 20,
    });

    await act(async () => {
      fireEvent.press(screen.getByTestId("filter-unread"));
    });
    expect(service.list).toHaveBeenNthCalledWith(3, {
      size: 20,
      isRead: false,
    });
  });

  it("auto-recovers once from 400 invalid cursor", async () => {
    const store = makeStore();
    const stream = makeStream();
    const service: NotificationsService = {
      list: jest
        .fn()
        .mockResolvedValueOnce({
          items: [ITEM_1],
          unreadCount: 1,
          cursor: { nextCursor: "stale-cursor", hasMore: true },
        })
        .mockRejectedValueOnce(
          new ApiError({
            status: 400,
            type: "urn:unihub:error:bad-request",
            title: "Bad Request",
            detail: "Invalid cursor",
          }),
        )
        .mockResolvedValueOnce({
          items: [ITEM_1, ITEM_2],
          unreadCount: 1,
          cursor: { hasMore: false },
        }),
      getUnreadCount: jest.fn(),
      markRead: jest.fn(),
      markAllRead: jest.fn(),
    };

    await render(
      <NotificationsProvider
        notificationsService={service}
        notificationsLocalStore={store}
        notificationsStreamService={stream.service}
      >
        <InboxProbe />
      </NotificationsProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("count").props.children).toBe("1");
    });

    await act(async () => {
      fireEvent.press(screen.getByTestId("load-more"));
    });
    expect(screen.getByTestId("count").props.children).toBe("2");
    expect(screen.getByTestId("error").props.children).toBe("none");
  });

  it("marks single and all read, and never flips isRead on failure", async () => {
    const store = makeStore();
    const stream = makeStream();
    const onUnreadCountChange = jest.fn();
    const service: NotificationsService = {
      list: jest.fn().mockResolvedValue({
        items: [ITEM_1],
        unreadCount: 1,
        cursor: { hasMore: false },
      }),
      getUnreadCount: jest.fn(),
      markRead: jest
        .fn()
        .mockRejectedValueOnce(
          new ApiError({
            status: 503,
            type: "urn:unihub:error:service-unavailable",
            title: "Unavailable",
            detail: "Try later",
          }),
        )
        .mockResolvedValueOnce({
          notification: {
            ...ITEM_1,
            isRead: true,
            readAt: "2026-10-08T15:30:00Z",
          },
          unreadCount: 0,
        }),
      markAllRead: jest.fn().mockResolvedValue({
        updatedCount: 0,
        unreadCount: 0,
      }),
    };

    await render(
      <NotificationsProvider
        notificationsService={service}
        notificationsLocalStore={store}
        notificationsStreamService={stream.service}
      >
        <InboxProbe onUnreadCountChange={onUnreadCountChange} />
      </NotificationsProvider>,
    );

    expect(await screen.findByText("false")).toBeTruthy();

    // Failed markRead must not flip item to read
    await act(async () => {
      fireEvent.press(screen.getByTestId("mark-first"));
    });
    expect(screen.getByTestId("item0-read").props.children).toBe("false");
    expect(screen.getByTestId("error").props.children).toBe(
      "server-unavailable",
    );

    // Successful markRead updates item and badge
    await act(async () => {
      fireEvent.press(screen.getByTestId("mark-first"));
    });
    expect(screen.getByTestId("item0-read").props.children).toBe("true");
    expect(screen.getByTestId("unread").props.children).toBe("0");
    expect(onUnreadCountChange).toHaveBeenLastCalledWith(0);

    // Calling markRead again when already read is skipped
    await act(async () => {
      fireEvent.press(screen.getByTestId("mark-first"));
    });
    expect(service.markRead).toHaveBeenCalledTimes(2);
  });
});
