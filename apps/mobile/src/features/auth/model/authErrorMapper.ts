import type { TranslationKey } from "@/shared/i18n";
import { ApiError } from "@/shared/transport";

export type AuthErrorContext =
  "login" | "temporary-password" | "forgot-password" | "logout";

export type AuthErrorAction =
  "none" | "require-temporary-password" | "back-to-login";

export interface MappedAuthError {
  readonly messageKey: TranslationKey;
  readonly canRetry: boolean;
  readonly action: AuthErrorAction;
  readonly retryAfterSeconds?: number;
}

export function mapAuthError(
  error: unknown,
  context: AuthErrorContext,
): MappedAuthError {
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

  if (error.status === 429 || error.type === "urn:unihub:error:rate-limited") {
    return {
      messageKey: "auth.error.rateLimited",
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
      messageKey: "auth.error.serviceUnavailable",
      canRetry: true,
      action: "none",
      ...(error.retryAfterSeconds !== undefined
        ? { retryAfterSeconds: error.retryAfterSeconds }
        : {}),
    };
  }

  if (error.status === 403) {
    if (error.type === "urn:unihub:error:temporary-password") {
      return {
        messageKey: "auth.error.temporaryPasswordRequired",
        canRetry: false,
        action: "require-temporary-password",
      };
    }
    if (error.type === "urn:unihub:error:account-disabled") {
      return {
        messageKey: "auth.error.accountDisabled",
        canRetry: false,
        action: "none",
      };
    }
  }

  if (error.status === 404 && context === "forgot-password") {
    return {
      messageKey: "auth.error.accountNotFound",
      canRetry: false,
      action: "none",
    };
  }

  if (error.status === 400 && context === "temporary-password") {
    return {
      messageKey: "auth.error.notTemporaryPassword",
      canRetry: false,
      action: "back-to-login",
    };
  }

  if (error.status === 401) {
    return {
      messageKey:
        context === "temporary-password"
          ? "auth.error.invalidTemporaryCredentials"
          : "auth.error.invalidCredentials",
      canRetry: false,
      action: "none",
    };
  }

  if (error.status === 422 || error.type === "urn:unihub:error:validation") {
    return {
      messageKey: "auth.error.validationFailed",
      canRetry: false,
      action: "none",
    };
  }

  return {
    messageKey: "errors.unexpected",
    canRetry: true,
    action: "none",
  };
}

export function formatAuthErrorMessage(
  mapped: MappedAuthError,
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
