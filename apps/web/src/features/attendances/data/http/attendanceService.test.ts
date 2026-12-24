import { describe, expect, it, vi } from "vitest";
import type { AuthorizedHttpClient } from "@/shared/transport/http";
import { createHttpAttendanceMonitoringService } from "./attendanceService";

const WORKSHOP_ID = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";

function mockApi(result: Awaited<ReturnType<AuthorizedHttpClient["request"]>>) {
  return {
    request: vi.fn().mockResolvedValue(result),
  } as unknown as AuthorizedHttpClient;
}

describe("createHttpAttendanceMonitoringService", () => {
  it("rejects invalid UUID without issuing network request", async () => {
    const api = mockApi({ kind: "network" });
    const service = createHttpAttendanceMonitoringService({ api });
    const result = await service.getSummary("bad-id");
    expect(result).toEqual({ ok: false, code: "invalid-id" });
    expect(api.request).not.toHaveBeenCalled();
  });

  it("parses attendance summary with optional student metadata", async () => {
    const api = mockApi({
      kind: "response",
      response: {
        status: 200,
        retryAfterSeconds: null,
        bodyReadable: true,
        body: null,
        problem: null,
        envelope: {
          message: "ok",
          data: {
            workshopId: WORKSHOP_ID,
            capacity: 100,
            confirmedCount: 32,
            checkedInCount: 2,
            checkInPercentage: 6.25,
            recentScans: [
              {
                id: "scan-1",
                registrationId: "reg-1",
                checkedInAt: "2026-12-24T09:04:00Z",
                createdAt: "2026-12-24T09:05:00Z",
                student: {
                  id: "stu-1",
                  fullName: "Ada Lovelace",
                  studentNumber: "SE123",
                  email: "ada@uni.edu",
                },
              },
              {
                id: "scan-2",
                registrationId: "reg-2",
                checkedInAt: "2026-12-24T09:03:00Z",
                createdAt: "2026-12-24T09:05:00Z",
              },
            ],
          },
        },
      },
    });
    const service = createHttpAttendanceMonitoringService({ api });
    const result = await service.getSummary(WORKSHOP_ID);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.summary.checkedInCount).toBe(2);
      expect(result.summary.recentScans[0]?.student?.fullName).toBe(
        "Ada Lovelace",
      );
      expect(result.summary.recentScans[1]?.student).toBeNull();
    }
  });

  it("maps 503 with Retry-After header", async () => {
    const api = mockApi({
      kind: "response",
      response: {
        status: 503,
        retryAfterSeconds: 12,
        bodyReadable: true,
        body: null,
        envelope: null,
        problem: {
          type: "urn:unihub:error:service-unavailable",
          title: "Service Unavailable",
          status: 503,
          detail: "Try again later",
        },
      },
    });
    const service = createHttpAttendanceMonitoringService({ api });
    const result = await service.getSummary(WORKSHOP_ID);
    expect(result).toEqual({
      ok: false,
      code: "unavailable",
      detail: "Try again later",
      retryAfterSeconds: 12,
    });
  });

  it("maps network failure to offline", async () => {
    const api = mockApi({ kind: "network" });
    const service = createHttpAttendanceMonitoringService({ api });
    expect(await service.getSummary(WORKSHOP_ID)).toEqual({
      ok: false,
      code: "offline",
    });
  });
});
