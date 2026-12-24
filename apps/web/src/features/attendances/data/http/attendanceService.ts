import { isRecord, readString } from "@/shared/lib/typeGuards";
import type { AuthorizedHttpClient } from "@/shared/transport/http";
import {
  isValidAttendanceUuid,
  type AttendanceRecentScan,
  type AttendanceStudentSummary,
  type AttendanceSummary,
} from "../../model/attendance";
import type {
  AttendanceMonitoringErrorCode,
  AttendanceMonitoringService,
} from "../../services/attendanceContract";
import {
  startAttendanceSseStream,
  type AttendanceSseOptions,
} from "./attendanceSse";

export interface HttpAttendanceServiceOptions {
  api: AuthorizedHttpClient;
  sse?: AttendanceSseOptions;
}

export function createHttpAttendanceMonitoringService(
  options: HttpAttendanceServiceOptions,
): AttendanceMonitoringService {
  const { api, sse } = options;

  return {
    async getSummary(workshopId: string, signal?: AbortSignal) {
      if (!isValidAttendanceUuid(workshopId)) {
        return { ok: false, code: "invalid-id" };
      }

      const path = `/api/v1/workshops/${encodeURIComponent(workshopId.trim())}/attendances/summary`;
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

      const { status, envelope, problem, headers } = result.response;
      if (status !== 200) {
        const retryAfterSeconds = parseRetryAfterSeconds(headers);
        return {
          ok: false,
          code: mapHttpStatus(status),
          detail: problem?.detail,
          ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
        };
      }

      const summary = parseSummary(envelope?.data);
      if (!summary) return { ok: false, code: "unavailable" };
      return { ok: true, summary };
    },

    subscribeUpdates(workshopId, handlers, signal) {
      if (!sse || !isValidAttendanceUuid(workshopId)) {
        handlers.onStateChange("manual");
        return;
      }
      startAttendanceSseStream(sse, workshopId.trim(), handlers, signal);
    },
  };
}

function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseRetryAfterSeconds(
  headers?: Headers | Record<string, string>,
): number | undefined {
  if (!headers) return undefined;
  const raw =
    headers instanceof Headers
      ? headers.get("retry-after")
      : (headers["retry-after"] ?? headers["Retry-After"]);
  if (!raw) return undefined;
  const parsed = Number.parseInt(raw.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function parseStudent(raw: unknown): AttendanceStudentSummary | null {
  if (!isRecord(raw)) return null;
  const id = readString(raw.id);
  const fullName = readString(raw.fullName);
  if (!id || !fullName) return null;
  return {
    id,
    fullName,
    studentNumber: readString(raw.studentNumber) ?? "",
    email: readString(raw.email) ?? "",
  };
}

function parseRecentScan(raw: unknown): AttendanceRecentScan | null {
  if (!isRecord(raw)) return null;
  const id = readString(raw.id);
  const registrationId = readString(raw.registrationId);
  const checkedInAt = readString(raw.checkedInAt);
  const createdAt = readString(raw.createdAt);
  if (!id || !registrationId || !checkedInAt || !createdAt) {
    return null;
  }
  return {
    id,
    registrationId,
    checkedInAt,
    createdAt,
    student: parseStudent(raw.student),
  };
}

function parseSummary(raw: unknown): AttendanceSummary | null {
  if (!isRecord(raw)) return null;
  const workshopId = readString(raw.workshopId);
  const capacity = readNumber(raw.capacity);
  const confirmedCount = readNumber(raw.confirmedCount);
  const checkedInCount = readNumber(raw.checkedInCount);
  const checkInPercentage = readNumber(raw.checkInPercentage);
  const recentRaw = Array.isArray(raw.recentScans) ? raw.recentScans : [];

  if (
    !workshopId ||
    capacity === null ||
    confirmedCount === null ||
    checkedInCount === null ||
    checkInPercentage === null
  ) {
    return null;
  }

  return {
    workshopId,
    capacity,
    confirmedCount,
    checkedInCount,
    checkInPercentage,
    recentScans: recentRaw
      .map(parseRecentScan)
      .filter((item): item is AttendanceRecentScan => item !== null),
  };
}

function mapHttpStatus(status: number): AttendanceMonitoringErrorCode {
  if (status === 400) return "invalid-id";
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not-found";
  if (status === 429) return "rate-limited";
  return "unavailable";
}
