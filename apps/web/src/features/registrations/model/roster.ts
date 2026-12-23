export type RegistrationRosterStatus =
  | "PENDING"
  | "CONFIRMED"
  | "CANCELED"
  | "FAILED";

export type RosterStatusFilter = "ALL" | RegistrationRosterStatus;

export const ROSTER_STATUS_FILTERS: readonly RosterStatusFilter[] = [
  "ALL",
  "CONFIRMED",
  "PENDING",
  "CANCELED",
  "FAILED",
];

export const DEFAULT_ROSTER_PAGE_SIZE = 20;

export interface WorkshopRegistrationSummary {
  workshopId: string;
  capacity: number;
  confirmedCount: number;
  pendingCount: number;
  availableSeats: number;
  occupancyPercentage: number;
  lastUpdatedAt: string;
}

export interface AttendeeRosterStudent {
  id: string;
  fullName: string;
  studentNumber: string;
  email: string;
}

export interface AttendeeRosterItem {
  id: string;
  student: AttendeeRosterStudent;
  status: RegistrationRosterStatus;
  price: number;
  currency: string;
  registeredAt: string;
}

export interface RosterPage {
  items: AttendeeRosterItem[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface RegistrationUpdatedEvent {
  workshopId: string;
  confirmedCount: number;
  pendingCount: number;
  capacity: number;
  availableSeats: number;
  lastUpdatedAt: string;
}

export type RosterStreamState =
  | "connecting"
  | "live"
  | "reconnecting"
  | "manual";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidRosterUuid(id: string): boolean {
  return UUID_PATTERN.test(id.trim());
}

export function isRosterStatus(
  value: unknown,
): value is RegistrationRosterStatus {
  return (
    value === "PENDING" ||
    value === "CONFIRMED" ||
    value === "CANCELED" ||
    value === "FAILED"
  );
}

/**
 * Merges a live 6-field `registration.updated` SSE payload into the current
 * seat count summary, recomputing `occupancyPercentage` to 2 decimal places.
 */
export function applyRegistrationUpdatedEvent(
  event: RegistrationUpdatedEvent,
): WorkshopRegistrationSummary {
  const occupancyPercentage =
    event.capacity > 0
      ? Math.round((event.confirmedCount * 10000) / event.capacity) / 100
      : 0;
  return {
    workshopId: event.workshopId,
    capacity: event.capacity,
    confirmedCount: event.confirmedCount,
    pendingCount: event.pendingCount,
    availableSeats: Math.max(0, event.availableSeats),
    occupancyPercentage,
    lastUpdatedAt: event.lastUpdatedAt,
  };
}

/**
 * Appends incoming cursor-paged roster items while preserving order and
 * deduplicating by registration `id`.
 */
export function mergeRosterItems(
  existing: readonly AttendeeRosterItem[],
  incoming: readonly AttendeeRosterItem[],
): AttendeeRosterItem[] {
  const seen = new Set<string>();
  const merged: AttendeeRosterItem[] = [];
  for (const item of existing) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}
