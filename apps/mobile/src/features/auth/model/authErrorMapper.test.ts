import { ApiError } from "@/shared/transport";
import { translate } from "@/shared/i18n";
import { formatAuthErrorMessage, mapAuthError } from "./authErrorMapper";

describe("mapAuthError", () => {
  it("maps 401 on login to generic invalid credentials key", () => {
    const error = new ApiError({
      status: 401,
      type: "urn:unihub:error:unauthorized",
      title: "Unauthorized",
      detail: "Invalid email or password.",
    });

    expect(mapAuthError(error, "login")).toEqual({
      messageKey: "auth.error.invalidCredentials",
      canRetry: false,
      action: "none",
    });
  });

  it("maps 403 temporary-password to redirect action", () => {
    const error = new ApiError({
      status: 403,
      type: "urn:unihub:error:temporary-password",
      title: "Forbidden",
      detail: "Mandatory password change required.",
    });

    expect(mapAuthError(error, "login")).toEqual({
      messageKey: "auth.error.temporaryPasswordRequired",
      canRetry: false,
      action: "require-temporary-password",
    });
  });

  it("maps 403 account-disabled", () => {
    const error = new ApiError({
      status: 403,
      type: "urn:unihub:error:account-disabled",
      title: "Forbidden",
      detail: "Account disabled.",
    });

    expect(mapAuthError(error, "login")).toEqual({
      messageKey: "auth.error.accountDisabled",
      canRetry: false,
      action: "none",
    });
  });

  it("maps 400 on temporary-password to back-to-login action", () => {
    const error = new ApiError({
      status: 400,
      type: "urn:unihub:error:bad-request",
      title: "Bad Request",
      detail: "Not a temporary password.",
    });

    expect(mapAuthError(error, "temporary-password")).toEqual({
      messageKey: "auth.error.notTemporaryPassword",
      canRetry: false,
      action: "back-to-login",
    });
  });

  it("maps 429 rate-limit preserving retryAfterSeconds", () => {
    const error = new ApiError({
      status: 429,
      type: "urn:unihub:error:rate-limited",
      title: "Too Many Requests",
      detail: "Slow down.",
      retryAfterSeconds: 30,
    });

    expect(mapAuthError(error, "login")).toEqual({
      messageKey: "auth.error.rateLimited",
      canRetry: false,
      action: "none",
      retryAfterSeconds: 30,
    });
  });

  it("maps 503 and network errors as retryable", () => {
    const serviceUnavailable = new ApiError({
      status: 503,
      type: "urn:unihub:error:service-unavailable",
      title: "Service Unavailable",
      detail: "Redis down",
      retryAfterSeconds: 30,
    });
    expect(mapAuthError(serviceUnavailable, "login")).toEqual({
      messageKey: "auth.error.serviceUnavailable",
      canRetry: true,
      action: "none",
      retryAfterSeconds: 30,
    });

    const networkError = new ApiError({
      status: 0,
      type: "urn:unihub:error:network",
      title: "Network Error",
      detail: "Offline",
      isNetworkError: true,
    });
    expect(mapAuthError(networkError, "login")).toEqual({
      messageKey: "errors.network",
      canRetry: true,
      action: "none",
    });
  });

  it("maps 404 on forgot-password to accountNotFound", () => {
    const error = new ApiError({
      status: 404,
      type: "urn:unihub:error:not-found",
      title: "Not Found",
      detail: "No account found for this email.",
    });

    expect(mapAuthError(error, "forgot-password")).toEqual({
      messageKey: "auth.error.accountNotFound",
      canRetry: false,
      action: "none",
    });
  });

  it("appends localized retryAfterSeconds when present", () => {
    const mapped = mapAuthError(
      new ApiError({
        status: 429,
        type: "urn:unihub:error:rate-limited",
        title: "Too Many Requests",
        detail: "Slow down.",
        retryAfterSeconds: 45,
      }),
      "login",
    );

    expect(formatAuthErrorMessage(mapped, (key) => translate("en", key))).toBe(
      "Too many attempts. Please wait and try again. Try again in 45s.",
    );
    expect(formatAuthErrorMessage(mapped, (key) => translate("vi", key))).toBe(
      "Quá nhiều lần thử. Vui lòng đợi rồi thử lại. Vui lòng thử lại sau 45s.",
    );
  });
});
