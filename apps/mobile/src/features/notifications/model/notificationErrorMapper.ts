import type { TranslationKey } from "@/shared/i18n";
import { ApiError } from "@/shared/transport";

export const INVALID_NOTIFICATIONS_RESPONSE_ERROR =
  "INVALID_NOTIFICATIONS_RESPONSE";

export type NotificationErrorKind =
  | "network"
  | "bad-request"
  | "session-expired"
  | "forbidden"
  | "not-found"
  | "validation"
  | "rate-limited"
  | "server-unavailable"
  | "invalid-response"
  | "unexpected";

export interface MappedNotificationError {
  readonly kind: NotificationErrorKind;
  readonly messageKey: TranslationKey;
  readonly canRetry: boolean;
  readonly closeStream: boolean;
  readonly shouldResetCursor: boolean;
  readonly retryAfterSeconds?: number;
}

export function mapNotificationError(error: unknown): MappedNotificationError {
  if (
    error instanceof Error &&
    error.message === INVALID_NOTIFICATIONS_RESPONSE_ERROR
  ) {
    return {
      kind: "invalid-response",
      messageKey: "notifications.error.invalidResponse",
      canRetry: true,
      closeStream: false,
      shouldResetCursor: false,
    };
  }

  if (!(error instanceof ApiError)) {
    return {
      kind: "unexpected",
      messageKey: "errors.unexpected",
      canRetry: true,
      closeStream: false,
      shouldResetCursor: false,
    };
  }

  if (error.isNetworkError || error.status === 0) {
    return {
      kind: "network",
      messageKey: "notifications.error.network",
      canRetry: true,
      closeStream: false,
      shouldResetCursor: false,
    };
  }

  const retryAfter =
    error.retryAfterSeconds !== undefined
      ? { retryAfterSeconds: error.retryAfterSeconds }
      : {};

  if (error.status === 400 || error.type === "urn:unihub:error:bad-request") {
    return {
      kind: "bad-request",
      messageKey: "notifications.error.badRequest",
      canRetry: true,
      closeStream: false,
      shouldResetCursor: true,
    };
  }

  if (error.status === 401 || error.type === "urn:unihub:error:unauthorized") {
    return {
      kind: "session-expired",
      messageKey: "auth.notice.sessionExpired",
      canRetry: false,
      closeStream: true,
      shouldResetCursor: false,
    };
  }

  if (error.status === 403 || error.type === "urn:unihub:error:forbidden") {
    return {
      kind: "forbidden",
      messageKey: "notifications.error.forbidden",
      canRetry: false,
      closeStream: false,
      shouldResetCursor: false,
    };
  }

  if (error.status === 404 || error.type === "urn:unihub:error:not-found") {
    return {
      kind: "not-found",
      messageKey: "notifications.error.notFound",
      canRetry: false,
      closeStream: false,
      shouldResetCursor: false,
    };
  }

  if (error.status === 422 || error.type === "urn:unihub:error:validation") {
    return {
      kind: "validation",
      messageKey: "notifications.error.validation",
      canRetry: true,
      closeStream: false,
      shouldResetCursor: false,
    };
  }

  if (error.status === 429 || error.type === "urn:unihub:error:rate-limited") {
    return {
      kind: "rate-limited",
      messageKey: "notifications.error.rateLimited",
      canRetry: true,
      closeStream: false,
      shouldResetCursor: false,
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
      messageKey: "notifications.error.serverUnavailable",
      canRetry: true,
      closeStream: false,
      shouldResetCursor: false,
      ...retryAfter,
    };
  }

  return {
    kind: "unexpected",
    messageKey: "errors.unexpected",
    canRetry: true,
    closeStream: false,
    shouldResetCursor: false,
  };
}

export function formatNotificationErrorMessage(
  mapped: MappedNotificationError,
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
