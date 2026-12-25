import type { Locale } from "@/shared/i18n";

export function formatWorkshopSchedule(
  startsAt: string,
  endsAt: string,
  timezone: string | undefined,
  locale: Locale,
): string {
  const startDate = new Date(startsAt);
  const endDate = new Date(endsAt);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return startsAt;
  }

  const intlLocale = locale === "vi" ? "vi-VN" : "en-US";
  const tzOptions = timezone ? { timeZone: timezone } : {};

  try {
    const datePart = new Intl.DateTimeFormat(intlLocale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
      ...tzOptions,
    }).format(startDate);
    const startTime = new Intl.DateTimeFormat(intlLocale, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      ...tzOptions,
    }).format(startDate);
    const endTime = new Intl.DateTimeFormat(intlLocale, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      ...tzOptions,
    }).format(endDate);

    return timezone
      ? `${datePart} · ${startTime}–${endTime} (${timezone})`
      : `${datePart} · ${startTime}–${endTime}`;
  } catch {
    return `${startDate.toISOString()} – ${endDate.toISOString()}`;
  }
}

export function formatSyncTimestamp(
  isoTimestamp: string,
  locale: Locale,
): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }
  const intlLocale = locale === "vi" ? "vi-VN" : "en-US";
  return new Intl.DateTimeFormat(intlLocale, {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
