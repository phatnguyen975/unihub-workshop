import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { BellOff, CheckCheck, RefreshCw } from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";
import {
  btnSecondary,
  notice,
  walletPage,
  walletStatePanel,
} from "@/shared/ui/styles";
import type {
  NotificationFilter,
  NotificationItem,
} from "../model/notification";
import { resolveSafeNotificationRoute } from "../model/notificationLink";
import { NotificationRow } from "./NotificationRow";
import { useNotifications } from "./useNotifications";

export interface NotificationsPageProps {
  role: "STUDENT" | "STAFF" | "ORGANIZER";
  onSessionExpired?: () => void;
}

export function NotificationsPage({
  role,
  onSessionExpired,
}: NotificationsPageProps) {
  const { t } = useLocale();
  const navigate = useNavigate();
  const {
    unreadCount,
    setUnreadCount,
    service,
    readIds,
    allReadAt,
    newEventSeq,
    markAsRead,
    markAllAsRead,
  } = useNotifications();
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorKind, setErrorKind] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const loadFirstPage = useCallback(
    async (activeFilter: NotificationFilter, signal?: AbortSignal) => {
      if (!service) return;
      setLoading(true);
      setErrorKind(null);
      const result = await service.listNotifications(
        { filter: activeFilter, size: 20 },
        signal,
      );
      if (signal?.aborted) return;
      if (result.kind === "ok") {
        setItems(result.data.items);
        setUnreadCount(result.data.unreadCount);
        setNextCursor(result.data.cursor.nextCursor ?? null);
        setHasMore(result.data.cursor.hasMore);
      } else if (result.error.kind === "unauthorized") {
        onSessionExpired?.();
      } else {
        setErrorKind(result.error.kind);
      }
      setLoading(false);
    },
    [onSessionExpired, service, setUnreadCount],
  );

  useEffect(() => {
    if (!service) return;
    const controller = new AbortController();
    void (async () => {
      const result = await service.listNotifications(
        { filter, size: 20 },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (result.kind === "ok") {
        setItems(result.data.items);
        setUnreadCount(result.data.unreadCount);
        setNextCursor(result.data.cursor.nextCursor ?? null);
        setHasMore(result.data.cursor.hasMore);
        setErrorKind(null);
      } else if (result.error.kind === "unauthorized") {
        onSessionExpired?.();
      } else {
        setErrorKind(result.error.kind);
      }
      setLoading(false);
    })();
    return () => controller.abort();
  }, [filter, newEventSeq, onSessionExpired, service, setUnreadCount]);

  const visibleItems = useMemo(() => {
    if (readIds.size === 0 && !allReadAt) return items;
    const isMarkedRead = (item: NotificationItem) =>
      item.isRead ||
      readIds.has(item.id) ||
      (allReadAt !== null && item.createdAt <= allReadAt);

    if (filter === "unread") {
      return items.filter((item) => !isMarkedRead(item));
    }
    return items.map((item) =>
      !item.isRead && isMarkedRead(item)
        ? { ...item, isRead: true, readAt: item.readAt ?? allReadAt }
        : item,
    );
  }, [items, readIds, allReadAt, filter]);

  const handleLoadMore = async () => {
    if (!service || !nextCursor || loadingMore) return;
    setLoadingMore(true);
    const result = await service.listNotifications({
      filter,
      cursor: nextCursor,
      size: 20,
    });
    if (result.kind === "ok") {
      setItems((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        const fresh = result.data.items.filter((x) => !seen.has(x.id));
        return [...prev, ...fresh];
      });
      setUnreadCount(result.data.unreadCount);
      setNextCursor(result.data.cursor.nextCursor ?? null);
      setHasMore(result.data.cursor.hasMore);
    } else if (result.error.kind === "unauthorized") {
      onSessionExpired?.();
    } else if (result.error.kind === "bad-request") {
      void loadFirstPage(filter);
    } else {
      setErrorKind(result.error.kind);
    }
    setLoadingMore(false);
  };

  const handleMarkOne = async (id: string) => {
    setBusyId(id);
    const res = await markAsRead(id);
    if (res?.kind === "error" && res.error.kind === "unauthorized") {
      onSessionExpired?.();
    }
    setBusyId(null);
  };

  const handleMarkAll = async () => {
    setMarkingAll(true);
    const res = await markAllAsRead();
    if (res?.kind === "error" && res.error.kind === "unauthorized") {
      onSessionExpired?.();
    }
    setMarkingAll(false);
  };

  const handleSelect = async (item: NotificationItem) => {
    if (!item.isRead) {
      await markAsRead(item.id);
    }
    const target = resolveSafeNotificationRoute(item, role);
    if (target) {
      navigate(target);
    }
  };

  return (
    <section
      className={`${walletPage} max-w-[820px]`}
      aria-labelledby="page-title"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            id="page-title"
            tabIndex={-1}
            className="m-0 text-2xl font-bold text-ink"
          >
            {t("notificationsTitle")}
          </h1>
          <p className="mt-1 mb-0 text-sm text-muted">
            {unreadCount > 0
              ? t("notificationsUnreadSummary").replace(
                  "{count}",
                  String(unreadCount),
                )
              : t("notificationsAllCaughtUp")}
          </p>
        </div>

        <button
          type="button"
          className={`${btnSecondary} cursor-pointer disabled:cursor-not-allowed disabled:opacity-50`}
          disabled={unreadCount === 0 || markingAll}
          onClick={() => void handleMarkAll()}
        >
          <CheckCheck size={16} aria-hidden="true" />
          {t("notificationsMarkAllRead")}
        </button>
      </div>

      <div
        className="mb-4 flex flex-wrap gap-2"
        role="group"
        aria-label={t("notificationsFilterLabel")}
      >
        {(["all", "unread"] as const).map((tab) => {
          const active = filter === tab;
          return (
            <button
              key={tab}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(tab)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "bg-brand text-white"
                  : "border border-line bg-surface text-muted hover:bg-canvas hover:text-ink"
              }`}
            >
              {tab === "all"
                ? t("notificationsTabAll")
                : t("notificationsTabUnread")}
            </button>
          );
        })}
      </div>

      {errorKind && (
        <div
          className={`${notice} mb-4 flex items-center justify-between gap-3`}
          role="alert"
        >
          <span>{t("notificationsLoadError")}</span>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-brand"
            onClick={() => void loadFirstPage(filter)}
          >
            <RefreshCw size={13} aria-hidden="true" />
            {t("retry")}
          </button>
        </div>
      )}

      {loading ? (
        <div className={walletStatePanel} role="status">
          <p className="m-0 text-sm text-muted">{t("notificationsLoading")}</p>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className={`${walletStatePanel} flex flex-col items-center gap-2`}>
          <BellOff size={28} className="text-muted" aria-hidden="true" />
          <p className="m-0 text-sm font-medium text-ink">
            {filter === "unread"
              ? t("notificationsAllCaughtUp")
              : t("notificationsEmpty")}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleItems.map((item) => (
            <NotificationRow
              key={item.id}
              item={item}
              busy={busyId === item.id}
              onSelect={(target) => void handleSelect(target)}
              onMarkRead={(id) => void handleMarkOne(id)}
            />
          ))}
        </div>
      )}

      {hasMore && !loading && (
        <div className="mt-3 text-center">
          <button
            type="button"
            className={btnSecondary}
            disabled={loadingMore}
            onClick={() => void handleLoadMore()}
          >
            {loadingMore
              ? t("notificationsLoading")
              : t("notificationsLoadMore")}
          </button>
        </div>
      )}
    </section>
  );
}
