import { ApiError, type HttpClient } from "@/shared/transport";
import { INVALID_SYNC_RESPONSE_ERROR } from "../../model/attendanceSyncErrorMapper";
import { createAttendanceSyncHttpAdapter } from "./attendanceSyncHttpAdapter";

const WORKSHOP_ID = "f0000001-0000-4000-8000-000000000001";
const SYNC_ID_1 = "7f8b0a5c-1aa0-44c6-9b6c-0a19b6c4b1f1";
const SYNC_ID_2 = "3c3d7b2f-8d6d-4f52-bfd9-3f2a7b4b1e20";
const REG_ID_1 = "e0000001-0000-4000-8000-000000000001";
const REG_ID_2 = "e0000001-0000-4000-8000-000000000002";
const IDEMPOTENCY_KEY = "9a1f2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

describe("createAttendanceSyncHttpAdapter", () => {
  it("POSTs batch with Idempotency-Key, deviceId, and parses mixed 207 outcomes", async () => {
    const request = jest.fn().mockResolvedValue([
      { syncId: SYNC_ID_1, status: "SUCCESS" },
      { syncId: SYNC_ID_2, status: "ALREADY_USED" },
    ]);
    const client: HttpClient = { request };
    const adapter = createAttendanceSyncHttpAdapter(client);

    const outcomes = await adapter.syncBatch({
      workshopId: WORKSHOP_ID,
      idempotencyKey: IDEMPOTENCY_KEY,
      deviceId: "mobile-device-1",
      entries: [
        {
          syncId: SYNC_ID_1,
          registrationId: REG_ID_1,
          scannedAt: "2026-12-26T09:00:00Z",
        },
        {
          syncId: SYNC_ID_2,
          registrationId: REG_ID_2,
          scannedAt: "2026-12-26T09:01:00Z",
        },
      ],
    });

    expect(request).toHaveBeenCalledWith(
      `/api/v1/workshops/${WORKSHOP_ID}/attendances/sync`,
      {
        method: "POST",
        headers: {
          "Idempotency-Key": IDEMPOTENCY_KEY,
        },
        body: {
          deviceId: "mobile-device-1",
          entries: [
            {
              syncId: SYNC_ID_1,
              registrationId: REG_ID_1,
              scannedAt: "2026-12-26T09:00:00Z",
            },
            {
              syncId: SYNC_ID_2,
              registrationId: REG_ID_2,
              scannedAt: "2026-12-26T09:01:00Z",
            },
          ],
        },
      },
    );
    expect(outcomes).toEqual([
      { syncId: SYNC_ID_1, status: "SUCCESS" },
      { syncId: SYNC_ID_2, status: "ALREADY_USED" },
    ]);
  });

  it("rejects malformed 207 response shapes", async () => {
    const request = jest
      .fn()
      .mockResolvedValue([{ syncId: SYNC_ID_1, status: "UNKNOWN_STATUS" }]);
    const adapter = createAttendanceSyncHttpAdapter({ request });

    await expect(
      adapter.syncBatch({
        workshopId: WORKSHOP_ID,
        idempotencyKey: IDEMPOTENCY_KEY,
        entries: [
          {
            syncId: SYNC_ID_1,
            registrationId: REG_ID_1,
            scannedAt: "2026-12-26T09:00:00Z",
          },
        ],
      }),
    ).rejects.toThrow(INVALID_SYNC_RESPONSE_ERROR);
  });

  it("rejects response when outcome count does not match submitted entries", async () => {
    const request = jest.fn().mockResolvedValue([]);
    const adapter = createAttendanceSyncHttpAdapter({ request });

    await expect(
      adapter.syncBatch({
        workshopId: WORKSHOP_ID,
        idempotencyKey: IDEMPOTENCY_KEY,
        entries: [
          {
            syncId: SYNC_ID_1,
            registrationId: REG_ID_1,
            scannedAt: "2026-12-26T09:00:00Z",
          },
        ],
      }),
    ).rejects.toThrow(INVALID_SYNC_RESPONSE_ERROR);
  });

  it("propagates ApiError unchanged", async () => {
    const apiError = new ApiError({
      status: 429,
      type: "urn:unihub:error:rate-limited",
      title: "Too Many Requests",
      detail: "Quota exceeded",
      retryAfterSeconds: 10,
    });
    const request = jest.fn().mockRejectedValue(apiError);
    const adapter = createAttendanceSyncHttpAdapter({ request });

    await expect(
      adapter.syncBatch({
        workshopId: WORKSHOP_ID,
        idempotencyKey: IDEMPOTENCY_KEY,
        entries: [
          {
            syncId: SYNC_ID_1,
            registrationId: REG_ID_1,
            scannedAt: "2026-12-26T09:00:00Z",
          },
        ],
      }),
    ).rejects.toBe(apiError);
  });
});
