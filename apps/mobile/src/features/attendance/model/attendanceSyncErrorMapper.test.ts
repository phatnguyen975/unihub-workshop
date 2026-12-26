import { ApiError } from "@/shared/transport";
import { mapAttendanceSyncError } from "./attendanceSyncErrorMapper";

describe("mapAttendanceSyncError", () => {
  it("classifies network error as transient and marks rows FAILED", () => {
    const mapped = mapAttendanceSyncError(
      new ApiError({
        status: 0,
        type: "urn:unihub:error:network",
        title: "Network Error",
        detail: "Offline",
        isNetworkError: true,
      }),
    );
    expect(mapped).toEqual({
      kind: "network",
      messageKey: "attendance.sync.error.network",
      markFailed: true,
      canRetry: true,
    });
  });

  it("classifies 401 as session-expired without marking rows FAILED", () => {
    const mapped = mapAttendanceSyncError(
      new ApiError({
        status: 401,
        type: "urn:unihub:error:unauthorized",
        title: "Unauthorized",
        detail: "Expired",
      }),
    );
    expect(mapped.kind).toBe("session-expired");
    expect(mapped.markFailed).toBe(false);
    expect(mapped.canRetry).toBe(false);
  });

  it("classifies 403 and 404 as non-retryable blockers preserving queue", () => {
    const forbidden = mapAttendanceSyncError(
      new ApiError({
        status: 403,
        type: "urn:unihub:error:forbidden",
        title: "Forbidden",
        detail: "Not assigned",
      }),
    );
    expect(forbidden.kind).toBe("forbidden");
    expect(forbidden.markFailed).toBe(false);
    expect(forbidden.canRetry).toBe(false);

    const notFound = mapAttendanceSyncError(
      new ApiError({
        status: 404,
        type: "urn:unihub:error:not-found",
        title: "Not Found",
        detail: "Missing",
      }),
    );
    expect(notFound.kind).toBe("not-found");
    expect(notFound.markFailed).toBe(false);
    expect(notFound.canRetry).toBe(false);
  });

  it("distinguishes 409 in-flight (retryAfterSeconds) from payload mismatch", () => {
    const inFlight = mapAttendanceSyncError(
      new ApiError({
        status: 409,
        type: "urn:unihub:error:conflict",
        title: "Conflict",
        detail: "Still in flight",
        retryAfterSeconds: 2,
      }),
    );
    expect(inFlight.kind).toBe("conflict-in-flight");
    expect(inFlight.markFailed).toBe(true);
    expect(inFlight.retryAfterSeconds).toBe(2);

    const mismatch = mapAttendanceSyncError(
      new ApiError({
        status: 409,
        type: "urn:unihub:error:conflict",
        title: "Conflict",
        detail: "Different payload",
      }),
    );
    expect(mismatch.kind).toBe("conflict-mismatch");
    expect(mismatch.markFailed).toBe(false);
    expect(mismatch.canRetry).toBe(true);
  });

  it("classifies 422 canceled/draft workshop vs batch validation error", () => {
    const canceled = mapAttendanceSyncError(
      new ApiError({
        status: 422,
        type: "urn:unihub:error:validation",
        title: "Unprocessable Content",
        detail: "Workshop is in CANCELED status",
      }),
    );
    expect(canceled.kind).toBe("workshop-ineligible");
    expect(canceled.markFailed).toBe(false);
    expect(canceled.canRetry).toBe(false);

    const validation = mapAttendanceSyncError(
      new ApiError({
        status: 422,
        type: "urn:unihub:error:validation",
        title: "Unprocessable Content",
        detail: "The sync batch is invalid",
      }),
    );
    expect(validation.kind).toBe("validation");
    expect(validation.markFailed).toBe(false);
    expect(validation.canRetry).toBe(true);
  });

  it("classifies 429, 500, and 503 as transient FAILED with retryAfterSeconds", () => {
    const rateLimited = mapAttendanceSyncError(
      new ApiError({
        status: 429,
        type: "urn:unihub:error:rate-limited",
        title: "Too Many Requests",
        detail: "Quota exceeded",
        retryAfterSeconds: 15,
      }),
    );
    expect(rateLimited.kind).toBe("rate-limited");
    expect(rateLimited.markFailed).toBe(true);
    expect(rateLimited.retryAfterSeconds).toBe(15);

    const unavailable = mapAttendanceSyncError(
      new ApiError({
        status: 503,
        type: "urn:unihub:error:service-unavailable",
        title: "Service Unavailable",
        detail: "Down",
        retryAfterSeconds: 30,
      }),
    );
    expect(unavailable.kind).toBe("server-unavailable");
    expect(unavailable.markFailed).toBe(true);
    expect(unavailable.retryAfterSeconds).toBe(30);

    const internal = mapAttendanceSyncError(
      new ApiError({
        status: 500,
        type: "urn:unihub:error:internal",
        title: "Internal Server Error",
        detail: "Boom",
      }),
    );
    expect(internal.kind).toBe("server-unavailable");
    expect(internal.markFailed).toBe(true);
  });
});
