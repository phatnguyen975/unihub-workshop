import { translate } from "@/shared/i18n";
import { ApiError } from "@/shared/transport";
import {
  formatNotificationErrorMessage,
  INVALID_NOTIFICATIONS_RESPONSE_ERROR,
  mapNotificationError,
} from "./notificationErrorMapper";

describe("mapNotificationError", () => {
  it("maps INVALID_NOTIFICATIONS_RESPONSE_ERROR to invalid-response", () => {
    const mapped = mapNotificationError(
      new Error(INVALID_NOTIFICATIONS_RESPONSE_ERROR),
    );
    expect(mapped.kind).toBe("invalid-response");
    expect(mapped.canRetry).toBe(true);
    expect(mapped.shouldResetCursor).toBe(false);
  });

  it("maps network errors (status 0)", () => {
    const mapped = mapNotificationError(
      new ApiError({
        status: 0,
        type: "urn:unihub:error:network",
        title: "Network Error",
        detail: "Offline",
        isNetworkError: true,
      }),
    );
    expect(mapped.kind).toBe("network");
    expect(mapped.canRetry).toBe(true);
  });

  it("maps 400 bad-request with shouldResetCursor = true", () => {
    const mapped = mapNotificationError(
      new ApiError({
        status: 400,
        type: "urn:unihub:error:bad-request",
        title: "Bad Request",
        detail: "Invalid cursor",
      }),
    );
    expect(mapped.kind).toBe("bad-request");
    expect(mapped.shouldResetCursor).toBe(true);
    expect(mapped.canRetry).toBe(true);
  });

  it("maps 401 unauthorized to session-expired with closeStream", () => {
    const mapped = mapNotificationError(
      new ApiError({
        status: 401,
        type: "urn:unihub:error:unauthorized",
        title: "Unauthorized",
        detail: "Expired",
      }),
    );
    expect(mapped.kind).toBe("session-expired");
    expect(mapped.closeStream).toBe(true);
    expect(mapped.canRetry).toBe(false);
  });

  it("maps 403 forbidden and 404 not-found", () => {
    const forbidden = mapNotificationError(
      new ApiError({
        status: 403,
        type: "urn:unihub:error:forbidden",
        title: "Forbidden",
        detail: "Not owner",
      }),
    );
    expect(forbidden.kind).toBe("forbidden");
    expect(forbidden.canRetry).toBe(false);

    const notFound = mapNotificationError(
      new ApiError({
        status: 404,
        type: "urn:unihub:error:not-found",
        title: "Not Found",
        detail: "Missing",
      }),
    );
    expect(notFound.kind).toBe("not-found");
    expect(notFound.canRetry).toBe(false);
  });

  it("maps 422 validation error", () => {
    const mapped = mapNotificationError(
      new ApiError({
        status: 422,
        type: "urn:unihub:error:validation",
        title: "Unprocessable Content",
        detail: "Invalid size",
      }),
    );
    expect(mapped.kind).toBe("validation");
    expect(mapped.canRetry).toBe(true);
  });

  it("maps 429 and 500/503 preserving retryAfterSeconds", () => {
    const rateLimited = mapNotificationError(
      new ApiError({
        status: 429,
        type: "urn:unihub:error:rate-limited",
        title: "Too Many Requests",
        detail: "Wait",
        retryAfterSeconds: 12,
      }),
    );
    expect(rateLimited.kind).toBe("rate-limited");
    expect(rateLimited.retryAfterSeconds).toBe(12);

    const unavailable = mapNotificationError(
      new ApiError({
        status: 503,
        type: "urn:unihub:error:service-unavailable",
        title: "Unavailable",
        detail: "Down",
        retryAfterSeconds: 30,
      }),
    );
    expect(unavailable.kind).toBe("server-unavailable");
    expect(unavailable.retryAfterSeconds).toBe(30);

    const internal = mapNotificationError(
      new ApiError({
        status: 500,
        type: "urn:unihub:error:internal",
        title: "Internal Server Error",
        detail: "Boom",
      }),
    );
    expect(internal.kind).toBe("server-unavailable");
  });

  it("formats retry-after suffix in EN and VI", () => {
    const mapped = mapNotificationError(
      new ApiError({
        status: 429,
        type: "urn:unihub:error:rate-limited",
        title: "Too Many Requests",
        detail: "Wait",
        retryAfterSeconds: 15,
      }),
    );
    const enMsg = formatNotificationErrorMessage(mapped, (k) =>
      translate("en", k),
    );
    const viMsg = formatNotificationErrorMessage(mapped, (k) =>
      translate("vi", k),
    );
    expect(enMsg).toContain("15s");
    expect(viMsg).toContain("15s");
  });

  it("maps unknown errors to unexpected", () => {
    expect(mapNotificationError("oops").kind).toBe("unexpected");
  });
});
