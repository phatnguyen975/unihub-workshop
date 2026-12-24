import { describe, expect, it, vi } from "vitest";
import type { TransportResult } from "@/shared/transport/http";
import {
  createHttpStaffWorkshopService,
  type StaffAuthorizedApi,
} from "./staffWorkshopService";

function makeApi(result: TransportResult): StaffAuthorizedApi {
  return {
    request: vi.fn().mockResolvedValue(result),
  };
}

function okResponse(body: unknown): TransportResult {
  return {
    kind: "response",
    response: {
      status: 200,
      retryAfterSeconds: null,
      bodyReadable: true,
      body,
      envelope: null,
      problem: null,
    },
  };
}

const VALID_ID = "b2a3f0b8-22f9-4b6a-9a54-1a8d8d1f20f4";

describe("createHttpStaffWorkshopService", () => {
  it("serializes list query parameters and parses items + cursor", async () => {
    const api = makeApi(
      okResponse({
        success: true,
        data: {
          items: [
            {
              id: VALID_ID,
              title: "Python Workshop",
              slug: "python-workshop",
              description: "Intro",
              coverImageUrl: null,
              location: "Room 301",
              startsAt: "2026-12-10T09:00:00Z",
              endsAt: "2026-12-10T11:00:00Z",
              timezone: "Asia/Ho_Chi_Minh",
              status: "PUBLISHED",
              organizationName: "CS Faculty",
              assignedAt: "2026-12-01T08:00:00Z",
            },
          ],
          cursor: { nextCursor: "abc", hasMore: true },
        },
      }),
    );

    const service = createHttpStaffWorkshopService(api);
    const result = await service.listAssigned({
      q: "python",
      status: "PUBLISHED",
      from: "2026-12-01T00:00:00Z",
      to: "2026-12-31T23:59:59Z",
      cursor: "prev",
      size: 10,
    });

    expect(api.request).toHaveBeenCalledWith(
      "GET",
      "/api/v1/workshops/assigned?q=python&status=PUBLISHED&from=2026-12-01T00%3A00%3A00Z&to=2026-12-31T23%3A59%3A59Z&cursor=prev&size=10",
      undefined,
      { auth: true, signal: undefined },
    );
    expect(result.kind).toBe("ok");
    if (result.kind === "ok") {
      expect(result.items).toHaveLength(1);
      expect(result.items[0].timezone).toBe("Asia/Ho_Chi_Minh");
      expect(result.nextCursor).toBe("abc");
      expect(result.hasMore).toBe(true);
    }
  });

  it("maps attendance snapshot and discards recentScans PII", async () => {
    const api = makeApi(
      okResponse({
        success: true,
        data: {
          workshopId: VALID_ID,
          capacity: 100,
          confirmedCount: 80,
          checkedInCount: 40,
          checkInPercentage: 50,
          recentScans: [
            {
              id: "scan-1",
              student: { fullName: "Secret Student", email: "s@uni.edu" },
            },
          ],
        },
      }),
    );

    const service = createHttpStaffWorkshopService(api);
    const result = await service.getAttendanceSnapshot(VALID_ID);
    expect(result).toEqual({
      kind: "ok",
      snapshot: {
        workshopId: VALID_ID,
        capacity: 100,
        confirmedCount: 80,
        checkedInCount: 40,
        checkInPercentage: 50,
      },
    });
    expect("recentScans" in (result.kind === "ok" ? result.snapshot : {})).toBe(
      false,
    );
  });

  it("rejects invalid UUID without issuing request", async () => {
    const api = makeApi(okResponse({}));
    const service = createHttpStaffWorkshopService(api);
    const result = await service.getAssignedDetail("bad-id");
    expect(result).toEqual({ kind: "error", code: "invalid-id" });
    expect(api.request).not.toHaveBeenCalled();
  });

  it("maps 429 Retry-After and network offline errors", async () => {
    const rateApi = makeApi({
      kind: "response",
      response: {
        status: 429,
        retryAfterSeconds: 15,
        bodyReadable: true,
        body: {},
        envelope: null,
        problem: null,
      },
    });
    const rateRes = await createHttpStaffWorkshopService(rateApi).listAssigned(
      {},
    );
    expect(rateRes).toEqual({
      kind: "error",
      code: "rate-limited",
      retryAfterSeconds: 15,
    });

    const offlineApi = makeApi({ kind: "network" });
    const offlineRes = await createHttpStaffWorkshopService(
      offlineApi,
    ).listAssigned({});
    expect(offlineRes).toEqual({ kind: "error", code: "offline" });
  });
});
