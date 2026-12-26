import { useCallback, useEffect, useRef, useState } from "react";
import type { TranslationKey } from "@/shared/i18n";
import {
  mapNotificationError,
  type MappedNotificationError,
} from "../model/notificationErrorMapper";
import type {
  NotificationFilter,
  NotificationItem,
} from "../model/notificationTypes";
import { useNotificationsServices } from "./NotificationsProvider";

const DEFAULT_PAGE_SIZE = 20;

export interface UseNotificationsInboxOptions {
  readonly ownerUserId: string | null;
  readonly isOnline: boolean;
  readonly active: boolean;
  readonly onUnreadCountChange?: (count: number) => void;
}

export interface UseNotificationsInboxResult {
  readonly filter: NotificationFilter;
  readonly setFilter: (next: NotificationFilter) => void;
  readonly items: readonly NotificationItem[];
  readonly unreadCount: number;
  readonly hasMore: boolean;
  readonly lastSyncedAt: string | null;
  readonly loading: boolean;
  readonly refreshing: boolean;
  readonly loadingMore: boolean;
  readonly markingAll: boolean;
  readonly error: MappedNotificationError | null;
  readonly noticeKey: TranslationKey | null;
  readonly clearNotice: () => void;
  readonly refresh: () => Promise<void>;
  readonly loadMore: () => Promise<void>;
  readonly markRead: (item: NotificationItem) => Promise<void>;
  readonly markAllRead: () => Promise<void>;
}

function mergeUniqueById(
  existing: readonly NotificationItem[],
  incoming: readonly NotificationItem[],
): NotificationItem[] {
  const seen = new Set(existing.map((item) => item.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export function useNotificationsInbox({
  ownerUserId,
  isOnline,
  active,
  onUnreadCountChange,
}: UseNotificationsInboxOptions): UseNotificationsInboxResult {
  const {
    notificationsService,
    notificationsLocalStore,
    notificationsStreamService,
  } = useNotificationsServices();

  const [filter, setFilterState] = useState<NotificationFilter>("all");
  const [items, setItems] = useState<readonly NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | undefined>(undefined);
  const [hasMore, setHasMore] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<MappedNotificationError | null>(null);
  const [noticeKey, setNoticeKey] = useState<TranslationKey | null>(null);

  const inFlightRef = useRef(false);
  const queuedRefreshRef = useRef(false);
  const hasOpenedOnceRef = useRef(false);
  const wasDisconnectedRef = useRef(false);
  const hasLoadedOnceRef = useRef(false);

  const updateUnread = useCallback(
    (next: number) => {
      const normalized = Math.max(0, next);
      setUnreadCount(normalized);
      onUnreadCountChange?.(normalized);
    },
    [onUnreadCountChange],
  );

  const loadPage = useCallback(
    async (
      mode: "initial" | "refresh" | "more",
      targetFilter: NotificationFilter,
      initialCursor?: string,
    ) => {
      if (!ownerUserId || !isOnline) {
        return;
      }
      if (inFlightRef.current) {
        if (mode !== "more") {
          queuedRefreshRef.current = true;
        }
        return;
      }

      inFlightRef.current = true;
      let activeMode = mode;
      let cursor = initialCursor;
      let allowCursorReset = true;

      if (activeMode === "initial") {
        setLoading((prev) => prev || !hasLoadedOnceRef.current);
      } else if (activeMode === "refresh") {
        setRefreshing(true);
      } else {
        setLoadingMore(true);
      }

      try {
        while (true) {
          try {
            const page = await notificationsService.list({
              size: DEFAULT_PAGE_SIZE,
              ...(targetFilter === "unread" ? { isRead: false } : {}),
              ...(cursor ? { cursor } : {}),
            });
            const syncedAt = new Date().toISOString();
            hasLoadedOnceRef.current = true;
            setError(null);
            setLastSyncedAt(syncedAt);
            setNextCursor(page.cursor.nextCursor);
            setHasMore(page.cursor.hasMore);
            updateUnread(page.unreadCount);

            if (activeMode === "more") {
              setItems((prev) => mergeUniqueById(prev, page.items));
              if (targetFilter === "all") {
                await notificationsLocalStore.upsertItems(
                  ownerUserId,
                  page.items,
                  page.unreadCount,
                  syncedAt,
                );
              }
            } else {
              setItems(page.items);
              if (targetFilter === "all") {
                await notificationsLocalStore.replaceSnapshot(
                  ownerUserId,
                  page.items,
                  page.unreadCount,
                  syncedAt,
                );
              } else {
                await notificationsLocalStore.saveUnreadCount(
                  ownerUserId,
                  page.unreadCount,
                  syncedAt,
                );
              }
            }
            if (queuedRefreshRef.current) {
              queuedRefreshRef.current = false;
              activeMode = "refresh";
              cursor = undefined;
              continue;
            }
            break;
          } catch (err) {
            const mapped = mapNotificationError(err);
            if (mapped.shouldResetCursor && cursor && allowCursorReset) {
              allowCursorReset = false;
              cursor = undefined;
              activeMode = "refresh";
              continue;
            }
            setError(mapped);
            queuedRefreshRef.current = false;
            break;
          }
        }
      } finally {
        inFlightRef.current = false;
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [
      isOnline,
      notificationsLocalStore,
      notificationsService,
      ownerUserId,
      updateUnread,
    ],
  );

  useEffect(() => {
    if (!ownerUserId) {
      return;
    }

    let mounted = true;
    void notificationsLocalStore
      .listCached(ownerUserId, filter)
      .then((cached) => {
        if (!mounted) {
          return;
        }
        setItems(cached.items);
        updateUnread(cached.unreadCount);
        setLastSyncedAt(cached.lastSyncedAt);
      });

    if (active && isOnline) {
      void loadPage("initial", filter);
    }

    return () => {
      mounted = false;
    };
  }, [
    active,
    filter,
    isOnline,
    loadPage,
    notificationsLocalStore,
    ownerUserId,
    updateUnread,
  ]);

  useEffect(() => {
    if (!ownerUserId || !active || !isOnline) {
      hasOpenedOnceRef.current = false;
      wasDisconnectedRef.current = false;
      return;
    }
    return notificationsStreamService.subscribe({
      onNotificationNew: () => {
        void loadPage("refresh", filter);
      },
      onNotificationRead: (event) => {
        updateUnread(event.unreadCount);
        if (event.all) {
          setItems((prev) =>
            filter === "unread"
              ? []
              : prev.map((item) => ({
                  ...item,
                  isRead: true,
                  readAt: item.readAt ?? event.readAt,
                })),
          );
          void notificationsLocalStore.markAllRead(ownerUserId, event.readAt);
        } else if (event.id) {
          const targetId = event.id;
          setItems((prev) => {
            if (filter === "unread") {
              return prev.filter((item) => item.id !== targetId);
            }
            return prev.map((item) =>
              item.id === targetId
                ? { ...item, isRead: true, readAt: event.readAt }
                : item,
            );
          });
          void notificationsLocalStore.markRead(
            ownerUserId,
            targetId,
            event.readAt,
            event.unreadCount,
          );
        }
      },
      onConnectionStateChange: (state) => {
        if (state === "connected") {
          if (wasDisconnectedRef.current) {
            wasDisconnectedRef.current = false;
            void loadPage("refresh", filter);
          }
          hasOpenedOnceRef.current = true;
        } else if (
          hasOpenedOnceRef.current &&
          (state === "reconnecting" || state === "error")
        ) {
          wasDisconnectedRef.current = true;
        }
      },
    });
  }, [
    active,
    filter,
    isOnline,
    loadPage,
    notificationsLocalStore,
    notificationsStreamService,
    ownerUserId,
    updateUnread,
  ]);

  const setFilter = useCallback((next: NotificationFilter) => {
    setNextCursor(undefined);
    setHasMore(false);
    setError(null);
    setFilterState(next);
  }, []);

  const refresh = useCallback(async () => {
    setNextCursor(undefined);
    await loadPage("refresh", filter);
  }, [filter, loadPage]);

  const loadMore = useCallback(async () => {
    if (!hasMore || !nextCursor || loadingMore || refreshing) {
      return;
    }
    await loadPage("more", filter, nextCursor);
  }, [filter, hasMore, loadPage, loadingMore, nextCursor, refreshing]);

  const markRead = useCallback(
    async (item: NotificationItem) => {
      if (!ownerUserId || item.isRead || !isOnline) {
        return;
      }
      try {
        const result = await notificationsService.markRead(item.id);
        setError(null);
        updateUnread(result.unreadCount);
        setItems((prev) => {
          if (filter === "unread") {
            return prev.filter((entry) => entry.id !== item.id);
          }
          return prev.map((entry) =>
            entry.id === item.id ? result.notification : entry,
          );
        });
        await notificationsLocalStore.markRead(
          ownerUserId,
          item.id,
          result.notification.readAt ?? new Date().toISOString(),
          result.unreadCount,
        );
      } catch (err) {
        const mapped = mapNotificationError(err);
        setError(mapped);
        if (mapped.kind === "not-found") {
          setItems((prev) => prev.filter((entry) => entry.id !== item.id));
        }
      }
    },
    [
      filter,
      isOnline,
      notificationsLocalStore,
      notificationsService,
      ownerUserId,
      updateUnread,
    ],
  );

  const markAllRead = useCallback(async () => {
    if (!ownerUserId || !isOnline || markingAll || unreadCount === 0) {
      return;
    }
    setMarkingAll(true);
    try {
      const result = await notificationsService.markAllRead();
      const nowIso = new Date().toISOString();
      setError(null);
      updateUnread(result.unreadCount);
      setItems((prev) =>
        filter === "unread"
          ? []
          : prev.map((entry) => ({
              ...entry,
              isRead: true,
              readAt: entry.readAt ?? nowIso,
            })),
      );
      await notificationsLocalStore.markAllRead(ownerUserId, nowIso);
      setNoticeKey(
        result.updatedCount > 0
          ? "notifications.markAllReadSuccess"
          : "notifications.markAllReadNone",
      );
    } catch (err) {
      setError(mapNotificationError(err));
    } finally {
      setMarkingAll(false);
    }
  }, [
    filter,
    isOnline,
    markingAll,
    notificationsLocalStore,
    notificationsService,
    ownerUserId,
    unreadCount,
    updateUnread,
  ]);

  const clearNotice = useCallback(() => {
    setNoticeKey(null);
  }, []);

  return {
    filter,
    setFilter,
    items: ownerUserId ? items : [],
    unreadCount: ownerUserId ? unreadCount : 0,
    hasMore: ownerUserId ? hasMore : false,
    lastSyncedAt: ownerUserId ? lastSyncedAt : null,
    loading: ownerUserId ? loading : false,
    refreshing: ownerUserId ? refreshing : false,
    loadingMore: ownerUserId ? loadingMore : false,
    markingAll: ownerUserId ? markingAll : false,
    error: ownerUserId ? error : null,
    noticeKey: ownerUserId ? noticeKey : null,
    clearNotice,
    refresh,
    loadMore,
    markRead,
    markAllRead,
  };
}
