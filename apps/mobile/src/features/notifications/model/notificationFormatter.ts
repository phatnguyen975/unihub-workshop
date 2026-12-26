import type { Locale, TranslationKey } from "@/shared/i18n";
import type { NotificationItem } from "./notificationTypes";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WORKSHOP_PATH_UUID_PATTERN =
  /\/workshops\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:[/?#]|$)/i;

export interface FormattedNotificationContent {
  readonly title: string;
  readonly body: string;
}

function readStringField(
  payload: Readonly<Record<string, unknown>>,
  key: string,
): string | null {
  const value = payload[key];
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function resolveNotificationWorkshopId(
  item: Pick<NotificationItem, "payload" | "actionUrl">,
): string | null {
  const payloadWorkshopId = readStringField(item.payload, "workshopId");
  if (payloadWorkshopId && UUID_PATTERN.test(payloadWorkshopId)) {
    return payloadWorkshopId;
  }

  if (item.actionUrl) {
    const match = WORKSHOP_PATH_UUID_PATTERN.exec(item.actionUrl);
    if (match?.[1] && UUID_PATTERN.test(match[1])) {
      return match[1];
    }
  }

  return null;
}

export function formatNotificationContent(
  item: Pick<NotificationItem, "eventKey" | "payload">,
  t: (key: TranslationKey) => string,
): FormattedNotificationContent {
  const workshopTitle = readStringField(item.payload, "workshopTitle");
  const location = readStringField(item.payload, "location");
  const reason = readStringField(item.payload, "reason");

  switch (item.eventKey) {
    case "STAFF_ASSIGNED_TO_WORKSHOP": {
      const title = t("notifications.event.staffAssignedTitle");
      const base = workshopTitle
        ? t("notifications.event.staffAssignedBody").replace(
            "{{workshopTitle}}",
            workshopTitle,
          )
        : t("notifications.event.genericBody");
      const body = location ? `${base} · ${location}` : base;
      return { title, body };
    }
    case "WORKSHOP_RESCHEDULED": {
      const title = t("notifications.event.workshopRescheduledTitle");
      const base = workshopTitle
        ? t("notifications.event.workshopRescheduledBody").replace(
            "{{workshopTitle}}",
            workshopTitle,
          )
        : t("notifications.event.genericBody");
      const body = reason ? `${base} · ${reason}` : base;
      return { title, body };
    }
    case "WORKSHOP_CANCELLED": {
      const title = t("notifications.event.workshopCancelledTitle");
      const base = workshopTitle
        ? t("notifications.event.workshopCancelledBody").replace(
            "{{workshopTitle}}",
            workshopTitle,
          )
        : t("notifications.event.genericBody");
      const body = reason ? `${base} · ${reason}` : base;
      return { title, body };
    }
    case "USER_STATUS_CHANGED": {
      return {
        title: t("notifications.event.userStatusTitle"),
        body: reason ?? t("notifications.event.genericBody"),
      };
    }
    default: {
      return {
        title: t("notifications.event.genericTitle"),
        body: workshopTitle ?? reason ?? t("notifications.event.genericBody"),
      };
    }
  }
}

export function formatNotificationTimestamp(
  isoString: string,
  locale: Locale,
): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  const tag = locale === "vi" ? "vi-VN" : "en-US";
  return new Intl.DateTimeFormat(tag, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
