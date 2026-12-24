import type {
  AttendanceStreamState,
  AttendanceSummary,
  AttendanceUpdatedEvent,
} from "../model/attendance";

export type AttendanceMonitoringErrorCode =
  | "invalid-id"
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "rate-limited"
  | "offline"
  | "unavailable";

export type AttendanceSummaryResult =
  | { ok: true; summary: AttendanceSummary }
  | {
      ok: false;
      code: AttendanceMonitoringErrorCode;
      detail?: string;
      retryAfterSeconds?: number;
    };

export interface AttendanceStreamHandlers {
  onEvent: (event: AttendanceUpdatedEvent) => void;
  onStateChange: (state: AttendanceStreamState) => void;
}

export interface AttendanceMonitoringService {
  getSummary(
    workshopId: string,
    signal?: AbortSignal,
  ): Promise<AttendanceSummaryResult>;
  subscribeUpdates(
    workshopId: string,
    handlers: AttendanceStreamHandlers,
    signal: AbortSignal,
  ): void;
}
