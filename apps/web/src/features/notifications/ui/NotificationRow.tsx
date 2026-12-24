import {
  Bell,
  CalendarClock,
  Check,
  FileCheck2,
  ShieldAlert,
  TicketCheck,
  UserCheck,
} from "lucide-react";
import { formatDateTime } from "@/shared/lib/format";
import { useLocale } from "@/shared/ui/useLocale";
import type {
  NotificationCategory,
  NotificationItem,
} from "../model/notification";
import { resolveNotificationCopy } from "../model/notificationCopy";

const CATEGORY_ICON: Record<NotificationCategory, typeof Bell> = {
  workshop: CalendarClock,
  registration: TicketCheck,
  staff: UserCheck,
  account: ShieldAlert,
  file: FileCheck2,
  system: Bell,
};

export interface NotificationRowProps {
  item: NotificationItem;
  compact?: boolean;
  busy?: boolean;
  onSelect: (item: NotificationItem) => void;
  onMarkRead?: (id: string) => void;
}

export function NotificationRow({
  item,
  compact = false,
  busy = false,
  onSelect,
  onMarkRead,
}: NotificationRowProps) {
  const { locale, t } = useLocale();
  const copy = resolveNotificationCopy(item, locale === "vi" ? "vi" : "en");
  const Icon = CATEGORY_ICON[copy.category];

  return (
    <div
      className={`group flex items-start gap-3 transition-colors ${
        compact
          ? "rounded-lg px-2.5 py-2.5"
          : "rounded-xl border border-line px-4 py-3.5"
      } ${
        item.isRead
          ? "bg-surface hover:bg-tint/40"
          : "bg-tint/45 hover:bg-tint/70"
      }`}
    >
      <div
        className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-surface ${
          item.isRead ? "text-muted" : "text-brand"
        }`}
        aria-hidden="true"
      >
        <Icon size={17} />
      </div>
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="min-w-0 flex-1 border-0 bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:outline-brand"
      >
        <div className="flex items-center gap-2">
          <span
            className={`truncate text-sm ${
              item.isRead ? "font-medium text-ink" : "font-semibold text-ink"
            }`}
          >
            {copy.title}
          </span>
          {!item.isRead && (
            <span
              className="size-2 shrink-0 rounded-full bg-brand"
              aria-label={t("notificationsUnreadDot")}
            />
          )}
        </div>
        <p
          className={`mt-0.5 text-muted ${
            compact ? "line-clamp-2 text-xs" : "text-sm"
          }`}
        >
          {copy.summary}
        </p>
        <time
          className="mt-1 block text-xs text-muted/90"
          dateTime={item.createdAt}
        >
          {formatDateTime(item.createdAt, locale)}
        </time>
      </button>
      {!item.isRead && onMarkRead && (
        <button
          type="button"
          disabled={busy}
          onClick={(event) => {
            event.stopPropagation();
            onMarkRead(item.id);
          }}
          aria-label={t("notificationsMarkRead")}
          title={t("notificationsMarkRead")}
          className="grid size-8 shrink-0 cursor-pointer place-items-center self-center rounded-full border border-line/80 bg-surface text-muted transition-colors hover:border-brand hover:bg-tint hover:text-brand focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Check size={14} strokeWidth={2.25} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
