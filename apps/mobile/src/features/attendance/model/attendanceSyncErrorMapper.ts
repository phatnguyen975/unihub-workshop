import type { TranslationKey } from "@/shared/i18n";
import { ApiError } from "@/shared/transport";

export const INVALID_SYNC_RESPONSE_ERROR = "INVALID_SYNC_RESPONSE";

export type AttendanceSyncErrorKind =
  | "network"
  | "bad-request"
  | "session-expired"
  | "forbidden"
  | "not-found"
  | "conflict-in-flight"
  | "conflict-mismatch"
  | "workshop-ineligible"
  | "validation"
  | "rate-limited"
  | "server-unavailable"
  | "invalid-response"
  | "unexpected";

export interface MappedAttendanceSyncError {
  readonly kind: AttendanceSyncErrorKind;
  readonly messageKey: TranslationKey;
  readonly markFailed: boolean;
  readonly canRetry: boolean;
  readonly retryAfterSeconds?: number;
}

function isWorkshopIneligibleDetail(detail: string): boolean {
  const lower = detail.toLowerCase();
  return lower.includes("canceled") || lower.includes("draft");
}

export function mapAttendanceSyncError(
  error: unknown,
): MappedAttendanceSyncError {
  if (
    error instanceof Error &&
    error.message === INVALID_SYNC_RESPONSE_ERROR
  ) {
    return {
      kind: "invalid-response",
      messageKey: "attendance.sync.error.invalidResponse",
      markFailed: true,
      canRetry: true,
    };
  }

  if (!(error instanceof ApiError)) {
    return {
      kind: "unexpected",
      messageKey: "errors.unexpected",
      markFailed: true,
      canRetry: true,
    };
  }

  if (error.isNetworkError || error.status === 0) {
    return {
      kind: "network",
      messageKey: "attendance.sync.error.network",
      markFailed: true,
      canRetry: true,
    };
  }

  const retryAfter =
    error.retryAfterSeconds !== undefined
      ? { retryAfterSeconds: error.retryAfterSeconds }
      : {};

  if (error.status === 400 || error.type === "urn:unihub:error:bad-request") {
    return {
      kind: "bad-request",
      messageKey: "attendance.sync.error.badRequest",
      markFailed: false,
      canRetry: true,
    };
  }

  if (error.status === 401 || error.type === "urn:unihub:error:unauthorized") {
    return {
      kind: "session-expired",
      messageKey: "auth.notice.sessionExpired",
      markFailed: false,
      canRetry: false,
    };
  }

  if (error.status === 403 || error.type === "urn:unihub:error:forbidden") {
    return {
      kind: "forbidden",
      messageKey: "attendance.sync.error.forbidden",
      markFailed: false,
      canRetry: false,
    };
  }

  if (error.status === 404 || error.type === "urn:unihub:error:not-found") {
    return {
      kind: "not-found",
      messageKey: "attendance.sync.error.notFound",
      markFailed: false,
      canRetry: false,
    };
  }

  if (error.status === 409 || error.type === "urn:unihub:error:conflict") {
    if (error.retryAfterSeconds !== undefined) {
      return {
        kind: "conflict-in-flight",
        messageKey: "attendance.sync.error.inFlight",
        markFailed: true,
        canRetry: true,
        ...retryAfter,
      };
    }
    return {
      kind: "conflict-mismatch",
      messageKey: "attendance.sync.error.conflict",
      markFailed: false,
      canRetry: true,
    };
  }

  if (error.status === 422 || error.type === "urn:unihub:error:validation") {
    if (isWorkshopIneligibleDetail(error.detail)) {
      return {
        kind: "workshop-ineligible",
        messageKey: "attendance.sync.error.workshopIneligible",
        markFailed: false,
        canRetry: false,
      };
    }
    return {
      kind: "validation",
      messageKey: "attendance.sync.error.validation",
      markFailed: false,
      canRetry: true,
    };
  }

  if (error.status === 429 || error.type === "urn:unihub:error:rate-limited") {
    return {
      kind: "rate-limited",
      messageKey: "attendance.sync.error.rateLimited",
      markFailed: true,
      canRetry: true,
      ...retryAfter,
    };
  }

  if (
    error.status === 500 ||
    error.status === 503 ||
    error.type === "urn:unihub:error:internal" ||
    error.type === "urn:unihub:error:service-unavailable"
  ) {
    return {
      kind: "server-unavailable",
      messageKey: "attendance.sync.error.serverUnavailable",
      markFailed: true,
      canRetry: true,
      ...retryAfter,
    };
  }

  return {
    kind: "unexpected",
    messageKey: "errors.unexpected",
    markFailed: true,
    canRetry: true,
  };
}

export function formatAttendanceSyncErrorMessage(
  mapped: MappedAttendanceSyncError,
  t: (key: TranslationKey) => string,
): string {
  const base = t(mapped.messageKey);
  if (mapped.retryAfterSeconds === undefined) {
    return base;
  }
  const suffix = t("auth.error.retryAfterSeconds").replace(
    "{{seconds}}",
    String(mapped.retryAfterSeconds),
  );
  return `${base} ${suffix}`;
}
