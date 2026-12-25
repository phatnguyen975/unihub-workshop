import type { TranslationKey } from "@/shared/i18n";
import { ApiError } from "@/shared/transport";

export type WorkshopErrorContext = "list" | "detail";

export type WorkshopErrorAction = "none" | "back-to-list";

export interface MappedWorkshopError {
  readonly messageKey: TranslationKey;
  readonly canRetry: boolean;
  readonly action: WorkshopErrorAction;
  readonly retryAfterSeconds?: number;
}

export function mapWorkshopError(
  error: unknown,
  context: WorkshopErrorContext,
): MappedWorkshopError {
  if (!(error instanceof ApiError)) {
    return {
      messageKey: "errors.unexpected",
      canRetry: true,
      action: "none",
    };
  }

  if (error.isNetworkError || error.status === 0) {
    return {
      messageKey: "errors.network",
      canRetry: true,
      action: "none",
    };
  }

  if (error.status === 404 && context === "detail") {
    return {
      messageKey: "workshops.error.unavailable",
      canRetry: false,
      action: "back-to-list",
    };
  }

  if (error.status === 403 || error.type === "urn:unihub:error:forbidden") {
    return {
      messageKey: "workshops.error.forbidden",
      canRetry: false,
      action: "none",
    };
  }

  if (error.status === 429 || error.type === "urn:unihub:error:rate-limited") {
    return {
      messageKey: "workshops.error.rateLimited",
      canRetry: false,
      action: "none",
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
      messageKey: "workshops.error.serviceUnavailable",
      canRetry: true,
      action: "none",
      ...(error.retryAfterSeconds !== undefined
        ? { retryAfterSeconds: error.retryAfterSeconds }
        : {}),
    };
  }

  if (error.status === 400) {
    return {
      messageKey: "workshops.error.invalidRequest",
      canRetry: context === "list",
      action: context === "detail" ? "back-to-list" : "none",
    };
  }

  return {
    messageKey: "errors.unexpected",
    canRetry: true,
    action: "none",
  };
}

export function formatWorkshopErrorMessage(
  mapped: MappedWorkshopError,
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
