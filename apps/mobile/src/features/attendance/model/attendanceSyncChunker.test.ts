import {
  MAX_SYNC_BATCH_SIZE,
  chunkSyncEntries,
  matchesQueueFilter,
} from "./attendanceSyncChunker";
import type { SyncQueueRecord } from "./ticketCaptureTypes";

function makeRecord(index: number): SyncQueueRecord {
  const hex = index.toString(16).padStart(12, "0");
  return {
    syncId: `00000000-0000-4000-8000-${hex}`,
    ownerUserId: "11111111-1111-4111-8111-111111111111",
    workshopId: "22222222-2222-4222-8222-222222222222",
    registrationId: `33333333-3333-4333-8333-${hex}`,
    scannedAt: "2026-12-26T09:00:00.000Z",
    syncStatus: "PENDING",
  };
}

describe("chunkSyncEntries", () => {
  it("returns empty array for zero entries", () => {
    expect(chunkSyncEntries([])).toEqual([]);
  });

  it("keeps 1..500 entries in a single chunk and preserves syncId/scannedAt", () => {
    const records = [makeRecord(1), makeRecord(2), makeRecord(3)];
    const chunks = chunkSyncEntries(records);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toEqual([
      {
        syncId: records[0].syncId,
        registrationId: records[0].registrationId,
        scannedAt: records[0].scannedAt,
      },
      {
        syncId: records[1].syncId,
        registrationId: records[1].registrationId,
        scannedAt: records[1].scannedAt,
      },
      {
        syncId: records[2].syncId,
        registrationId: records[2].registrationId,
        scannedAt: records[2].scannedAt,
      },
    ]);
  });

  it("splits 501 entries into chunks of 500 and 1", () => {
    const records = Array.from({ length: 501 }, (_, idx) => makeRecord(idx));
    const chunks = chunkSyncEntries(records);
    expect(MAX_SYNC_BATCH_SIZE).toBe(500);
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toHaveLength(500);
    expect(chunks[1]).toHaveLength(1);
    expect(chunks[1][0]?.syncId).toBe(records[500]?.syncId);
  });

  it("splits 1200 entries into 3 chunks (500, 500, 200)", () => {
    const records = Array.from({ length: 1200 }, (_, idx) => makeRecord(idx));
    const chunks = chunkSyncEntries(records);
    expect(chunks.map((c) => c.length)).toEqual([500, 500, 200]);
  });
});

describe("matchesQueueFilter", () => {
  it("matches statuses to their filter categories", () => {
    expect(matchesQueueFilter("PENDING", "all")).toBe(true);
    expect(matchesQueueFilter("PENDING", "pending")).toBe(true);
    expect(matchesQueueFilter("PENDING", "synced")).toBe(false);
    expect(matchesQueueFilter("PENDING", "issues")).toBe(false);

    expect(matchesQueueFilter("SUCCESS", "synced")).toBe(true);
    expect(matchesQueueFilter("SUCCESS", "issues")).toBe(false);

    expect(matchesQueueFilter("ALREADY_USED", "issues")).toBe(true);
    expect(matchesQueueFilter("INVALID_TICKET", "issues")).toBe(true);
    expect(matchesQueueFilter("FAILED", "issues")).toBe(true);
    expect(matchesQueueFilter("FAILED", "pending")).toBe(false);
  });
});
