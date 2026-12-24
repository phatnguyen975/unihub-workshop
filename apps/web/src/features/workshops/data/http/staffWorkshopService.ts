import { isRecord, readString } from "@/shared/lib/typeGuards";
import type {
  HttpMethod,
  RequestOptions,
  TransportResult,
} from "@/shared/transport/http";

export interface StaffAuthorizedApi {
  request(
    method: HttpMethod,
    path: string,
    body?: unknown,
    options?: RequestOptions & { auth?: boolean },
  ): Promise<TransportResult>;
}
import {
  isValidStaffWorkshopUuid,
  type StaffAssignedWorkshopDetail,
  type StaffAssignedWorkshopItem,
  type StaffAssignedWorkshopSpeaker,
  type StaffAssignedWorkshopStatus,
  type StaffAttendanceSnapshot,
  type StaffWorkshopListQuery,
} from "../../model/staff";
import type {
  StaffAttendanceSnapshotResult,
  StaffWorkshopDetailResult,
  StaffWorkshopErrorResult,
  StaffWorkshopListResult,
  StaffWorkshopService,
} from "../../services/staffContract";

function readNullableString(
  record: Record<string, unknown>,
  key: string,
): string | null {
  const value = record[key];
  return typeof value === "string" ? value : null;
}

function readNullableNumber(
  record: Record<string, unknown>,
  key: string,
): number | null {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseStatus(value: unknown): StaffAssignedWorkshopStatus | null {
  if (value === "PUBLISHED" || value === "COMPLETED") return value;
  return null;
}

function parseItem(raw: unknown): StaffAssignedWorkshopItem | null {
  if (!isRecord(raw)) return null;
  const id = readString(raw.id);
  const title = readString(raw.title);
  const slug = readString(raw.slug);
  const location = readString(raw.location);
  const startsAt = readString(raw.startsAt);
  const endsAt = readString(raw.endsAt);
  const status = parseStatus(raw.status);
  const organizationName = readString(raw.organizationName);
  const assignedAt = readString(raw.assignedAt);
  if (
    !id ||
    !title ||
    !slug ||
    !location ||
    !startsAt ||
    !endsAt ||
    !status ||
    !organizationName ||
    !assignedAt
  ) {
    return null;
  }
  return {
    id,
    title,
    slug,
    description: readNullableString(raw, "description"),
    coverImageUrl: readNullableString(raw, "coverImageUrl"),
    location,
    startsAt,
    endsAt,
    timezone: readNullableString(raw, "timezone"),
    status,
    organizationName,
    assignedAt,
  };
}

function parseSpeaker(raw: unknown): StaffAssignedWorkshopSpeaker | null {
  if (!isRecord(raw)) return null;
  const id = readString(raw.id);
  const name = readString(raw.name);
  if (!id || !name) return null;
  return {
    id,
    name,
    bio: readNullableString(raw, "bio"),
    avatarUrl: readNullableString(raw, "avatarUrl"),
  };
}

function parseDetail(raw: unknown): StaffAssignedWorkshopDetail | null {
  const base = parseItem(raw);
  if (!base || !isRecord(raw)) return null;
  const speakersRaw = Array.isArray(raw.speakers) ? raw.speakers : [];
  const speakers: StaffAssignedWorkshopSpeaker[] = [];
  for (const s of speakersRaw) {
    const parsed = parseSpeaker(s);
    if (parsed) speakers.push(parsed);
  }
  return {
    ...base,
    capacity: readNullableNumber(raw, "capacity"),
    speakers,
  };
}

function parseAttendanceSnapshot(raw: unknown): StaffAttendanceSnapshot | null {
  if (!isRecord(raw)) return null;
  const workshopId = readString(raw.workshopId);
  const capacity = readNullableNumber(raw, "capacity");
  const confirmedCount = readNullableNumber(raw, "confirmedCount");
  const checkedInCount = readNullableNumber(raw, "checkedInCount");
  const checkInPercentage = readNullableNumber(raw, "checkInPercentage");
  if (
    !workshopId ||
    capacity === null ||
    confirmedCount === null ||
    checkedInCount === null ||
    checkInPercentage === null
  ) {
    return null;
  }
  // Intentionally discard recentScans (PII) per BR-006 / D-04.
  return {
    workshopId,
    capacity,
    confirmedCount,
    checkedInCount,
    checkInPercentage,
  };
}

function mapHttpStatus(
  status: number,
  retryAfterSeconds: number | null,
): StaffWorkshopErrorResult {
  if (status === 400) return { kind: "error", code: "bad-request" };
  if (status === 401) return { kind: "error", code: "unauthorized" };
  if (status === 403) return { kind: "error", code: "forbidden" };
  if (status === 404) return { kind: "error", code: "not-found" };
  if (status === 429) {
    return {
      kind: "error",
      code: "rate-limited",
      retryAfterSeconds: retryAfterSeconds ?? undefined,
    };
  }
  if (status === 503) {
    return {
      kind: "error",
      code: "unavailable",
      retryAfterSeconds: retryAfterSeconds ?? undefined,
    };
  }
  return { kind: "error", code: "unavailable" };
}

function buildListPath(query: StaffWorkshopListQuery): string {
  const params = new URLSearchParams();
  if (query.q && query.q.trim()) params.set("q", query.q.trim());
  if (query.status) params.set("status", query.status);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.cursor) params.set("cursor", query.cursor);
  if (query.size) params.set("size", String(query.size));
  const qs = params.toString();
  return qs ? `/api/v1/workshops/assigned?${qs}` : "/api/v1/workshops/assigned";
}

export function createHttpStaffWorkshopService(
  api: StaffAuthorizedApi,
): StaffWorkshopService {
  return {
    async listAssigned(
      query: StaffWorkshopListQuery,
      signal?: AbortSignal,
    ): Promise<StaffWorkshopListResult> {
      const result = await api.request("GET", buildListPath(query), undefined, {
        auth: true,
        signal,
      });
      if (result.kind === "network") return { kind: "error", code: "offline" };
      if (result.kind === "timeout") {
        return { kind: "error", code: "unavailable" };
      }
      if (result.response.status >= 400) {
        return mapHttpStatus(
          result.response.status,
          result.response.retryAfterSeconds,
        );
      }
      const envelope = isRecord(result.response.body)
        ? result.response.body
        : null;
      const data = envelope && isRecord(envelope.data) ? envelope.data : null;
      if (!data || !Array.isArray(data.items)) {
        return { kind: "error", code: "unavailable" };
      }
      const items: StaffAssignedWorkshopItem[] = [];
      for (const rawItem of data.items) {
        const parsed = parseItem(rawItem);
        if (parsed) items.push(parsed);
      }
      const cursor = isRecord(data.cursor) ? data.cursor : null;
      return {
        kind: "ok",
        items,
        nextCursor: cursor ? readNullableString(cursor, "nextCursor") : null,
        hasMore: cursor ? cursor.hasMore === true : false,
      };
    },

    async getAssignedDetail(
      workshopId: string,
      signal?: AbortSignal,
    ): Promise<StaffWorkshopDetailResult> {
      if (!isValidStaffWorkshopUuid(workshopId)) {
        return { kind: "error", code: "invalid-id" };
      }
      const result = await api.request(
        "GET",
        `/api/v1/workshops/assigned/${encodeURIComponent(workshopId)}`,
        undefined,
        { auth: true, signal },
      );
      if (result.kind === "network") return { kind: "error", code: "offline" };
      if (result.kind === "timeout") {
        return { kind: "error", code: "unavailable" };
      }
      if (result.response.status >= 400) {
        return mapHttpStatus(
          result.response.status,
          result.response.retryAfterSeconds,
        );
      }
      const envelope = isRecord(result.response.body)
        ? result.response.body
        : null;
      const parsed = envelope ? parseDetail(envelope.data) : null;
      if (!parsed) return { kind: "error", code: "unavailable" };
      return { kind: "ok", workshop: parsed };
    },

    async getAttendanceSnapshot(
      workshopId: string,
      signal?: AbortSignal,
    ): Promise<StaffAttendanceSnapshotResult> {
      if (!isValidStaffWorkshopUuid(workshopId)) {
        return { kind: "error", code: "invalid-id" };
      }
      const result = await api.request(
        "GET",
        `/api/v1/workshops/${encodeURIComponent(workshopId)}/attendances/summary`,
        undefined,
        { auth: true, signal },
      );
      if (result.kind === "network") return { kind: "error", code: "offline" };
      if (result.kind === "timeout") {
        return { kind: "error", code: "unavailable" };
      }
      if (result.response.status >= 400) {
        return mapHttpStatus(
          result.response.status,
          result.response.retryAfterSeconds,
        );
      }
      const envelope = isRecord(result.response.body)
        ? result.response.body
        : null;
      const parsed = envelope ? parseAttendanceSnapshot(envelope.data) : null;
      if (!parsed) return { kind: "error", code: "unavailable" };
      return { kind: "ok", snapshot: parsed };
    },
  };
}
