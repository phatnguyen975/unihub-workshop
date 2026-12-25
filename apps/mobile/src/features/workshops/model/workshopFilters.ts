import type {
  AssignedWorkshopsQuery,
  WorkshopFilterState,
} from "./workshopTypes";

export const ASSIGNED_WORKSHOPS_PAGE_SIZE = 20;
export const MAX_WORKSHOP_SEARCH_LENGTH = 200;

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0);
}

function endOfLocalDay(date: Date): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    23,
    59,
    59,
  );
}

export function normalizeSearchKeyword(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  return trimmed.slice(0, MAX_WORKSHOP_SEARCH_LENGTH);
}

export function isUnfilteredSnapshotQuery(
  filters: WorkshopFilterState,
): boolean {
  return (
    filters.preset === "all" &&
    normalizeSearchKeyword(filters.search) === undefined
  );
}

export function buildAssignedWorkshopsQuery(
  filters: WorkshopFilterState,
  now: Date = new Date(),
  cursor?: string,
): AssignedWorkshopsQuery {
  const q = normalizeSearchKeyword(filters.search);
  const base: AssignedWorkshopsQuery = {
    size: ASSIGNED_WORKSHOPS_PAGE_SIZE,
    ...(cursor ? { cursor } : {}),
    ...(q ? { q } : {}),
  };

  switch (filters.preset) {
    case "upcoming":
      return {
        ...base,
        status: "PUBLISHED",
        from: startOfLocalDay(now).toISOString(),
      };
    case "today":
      return {
        ...base,
        status: "PUBLISHED",
        from: startOfLocalDay(now).toISOString(),
        to: endOfLocalDay(now).toISOString(),
      };
    case "published":
      return {
        ...base,
        status: "PUBLISHED",
      };
    case "completed":
      return {
        ...base,
        status: "COMPLETED",
      };
    case "all":
      return base;
  }
}
