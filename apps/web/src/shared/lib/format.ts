/** Map the app locale code to the BCP 47 tag used by Intl formatters. */
export function localeTag(locale: string): string {
  return locale === "vi" ? "vi-VN" : "en-US";
}

export function formatCurrency(
  amount: number,
  currency: string,
  locale: string,
): string {
  try {
    return new Intl.NumberFormat(localeTag(locale), {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

export function formatDateTime(
  iso: string,
  locale: string,
  timeZone?: string,
): string {
  try {
    return new Intl.DateTimeFormat(localeTag(locale), {
      dateStyle: "medium",
      timeStyle: "short",
      ...(timeZone ? { timeZone } : {}),
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatDateRange(
  startsAt: string,
  endsAt: string,
  timezone: string,
  locale: string,
): string {
  const tag = localeTag(locale);
  try {
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    const dateFmt = new Intl.DateTimeFormat(tag, {
      timeZone: timezone,
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const timeFmt = new Intl.DateTimeFormat(tag, {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
    });
    return `${dateFmt.format(start)} · ${timeFmt.format(start)} – ${timeFmt.format(end)} (${timezone})`;
  } catch {
    return `${startsAt} – ${endsAt} (${timezone})`;
  }
}

export function formatDateBadge(
  iso: string,
  timezone: string,
  locale: string,
): { month: string; day: string } {
  const tag = localeTag(locale);
  try {
    const d = new Date(iso);
    const month = new Intl.DateTimeFormat(tag, {
      timeZone: timezone,
      month: "short",
    }).format(d);
    const day = new Intl.DateTimeFormat(tag, {
      timeZone: timezone,
      day: "2-digit",
    }).format(d);
    return { month, day };
  } catch {
    return { month: "", day: "" };
  }
}

export function formatShortDate(iso: string, locale: string): string {
  try {
    return new Intl.DateTimeFormat(localeTag(locale), {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
