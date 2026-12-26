import type { TranslationKey } from "@/shared/i18n";
import { ApiError } from "@/shared/transport";

export const INVALID_SUMMARY_RESPONSE_ERROR = "INVALID_SUMMARY_RESPONSE";

export type AttendanceMonitoringErrorKind =
  | "network"
  | "bad-request"
  | "session-expired"
  | "forbidden"
  | "not-found"
  | "rate-limited"
  | "server-unavailable"
  | "invalid-response"
  | "unexpected";

export interface MappedAttendanceMonitoringError {
  readonly kind: AttendanceMonitoringErrorKind;
  readonly messageKey: TranslationKey;
  readonly canRetry: boolean;
  readonly closeStream: boolean;
  readonly retryAfterSeconds?: number;
}

export function mapAttendanceMonitoringError(
  error: unknown,
): MappedAttendanceMonitoringError {
  if (
    error instanceof Error &&
    error.message === INVALID_SUMMARY_RESPONSE_ERROR
  ) {
    return {
      kind: "invalid-response",
      messageKey: "attendance.monitoring.error.invalidResponse",
      canRetry: true,
      closeStream: false,
    };
  }

  if (!(error instanceof ApiError)) {
    return {
      kind: "unexpected",
      messageKey: "errors.unexpected",
      canRetry: true,
      closeStream: false,
    };
  }

  if (error.isNetworkError || error.status === 0) {
    return {
      kind: "network",
      messageKey: "attendance.monitoring.error.network",
      canRetry: true,
      closeStream: false,
    };
  }

  const retryAfter =
    error.retryAfterSeconds !== undefined
      ? { retryAfterSeconds: error.retryAfterSeconds }
      : {};

  if (error.status === 400 || error.type === "urn:unihub:error:bad-request") {
    return {
      kind: "bad-request",
      messageKey: "attendance.monitoring.error.badRequest",
      canRetry: false,
      closeStream: true,
    };
  }

  if (error.status === 401 || error.type === "urn:unihub:error:unauthorized") {
    return {
      kind: "session-expired",
      messageKey: "auth.notice.sessionExpired",
      canRetry: false,
      closeStream: true,
    };
  }

  if (error.status === 403 || error.type === "urn:unihub:error:forbidden") {
    return {
      kind: "forbidden",
      messageKey: "attendance.monitoring.error.forbidden",
      canRetry: false,
      closeStream: true,
    };
  }

  if (error.status === 404 || error.type === "urn:unihub:error:not-found") {
    return {
      kind: "not-found",
      messageKey: "attendance.monitoring.error.notFound",
      canRetry: false,
      closeStream: true,
    };
  }

  if (error.status === 429 || error.type === "urn:unihub:error:rate-limited") {
    return {
      kind: "rate-limited",
      messageKey: "attendance.monitoring.error.rateLimited",
      canRetry: true,
      closeStream: false,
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
      messageKey: "attendance.monitoring.error.serverUnavailable",
      canRetry: true,
      closeStream: false,
      ...retryAfter,
    };
  }

  return {
    kind: "unexpected",
    messageKey: "errors.unexpected",
    canRetry: true,
    closeStream: false,
  };
}

export function formatAttendanceMonitoringErrorMessage(
  mapped: MappedAttendanceMonitoringError,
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
