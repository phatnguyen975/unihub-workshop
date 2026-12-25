import type { TranslationKey } from "@/shared/i18n";
import { ApiError } from "@/shared/transport";

export const INVALID_PUBLIC_KEY_PAYLOAD_ERROR = "INVALID_PUBLIC_KEY_PAYLOAD";

export interface MappedPublicKeyError {
  readonly messageKey: TranslationKey;
  readonly canRetry: boolean;
  readonly retryAfterSeconds?: number;
}

export function mapPublicKeyError(error: unknown): MappedPublicKeyError {
  if (
    error instanceof Error &&
    error.message === INVALID_PUBLIC_KEY_PAYLOAD_ERROR
  ) {
    return {
      messageKey: "attendance.prep.error.invalidKey",
      canRetry: true,
    };
  }

  if (!(error instanceof ApiError)) {
    return {
      messageKey: "errors.unexpected",
      canRetry: true,
    };
  }

  if (error.isNetworkError || error.status === 0) {
    return {
      messageKey: "errors.network",
      canRetry: true,
    };
  }

  if (error.status === 403 || error.type === "urn:unihub:error:forbidden") {
    return {
      messageKey: "attendance.prep.error.forbidden",
      canRetry: false,
    };
  }

  if (error.status === 429 || error.type === "urn:unihub:error:rate-limited") {
    return {
      messageKey: "attendance.prep.error.rateLimited",
      canRetry: true,
      ...(error.retryAfterSeconds !== undefined
        ? { retryAfterSeconds: error.retryAfterSeconds }
        : {}),
    };
  }

  if (
    error.status === 503 ||
    error.type === "urn:unihub:error:service-unavailable"
  ) {
    return {
      messageKey: "attendance.prep.error.serviceUnavailable",
      canRetry: true,
      ...(error.retryAfterSeconds !== undefined
        ? { retryAfterSeconds: error.retryAfterSeconds }
        : {}),
    };
  }

  return {
    messageKey: "errors.unexpected",
    canRetry: true,
  };
}

export function formatPublicKeyErrorMessage(
  mapped: MappedPublicKeyError,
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
