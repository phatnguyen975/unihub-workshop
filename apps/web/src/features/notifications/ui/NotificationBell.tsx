import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Bell, CheckCheck } from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";
import {
  formatUnreadBadge,
  type NotificationItem,
} from "../model/notification";
import { resolveSafeNotificationRoute } from "../model/notificationLink";
import { NotificationRow } from "./NotificationRow";
import { useNotifications } from "./useNotifications";

export interface NotificationBellProps {
  role: "STUDENT" | "STAFF" | "ORGANIZER";
  buttonClassName?: string;
}

export function NotificationBell({
  role,
  buttonClassName = "",
}: NotificationBellProps) {
  const { t } = useLocale();
  const navigate = useNavigate();
  const {
    unreadCount,
    setUnreadCount,
    service,
    lastReadEvent,
    newEventSeq,
    markAsRead,
    markAllAsRead,
  } = useNotifications();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const badge = formatUnreadBadge(unreadCount);

  const loadPreview = useCallback(async () => {
    if (!service) return;
    setLoading(true);
    setError(false);
    const result = await service.listNotifications({ size: 5 });
    if (result.kind === "ok") {
      setItems(result.data.items);
      setUnreadCount(result.data.unreadCount);
    } else {
      setError(true);
    }
    setLoading(false);
  }, [service, setUnreadCount]);

  useEffect(() => {
    if (!open || !service) return;
    let cancelled = false;
    void (async () => {
      const result = await service.listNotifications({ size: 5 });
      if (cancelled) return;
      if (result.kind === "ok") {
        setItems(result.data.items);
        setUnreadCount(result.data.unreadCount);
        setError(false);
      } else {
        setError(true);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, service, setUnreadCount, newEventSeq]);

  const visibleItems = useMemo(() => {
    if (!lastReadEvent) return items;
    return items.map((item) => {
      if (lastReadEvent.all) {
        return item.isRead
          ? item
          : { ...item, isRead: true, readAt: lastReadEvent.readAt ?? item.readAt };
      }
      if (lastReadEvent.id && item.id === lastReadEvent.id) {
        return {
          ...item,
          isRead: true,
          readAt: lastReadEvent.readAt ?? item.readAt,
        };
      }
      return item;
    });
  }, [items, lastReadEvent]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const handleMarkOne = async (id: string) => {
    setBusyId(id);
    await markAsRead(id);
    setBusyId(null);
  };

  const handleMarkAll = async () => {
    setMarkingAll(true);
    await markAllAsRead();
    setMarkingAll(false);
  };

  const handleSelect = async (item: NotificationItem) => {
    if (!item.isRead) {
      await markAsRead(item.id);
    }
    const target = resolveSafeNotificationRoute(item, role);
    if (target) {
      setOpen(false);
      navigate(target);
    }
  };

  return (
    <div
      className="relative"
      ref={rootRef}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          triggerRef.current?.focus();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`relative ${buttonClassName}`}
        aria-label={t("notificationsTitle")}
        aria-expanded={open}
        aria-controls="notifications-popover"
        onClick={() => setOpen((prev) => !prev)}
      >
        <Bell aria-hidden="true" />
        {badge && (
          <span
            data-testid="notification-badge"
            className="absolute -top-1 -right-1 grid min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[10px] leading-[18px] font-bold text-white"
          >
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div
          id="notifications-popover"
          role="dialog"
          aria-label={t("notificationsTitle")}
          className="absolute right-0 top-[calc(100%+8px)] z-[10] w-[min(360px,calc(100vw-24px))] rounded-2xl border border-line bg-surface p-3 shadow-[0_12px_32px_#1621421a]"
        >
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <h2 className="m-0 text-sm font-semibold text-ink">
              {t("notificationsTitle")}
            </h2>
            <button
              type="button"
              disabled={unreadCount === 0 || markingAll}
              onClick={() => void handleMarkAll()}
              className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-md border-0 bg-transparent px-2 text-xs font-medium text-brand hover:bg-tint disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent"
            >
              <CheckCheck size={14} aria-hidden="true" />
              {t("notificationsMarkAllRead")}
            </button>
          </div>

          <div className="max-h-[340px] space-y-1.5 overflow-y-auto">
            {loading && items.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">
                {t("notificationsLoading")}
              </p>
            ) : error ? (
              <div className="py-6 text-center" role="alert">
                <p className="m-0 text-xs text-muted">
                  {t("notificationsLoadError")}
                </p>
                <button
                  type="button"
                  onClick={() => void loadPreview()}
                  className="mt-2 rounded-md border border-line bg-surface px-3 py-1 text-xs font-medium text-brand hover:bg-tint"
                >
                  {t("retry")}
                </button>
              </div>
            ) : visibleItems.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">
                {t("notificationsEmpty")}
              </p>
            ) : (
              visibleItems.map((item) => (
                <NotificationRow
                  key={item.id}
                  item={item}
                  compact
                  busy={busyId === item.id}
                  onSelect={(target) => void handleSelect(target)}
                  onMarkRead={(id) => void handleMarkOne(id)}
                />
              ))
            )}
          </div>

          <div className="mt-2 border-t border-line pt-2 text-center">
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-9 w-full items-center justify-center rounded-lg text-xs font-semibold text-brand hover:bg-tint hover:no-underline"
            >
              {t("notificationsViewAll")}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
