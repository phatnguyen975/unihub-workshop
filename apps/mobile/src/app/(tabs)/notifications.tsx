import { useCallback, useState } from "react";
import { useFocusEffect, useRouter, type Href } from "expo-router";
import type { TranslationKey } from "@/shared/i18n";
import { useNetworkStatus } from "@/shared/platform";
import { ApiError } from "@/shared/transport";
import { useAuth } from "@/features/auth";
import {
  NotificationsInboxScreen,
  useNotificationsInbox,
  type NotificationItem,
} from "@/features/notifications";
import { useWorkshopsServices } from "@/features/workshops";

export default function NotificationsRoute() {
  const router = useRouter();
  const { state } = useAuth();
  const { isOnline } = useNetworkStatus();
  const { workshopsService, localStore } = useWorkshopsServices();
  const ownerUserId = state.status === "authenticated" ? state.user.id : null;
  const [isFocused, setIsFocused] = useState(true);
  const [navigationNoticeKey, setNavigationNoticeKey] =
    useState<TranslationKey | null>(null);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => {
        setIsFocused(false);
      };
    }, []),
  );

  const inbox = useNotificationsInbox({
    ownerUserId,
    isOnline,
    active: isFocused,
  });

  const handleItemPress = useCallback(
    async (item: NotificationItem, workshopId: string | null) => {
      setNavigationNoticeKey(null);
      if (!item.isRead && isOnline) {
        await inbox.markRead(item);
      }

      if (!workshopId || !ownerUserId) {
        return;
      }

      const cached = await localStore.getCachedById(ownerUserId, workshopId);
      if (!isOnline) {
        if (cached) {
          router.push(`/workshops/${encodeURIComponent(workshopId)}` as Href);
        } else {
          setNavigationNoticeKey("notifications.notice.workshopOffline");
        }
        return;
      }

      if (cached) {
        router.push(`/workshops/${encodeURIComponent(workshopId)}` as Href);
        return;
      }

      try {
        const fresh = await workshopsService.getAssignedDetail(workshopId);
        await localStore.upsertWorkshops(
          ownerUserId,
          [fresh],
          new Date().toISOString(),
        );
        router.push(`/workshops/${encodeURIComponent(workshopId)}` as Href);
      } catch (err) {
        if (
          err instanceof ApiError &&
          (err.status === 403 || err.status === 404)
        ) {
          setNavigationNoticeKey("notifications.notice.workshopUnassigned");
          return;
        }
        setNavigationNoticeKey("notifications.notice.workshopOffline");
      }
    },
    [inbox, isOnline, localStore, ownerUserId, router, workshopsService],
  );

  const activeNoticeKey = navigationNoticeKey ?? inbox.noticeKey;

  return (
    <NotificationsInboxScreen
      items={inbox.items}
      unreadCount={inbox.unreadCount}
      filter={inbox.filter}
      isOnline={isOnline}
      hasMore={inbox.hasMore}
      lastSyncedAt={inbox.lastSyncedAt}
      loading={inbox.loading}
      refreshing={inbox.refreshing}
      loadingMore={inbox.loadingMore}
      markingAll={inbox.markingAll}
      error={inbox.error}
      noticeKey={activeNoticeKey}
      onFilterChange={(next) => {
        setNavigationNoticeKey(null);
        inbox.setFilter(next);
      }}
      onRefresh={() => {
        setNavigationNoticeKey(null);
        void inbox.refresh();
      }}
      onLoadMore={() => {
        void inbox.loadMore();
      }}
      onMarkAllRead={() => {
        setNavigationNoticeKey(null);
        void inbox.markAllRead();
      }}
      onItemPress={(item, workshopId) => {
        void handleItemPress(item, workshopId);
      }}
      onDismissNotice={() => {
        setNavigationNoticeKey(null);
        inbox.clearNotice();
      }}
    />
  );
}
