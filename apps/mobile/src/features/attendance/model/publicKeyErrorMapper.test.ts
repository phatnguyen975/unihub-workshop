import { ApiError } from "@/shared/transport";
import {
  formatPublicKeyErrorMessage,
  mapPublicKeyError,
} from "./publicKeyErrorMapper";
import { translate } from "@/shared/i18n";

describe("mapPublicKeyError", () => {
  it("maps network errors", () => {
    const mapped = mapPublicKeyError(
      new ApiError({
        status: 0,
        type: "urn:unihub:error:network",
        title: "Network Error",
        detail: "Offline",
        isNetworkError: true,
      }),
    );
    expect(mapped.messageKey).toBe("errors.network");
    expect(mapped.canRetry).toBe(true);
  });

  it("maps 403 forbidden errors", () => {
    const mapped = mapPublicKeyError(
      new ApiError({
        status: 403,
        type: "urn:unihub:error:forbidden",
        title: "Forbidden",
        detail: "Access denied",
      }),
    );
    expect(mapped.messageKey).toBe("attendance.prep.error.forbidden");
    expect(mapped.canRetry).toBe(false);
  });

  it("maps 429 rate limited errors with retryAfterSeconds", () => {
    const mapped = mapPublicKeyError(
      new ApiError({
        status: 429,
        type: "urn:unihub:error:rate-limited",
        title: "Too Many Requests",
        detail: "Limit exceeded",
        retryAfterSeconds: 45,
      }),
    );
    expect(mapped.messageKey).toBe("attendance.prep.error.rateLimited");
    expect(mapped.retryAfterSeconds).toBe(45);
    expect(
      formatPublicKeyErrorMessage(mapped, (key) => translate("en", key)),
    ).toContain("45s");
  });

  it("maps 503 service unavailable errors with retryAfterSeconds", () => {
    const mapped = mapPublicKeyError(
      new ApiError({
        status: 503,
        type: "urn:unihub:error:service-unavailable",
        title: "Service Unavailable",
        detail: "Redis unavailable",
        retryAfterSeconds: 30,
      }),
    );
    expect(mapped.messageKey).toBe("attendance.prep.error.serviceUnavailable");
    expect(mapped.retryAfterSeconds).toBe(30);
    expect(mapped.canRetry).toBe(true);
  });

  it("maps malformed public key errors", () => {
    const mapped = mapPublicKeyError(new Error("INVALID_PUBLIC_KEY_PAYLOAD"));
    expect(mapped.messageKey).toBe("attendance.prep.error.invalidKey");
    expect(mapped.canRetry).toBe(true);
  });
});
