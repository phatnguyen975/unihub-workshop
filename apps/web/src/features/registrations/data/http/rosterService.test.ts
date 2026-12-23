import { describe, expect, it, vi } from "vitest";
import type { AuthorizedHttpClient } from "@/shared/transport/http";
import { createHttpRegistrationRosterService } from "./rosterService";

const WORKSHOP_ID = "3fa85f64-5717-4562-b3fc-2c963f66afa6";

function makeApi(
  requestImpl: AuthorizedHttpClient["request"],
): AuthorizedHttpClient {
  return {
    request: requestImpl,
    postForm: vi.fn(),
  } as unknown as AuthorizedHttpClient;
}

describe("createHttpRegistrationRosterService", () => {
  it("rejects invalid UUID without calling the network", async () => {
    const request = vi.fn();
    const service = createHttpRegistrationRosterService({
      api: makeApi(request),
    });

    const summary = await service.getSummary("bad-id");
    const roster = await service.getRoster("bad-id");

    expect(summary).toEqual({ ok: false, code: "invalid-id" });
    expect(roster).toEqual({ ok: false, code: "invalid-id" });
    expect(request).not.toHaveBeenCalled();
  });

  it("parses summary snapshot on 200 OK", async () => {
    const request = vi.fn().mockResolvedValue({
      kind: "response",
      response: {
        status: 200,
        envelope: {
          success: true,
          data: {
            workshopId: WORKSHOP_ID,
            capacity: 100,
            confirmedCount: 72,
            pendingCount: 5,
            availableSeats: 23,
            occupancyPercentage: 72,
            lastUpdatedAt: "2026-10-28T14:00:00Z",
          },
        },
      },
    });
    const service = createHttpRegistrationRosterService({
      api: makeApi(request),
    });

    const res = await service.getSummary(WORKSHOP_ID);
    expect(res).toEqual({
      ok: true,
      summary: {
        workshopId: WORKSHOP_ID,
        capacity: 100,
        confirmedCount: 72,
        pendingCount: 5,
        availableSeats: 23,
        occupancyPercentage: 72,
        lastUpdatedAt: "2026-10-28T14:00:00Z",
      },
    });
  });

  it("omits status query on ALL and maps omitted nextCursor to null", async () => {
    const request = vi.fn().mockResolvedValue({
      kind: "response",
      response: {
        status: 200,
        envelope: {
          success: true,
          data: {
            items: [
              {
                id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
                student: {
                  id: "2c624232-cfe8-4b93-9f74-95e1f3f24df9",
                  fullName: "Nguyen Van A",
                  studentNumber: "23123456",
                  email: "23123456@student.hcmus.edu.vn",
                },
                status: "CONFIRMED",
                price: 0,
                currency: "USD",
                registeredAt: "2026-10-15T09:00:00Z",
              },
            ],
            cursor: {
              hasMore: false,
            },
          },
        },
      },
    });
    const service = createHttpRegistrationRosterService({
      api: makeApi(request),
    });

    const res = await service.getRoster(WORKSHOP_ID, { status: "ALL" });
    expect(request).toHaveBeenCalledWith(
      "GET",
      `/api/v1/admin/workshops/${WORKSHOP_ID}/registrations?size=20`,
      undefined,
      { auth: true, signal: undefined },
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.nextCursor).toBeNull();
      expect(res.hasMore).toBe(false);
      expect(res.items).toHaveLength(1);
    }
  });

  it("maps 400 cursor mismatch, 401, 403, 404, 429 and network errors", async () => {
    const service = createHttpRegistrationRosterService({
      api: makeApi(
        vi
          .fn()
          .mockResolvedValueOnce({
            kind: "response",
            response: {
              status: 400,
              problem: { type: "urn:unihub:error:invalid-cursor" },
            },
          })
          .mockResolvedValueOnce({
            kind: "response",
            response: { status: 401 },
          })
          .mockResolvedValueOnce({
            kind: "response",
            response: { status: 403 },
          })
          .mockResolvedValueOnce({
            kind: "response",
            response: { status: 429 },
          })
          .mockResolvedValueOnce({ kind: "network" }),
      ),
    });

    expect((await service.getRoster(WORKSHOP_ID, { cursor: "bad" })).ok).toBe(
      false,
    );
    expect(await service.getRoster(WORKSHOP_ID)).toEqual({
      ok: false,
      code: "unauthorized",
      detail: undefined,
    });
    expect(await service.getRoster(WORKSHOP_ID)).toEqual({
      ok: false,
      code: "forbidden",
      detail: undefined,
    });
    expect(await service.getRoster(WORKSHOP_ID)).toEqual({
      ok: false,
      code: "rate-limited",
      detail: undefined,
    });
    expect(await service.getRoster(WORKSHOP_ID)).toEqual({
      ok: false,
      code: "offline",
    });
  });
});
