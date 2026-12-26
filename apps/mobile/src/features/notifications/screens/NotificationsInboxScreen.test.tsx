import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { I18nProvider } from "@/shared/i18n";
import { ThemeProvider } from "@/shared/theme";
import type { NotificationItem } from "../model/notificationTypes";
import {
  NotificationsInboxScreen,
  type NotificationsInboxScreenProps,
} from "./NotificationsInboxScreen";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "light" },
}));

const WORKSHOP_ID = "8e4b9b3b-9c1a-4a8d-9f6b-3c8b7f9f2c10";

const UNREAD_ITEM: NotificationItem = {
  id: "e4b1c2d3-1111-4aaa-8bbb-000000000001",
  eventKey: "STAFF_ASSIGNED_TO_WORKSHOP",
  payload: { workshopId: WORKSHOP_ID, workshopTitle: "Cloud Architecture" },
  isRead: false,
  createdAt: "2026-10-08T10:00:00Z",
};

const READ_ITEM: NotificationItem = {
  id: "e4b1c2d3-2222-4aaa-8bbb-000000000002",
  eventKey: "USER_STATUS_CHANGED",
  payload: { reason: "Verified" },
  isRead: true,
  readAt: "2026-10-08T09:00:00Z",
  createdAt: "2026-10-08T08:00:00Z",
};

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

async function renderScreen(
  overrides: Partial<NotificationsInboxScreenProps> = {},
) {
  const props: NotificationsInboxScreenProps = {
    items: [UNREAD_ITEM, READ_ITEM],
    unreadCount: 1,
    filter: "all",
    isOnline: true,
    hasMore: false,
    lastSyncedAt: "2026-10-08T12:00:00Z",
    loading: false,
    refreshing: false,
    loadingMore: false,
    markingAll: false,
    error: null,
    noticeKey: null,
    onFilterChange: jest.fn(),
    onRefresh: jest.fn(),
    onLoadMore: jest.fn(),
    onMarkAllRead: jest.fn(),
    onItemPress: jest.fn(),
    onDismissNotice: jest.fn(),
    ...overrides,
  };

  await render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <ThemeProvider initialPreference="light">
        <I18nProvider initialLocale="en">
          <NotificationsInboxScreen {...props} />
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );

  return props;
}

describe("NotificationsInboxScreen", () => {
  it("renders unread and read notifications, handles tap and mark-all", async () => {
    const props = await renderScreen();

    expect(screen.getByText("Notifications")).toBeTruthy();
    expect(screen.getByText("Assigned to workshop")).toBeTruthy();
    expect(screen.getByText("Account update")).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByText("Assigned to workshop"));
    });
    expect(props.onItemPress).toHaveBeenCalledWith(UNREAD_ITEM, WORKSHOP_ID);

    await act(async () => {
      fireEvent.press(screen.getByText("Mark all read"));
    });
    expect(props.onMarkAllRead).toHaveBeenCalledTimes(1);
  });

  it("switches filter chips and renders empty unread state with clear filter CTA", async () => {
    const props = await renderScreen({
      items: [],
      unreadCount: 0,
      filter: "unread",
    });

    expect(screen.getByText("No unread notifications.")).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByText("Show all notifications"));
    });
    expect(props.onFilterChange).toHaveBeenCalledWith("all");
  });

  it("renders offline banner and disables mark all read when offline", async () => {
    const props = await renderScreen({ isOnline: false, unreadCount: 2 });

    expect(
      screen.getByText(
        "Offline — Showing cached notifications. Actions require connection.",
      ),
    ).toBeTruthy();

    const markAll = screen.getByLabelText("Mark all notifications as read");
    expect(markAll.props.accessibilityState?.disabled).toBe(true);
    await act(async () => {
      fireEvent.press(markAll);
    });
    expect(props.onMarkAllRead).not.toHaveBeenCalled();
  });

  it("renders error banner with retry button", async () => {
    const props = await renderScreen({
      error: {
        kind: "rate-limited",
        messageKey: "notifications.error.rateLimited",
        canRetry: true,
        closeStream: false,
        shouldResetCursor: false,
        retryAfterSeconds: 10,
      },
    });

    expect(
      screen.getByText(
        "Too many requests. Please wait before retrying. Try again in 10s.",
      ),
    ).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByText("Retry"));
    });
    expect(props.onRefresh).toHaveBeenCalledTimes(1);
  });

  it("renders load more button when hasMore is true", async () => {
    const props = await renderScreen({ hasMore: true });

    await act(async () => {
      fireEvent.press(screen.getByText("Load more"));
    });
    expect(props.onLoadMore).toHaveBeenCalledTimes(1);
  });
});
