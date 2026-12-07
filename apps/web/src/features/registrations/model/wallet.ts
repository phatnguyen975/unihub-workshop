export type RegistrationStatus =
  "PENDING" | "CONFIRMED" | "CANCELED" | "FAILED";

export type WalletTab = "upcoming" | "past";

export type WalletEmptyKind = "all" | "upcoming" | "past";

export interface TicketCredential {
  payload: string;
  signature: string;
  issuedAt: string;
}

export interface RegistrationSummary {
  id: string;
  workshopId: string;
  slug: string | null;
  title: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  location: string;
  status: RegistrationStatus;
  createdAt: string;
}

export interface RegistrationDetail extends RegistrationSummary {
  ticket: TicketCredential | null;
  priceAtRegistration?: number;
  currency?: string;
}

export interface WalletTotals {
  all: number;
  upcoming: number;
  past: number;
}

const REGISTRATION_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRegistrationId(value: string): boolean {
  return REGISTRATION_UUID_RE.test(value);
}

export function parseWalletTab(value: string | null | undefined): WalletTab {
  return value === "past" ? "past" : "upcoming";
}

export function hasEnded(
  item: Pick<RegistrationSummary, "endsAt">,
  now: number = Date.now(),
): boolean {
  return Date.parse(item.endsAt) < now;
}

export function sortUpcoming<
  T extends Pick<RegistrationSummary, "startsAt" | "id">,
>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    const startDiff = Date.parse(a.startsAt) - Date.parse(b.startsAt);
    if (startDiff !== 0) return startDiff;
    return a.id.localeCompare(b.id);
  });
}

export function sortPast<T extends Pick<RegistrationSummary, "endsAt" | "id">>(
  items: readonly T[],
): T[] {
  return [...items].sort((a, b) => {
    const endDiff = Date.parse(b.endsAt) - Date.parse(a.endsAt);
    if (endDiff !== 0) return endDiff;
    return a.id.localeCompare(b.id);
  });
}

export function splitRegistrations<T extends RegistrationSummary>(
  items: readonly T[],
  now: number = Date.now(),
): { upcoming: T[]; past: T[] } {
  const upcoming: T[] = [];
  const past: T[] = [];
  for (const item of items) {
    if (hasEnded(item, now)) {
      past.push(item);
    } else {
      upcoming.push(item);
    }
  }
  return {
    upcoming: sortUpcoming(upcoming),
    past: sortPast(past),
  };
}

export function registrationTotals(
  items: readonly RegistrationSummary[],
  now: number = Date.now(),
): WalletTotals {
  const { upcoming, past } = splitRegistrations(items, now);
  return {
    all: items.length,
    upcoming: upcoming.length,
    past: past.length,
  };
}

export function emptyStateFor(
  tab: WalletTab,
  totals: WalletTotals,
): WalletEmptyKind | null {
  if (totals.all === 0) return "all";
  if (tab === "upcoming" && totals.upcoming === 0) return "upcoming";
  if (tab === "past" && totals.past === 0) return "past";
  return null;
}

export function statusCopyKey(status: RegistrationStatus): string {
  switch (status) {
    case "PENDING":
      return "statusPending";
    case "CONFIRMED":
      return "statusConfirmed";
    case "CANCELED":
      return "statusCanceled";
    case "FAILED":
      return "statusFailed";
  }
}

export function statusHintKey(
  status: RegistrationStatus,
  ended: boolean,
): string {
  if (status === "CONFIRMED") {
    return ended ? "walletHintEnded" : "walletHintReady";
  }
  if (status === "PENDING") {
    return "walletHintPending";
  }
  return "walletHintNone";
}

export function mergeRegistrations<T extends { id: string }>(
  existing: readonly T[],
  incoming: readonly T[],
): T[] {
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
