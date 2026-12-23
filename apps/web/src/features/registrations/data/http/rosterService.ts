import { isRecord, readString } from "@/shared/lib/typeGuards";
import type { AuthorizedHttpClient } from "@/shared/transport/http";
import {
  DEFAULT_ROSTER_PAGE_SIZE,
  isRosterStatus,
  isValidRosterUuid,
  type AttendeeRosterItem,
  type WorkshopRegistrationSummary,
} from "../../model/roster";
import type {
  RegistrationRosterErrorCode,
  RegistrationRosterService,
  RosterQuery,
} from "../../services/rosterContract";
import { startRosterSseStream, type RosterSseOptions } from "./rosterSse";

const ADMIN_WORKSHOPS_PATH = "/api/v1/admin/workshops";

export interface HttpRosterServiceOptions {
  api: AuthorizedHttpClient;
  sse?: RosterSseOptions;
}

export function createHttpRegistrationRosterService(
  options: HttpRosterServiceOptions,
): RegistrationRosterService {
  const { api, sse } = options;

  return {
    async getSummary(workshopId: string, signal?: AbortSignal) {
      if (!isValidRosterUuid(workshopId)) {
        return { ok: false, code: "invalid-id" };
      }

      const path = `${ADMIN_WORKSHOPS_PATH}/${encodeURIComponent(workshopId.trim())}/registrations/summary`;
      const result = await api.request("GET", path, undefined, {
        auth: true,
        signal,
      });

      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }

      const { status, envelope, problem } = result.response;
      if (status !== 200) {
        return {
          ok: false,
          code: mapHttpStatus(status, problem?.type),
          detail: problem?.detail,
        };
      }

      const summary = parseSummary(envelope?.data);
      if (!summary) return { ok: false, code: "unavailable" };
      return { ok: true, summary };
    },

    async getRoster(
      workshopId: string,
      query?: RosterQuery,
      signal?: AbortSignal,
    ) {
      if (!isValidRosterUuid(workshopId)) {
        return { ok: false, code: "invalid-id" };
      }

      const params = new URLSearchParams();
      params.set("size", String(query?.size ?? DEFAULT_ROSTER_PAGE_SIZE));
      if (query?.status && query.status !== "ALL") {
        params.set("status", query.status);
      }
      if (query?.cursor) {
        params.set("cursor", query.cursor);
      }

      const path = `${ADMIN_WORKSHOPS_PATH}/${encodeURIComponent(workshopId.trim())}/registrations?${params.toString()}`;
      const result = await api.request("GET", path, undefined, {
        auth: true,
        signal,
      });

      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }

      const { status, envelope, problem } = result.response;
      if (status !== 200) {
        return {
          ok: false,
          code: mapHttpStatus(status, problem?.type),
          detail: problem?.detail,
        };
      }

      const data = envelope?.data;
      if (!isRecord(data) || !Array.isArray(data.items)) {
        return { ok: false, code: "unavailable" };
      }

      const items = data.items
        .map(parseRosterItem)
        .filter((item): item is AttendeeRosterItem => item !== null);
      const cursor = isRecord(data.cursor) ? data.cursor : null;

      return {
        ok: true,
        items,
        nextCursor: readString(cursor?.nextCursor) ?? null,
        hasMore: cursor?.hasMore === true,
      };
    },

    subscribeUpdates(workshopId, handlers, signal) {
      if (!sse || !isValidRosterUuid(workshopId)) {
        handlers.onStateChange("manual");
        return;
      }
      startRosterSseStream(sse, workshopId.trim(), handlers, signal);
    },
  };
}

function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseSummary(raw: unknown): WorkshopRegistrationSummary | null {
  if (!isRecord(raw)) return null;
  const workshopId = readString(raw.workshopId);
  const capacity = readNumber(raw.capacity);
  const confirmedCount = readNumber(raw.confirmedCount);
  const pendingCount = readNumber(raw.pendingCount);
  const availableSeats = readNumber(raw.availableSeats);
  const occupancyPercentage = readNumber(raw.occupancyPercentage);
  const lastUpdatedAt = readString(raw.lastUpdatedAt);

  if (
    !workshopId ||
    capacity === null ||
    confirmedCount === null ||
    pendingCount === null ||
    availableSeats === null ||
    occupancyPercentage === null ||
    !lastUpdatedAt
  ) {
    return null;
  }

  return {
    workshopId,
    capacity,
    confirmedCount,
    pendingCount,
    availableSeats,
    occupancyPercentage,
    lastUpdatedAt,
  };
}

function parseRosterItem(raw: unknown): AttendeeRosterItem | null {
  if (!isRecord(raw)) return null;
  const id = readString(raw.id);
  const status = raw.status;
  const price = readNumber(raw.price);
  const currency = readString(raw.currency) ?? "USD";
  const registeredAt = readString(raw.registeredAt);
  const studentRaw = isRecord(raw.student) ? raw.student : null;

  if (
    !id ||
    !isRosterStatus(status) ||
    price === null ||
    !registeredAt ||
    !studentRaw
  ) {
    return null;
  }

  const studentId = readString(studentRaw.id);
  const fullName = readString(studentRaw.fullName);
  const studentNumber = readString(studentRaw.studentNumber) ?? "";
  const email = readString(studentRaw.email) ?? "";

  if (!studentId || !fullName) return null;

  return {
    id,
    student: { id: studentId, fullName, studentNumber, email },
    status,
    price,
    currency,
    registeredAt,
  };
}

function mapHttpStatus(
  status: number,
  problemType?: string,
): RegistrationRosterErrorCode {
  if (status === 400) {
    return problemType?.includes("cursor") ? "invalid-cursor" : "invalid-id";
  }
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not-found";
  if (status === 422) return "validation";
  if (status === 429) return "rate-limited";
  return "unavailable";
}
