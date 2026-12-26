import { ApiError } from "@/shared/transport";
import {
  formatAttendanceMonitoringErrorMessage,
  INVALID_SUMMARY_RESPONSE_ERROR,
  mapAttendanceMonitoringError,
} from "./attendanceMonitoringErrorMapper";

describe("mapAttendanceMonitoringError", () => {
  it("maps invalid response error", () => {
    const mapped = mapAttendanceMonitoringError(
      new Error(INVALID_SUMMARY_RESPONSE_ERROR),
    );
    expect(mapped.kind).toBe("invalid-response");
    expect(mapped.canRetry).toBe(true);
    expect(mapped.closeStream).toBe(false);
  });

  it("maps network error (status 0)", () => {
    const mapped = mapAttendanceMonitoringError(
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
    expect(mapped.closeStream).toBe(false);
  });

  it("maps 400, 401, 403, 404 appropriately", () => {
    expect(
      mapAttendanceMonitoringError(
        new ApiError({
          status: 400,
          type: "urn:unihub:error:bad-request",
          title: "Bad Request",
          detail: "Invalid UUID",
        }),
      ),
    ).toMatchObject({
      kind: "bad-request",
      canRetry: false,
      closeStream: true,
    });

    expect(
      mapAttendanceMonitoringError(
        new ApiError({
          status: 401,
          type: "urn:unihub:error:unauthorized",
          title: "Unauthorized",
          detail: "Expired",
        }),
      ),
    ).toMatchObject({
      kind: "session-expired",
      canRetry: false,
      closeStream: true,
    });

    expect(
      mapAttendanceMonitoringError(
        new ApiError({
          status: 403,
          type: "urn:unihub:error:forbidden",
          title: "Forbidden",
          detail: "Not assigned",
        }),
      ),
    ).toMatchObject({ kind: "forbidden", canRetry: false, closeStream: true });

    expect(
      mapAttendanceMonitoringError(
        new ApiError({
          status: 404,
          type: "urn:unihub:error:not-found",
          title: "Not Found",
          detail: "Missing workshop",
        }),
      ),
    ).toMatchObject({ kind: "not-found", canRetry: false, closeStream: true });
  });

  it("maps 429 and 503 with retryAfterSeconds and pauses polling", () => {
    const rateLimited = mapAttendanceMonitoringError(
      new ApiError({
        status: 429,
        type: "urn:unihub:error:rate-limited",
        title: "Too Many Requests",
        detail: "Slow down",
        retryAfterSeconds: 12,
      }),
    );
    expect(rateLimited).toMatchObject({
      kind: "rate-limited",
      canRetry: true,
      closeStream: false,
      retryAfterSeconds: 12,
    });

    const unavailable = mapAttendanceMonitoringError(
      new ApiError({
        status: 503,
        type: "urn:unihub:error:service-unavailable",
        title: "Service Unavailable",
        detail: "Replica down",
        retryAfterSeconds: 5,
      }),
    );
    expect(unavailable).toMatchObject({
      kind: "server-unavailable",
      canRetry: true,
      closeStream: false,
      retryAfterSeconds: 5,
    });

    const formatted = formatAttendanceMonitoringErrorMessage(
      rateLimited,
      (key) => {
        if (key === "attendance.monitoring.error.rateLimited") {
          return "Too many requests.";
        }
        if (key === "auth.error.retryAfterSeconds") {
          return "Try again in {{seconds}}s.";
        }
        return key;
      },
    );
    expect(formatted).toBe("Too many requests. Try again in 12s.");
  });
});
