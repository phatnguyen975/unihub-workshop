import type { TranslationKey } from "@/shared/i18n";
import { ApiError } from "@/shared/transport";

export type AccountErrorField =
  "fullName" | "phoneNumber" | "file" | "currentPassword" | "newPassword";

export interface MappedAccountError {
  readonly messageKey: TranslationKey;
  readonly field?: AccountErrorField;
  readonly retryAfterSeconds?: number;
  readonly isNetworkError: boolean;
  readonly isNotFound: boolean;
}

function mapValidationError(
  validationErrors?: readonly string[],
): Pick<MappedAccountError, "messageKey" | "field"> {
  const first = validationErrors?.[0]?.toLowerCase() ?? "";

  if (first.includes("currentpassword")) {
    return {
      messageKey: "account.password.error.incorrectCurrent",
      field: "currentPassword",
    };
  }
  if (first.includes("newpassword")) {
    if (first.includes("differ") || first.includes("same")) {
      return {
        messageKey: "account.password.error.sameAsCurrent",
        field: "newPassword",
      };
    }
    return {
      messageKey: "auth.validation.passwordPolicy",
      field: "newPassword",
    };
  }
  if (first.includes("phonenumber")) {
    return {
      messageKey: "account.profile.validation.phoneInvalid",
      field: "phoneNumber",
    };
  }
  if (first.includes("fullname")) {
    return {
      messageKey: first.includes("200")
        ? "account.profile.validation.fullNameTooLong"
        : "account.profile.validation.fullNameRequired",
      field: "fullName",
    };
  }
  if (first.includes("file") || first.includes("avatar")) {
    if (first.includes("5mb") || first.includes("size")) {
      return { messageKey: "account.avatar.errorTooLarge", field: "file" };
    }
    if (first.includes("format") || first.includes("mime")) {
      return { messageKey: "account.avatar.errorInvalidType", field: "file" };
    }
    return { messageKey: "account.avatar.errorUpload", field: "file" };
  }

  return { messageKey: "auth.error.validationFailed" };
}

export function mapAccountError(error: unknown): MappedAccountError {
  if (!(error instanceof ApiError)) {
    return {
      messageKey: "errors.unexpected",
      isNetworkError: false,
      isNotFound: false,
    };
  }

  if (error.isNetworkError || error.status === 0) {
    return {
      messageKey: "errors.network",
      isNetworkError: true,
      isNotFound: false,
    };
  }

  if (error.status === 400) {
    return {
      messageKey: "account.error.badRequest",
      isNetworkError: false,
      isNotFound: false,
    };
  }

  if (error.status === 404) {
    return {
      messageKey: "account.sessions.alreadyRevoked",
      isNetworkError: false,
      isNotFound: true,
    };
  }

  if (error.status === 422) {
    const validation = mapValidationError(error.validationErrors);
    return {
      ...validation,
      isNetworkError: false,
      isNotFound: false,
    };
  }

  if (error.status === 429) {
    return {
      messageKey: "account.error.rateLimited",
      retryAfterSeconds: error.retryAfterSeconds,
      isNetworkError: false,
      isNotFound: false,
    };
  }

  if (error.status === 503) {
    return {
      messageKey: "account.error.serviceUnavailable",
      retryAfterSeconds: error.retryAfterSeconds,
      isNetworkError: false,
      isNotFound: false,
    };
  }

  return {
    messageKey: "errors.unexpected",
    isNetworkError: false,
    isNotFound: false,
  };
}
