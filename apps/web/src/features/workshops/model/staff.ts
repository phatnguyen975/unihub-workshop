export type StaffAssignedWorkshopStatus = "PUBLISHED" | "COMPLETED";

export interface StaffAssignedWorkshopItem {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  coverImageUrl: string | null;
  location: string;
  startsAt: string;
  endsAt: string;
  timezone: string | null;
  status: StaffAssignedWorkshopStatus;
  organizationName: string;
  assignedAt: string;
}

export interface StaffAssignedWorkshopSpeaker {
  id: string;
  name: string;
  bio: string | null;
  avatarUrl: string | null;
}

export interface StaffAssignedWorkshopDetail extends StaffAssignedWorkshopItem {
  capacity: number | null;
  speakers: StaffAssignedWorkshopSpeaker[];
}

export interface StaffAttendanceSnapshot {
  workshopId: string;
  capacity: number;
  confirmedCount: number;
  checkedInCount: number;
  checkInPercentage: number;
}

export interface StaffWorkshopListQuery {
  q?: string;
  status?: StaffAssignedWorkshopStatus;
  from?: string;
  to?: string;
  cursor?: string;
  size?: number;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidStaffWorkshopUuid(id: string): boolean {
  return UUID_PATTERN.test(id.trim());
}

/**
 * Validates optional YYYY-MM-DD date bounds and converts them to ISO-8601 UTC
 * timestamps suitable for GET /api/v1/workshops/assigned.
 */
export function buildStaffWorkshopDateBounds(
  fromDate: string,
  toDate: string,
): { valid: true; from?: string; to?: string } | { valid: false } {
  const fromTrimmed = fromDate.trim();
  const toTrimmed = toDate.trim();
  if (fromTrimmed && toTrimmed && fromTrimmed > toTrimmed) {
    return { valid: false };
  }
  return {
    valid: true,
    from: fromTrimmed ? `${fromTrimmed}T00:00:00Z` : undefined,
    to: toTrimmed ? `${toTrimmed}T23:59:59Z` : undefined,
  };
}

/** Appends incoming items without duplicating any workshop ID. */
export function appendUniqueWorkshops(
  existing: readonly StaffAssignedWorkshopItem[],
  incoming: readonly StaffAssignedWorkshopItem[],
): StaffAssignedWorkshopItem[] {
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
