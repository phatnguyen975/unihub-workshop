import type {
  DatabaseExecutor,
  SqliteBindValue,
  SqliteRunResult,
} from "@/shared/platform";
import { createSyncQueueLocalStore } from "./syncQueueLocalStore";

interface StoredRow {
  sync_id: string;
  owner_user_id: string;
  workshop_id: string;
  registration_id: string;
  scanned_at: string;
  sync_status: string;
}

function createInMemorySyncQueueDb(): DatabaseExecutor & { rows: StoredRow[] } {
  const rows: StoredRow[] = [];
  let userVersion = 0;

  return {
    rows,
    async execAsync(source: string) {
      const match = /PRAGMA\s+user_version\s*=\s*(\d+)/i.exec(source);
      if (match) {
        userVersion = Number(match[1]);
      }
    },
    async getFirstAsync<T>(source: string, ...params: SqliteBindValue[]) {
      if (source.includes("PRAGMA user_version")) {
        return { user_version: userVersion } as T;
      }
      if (source.includes("AS pending_total")) {
        const [owner] = params as [string];
        const total = rows.filter(
          (r) =>
            r.owner_user_id === owner &&
            (r.sync_status === "PENDING" || r.sync_status === "FAILED"),
        ).length;
        return { pending_total: total } as T;
      }
      if (source.includes("COUNT(*)")) {
        const [owner, workshop] = params as [string, string];
        const filtered = rows.filter(
          (r) => r.owner_user_id === owner && r.workshop_id === workshop,
        );
        const pending = filtered.filter(
          (r) => r.sync_status === "PENDING",
        ).length;
        const synced = filtered.filter(
          (r) => r.sync_status === "SUCCESS",
        ).length;
        const failed = filtered.filter(
          (r) => r.sync_status === "FAILED",
        ).length;
        const issues = filtered.filter(
          (r) =>
            r.sync_status === "ALREADY_USED" ||
            r.sync_status === "INVALID_TICKET" ||
            r.sync_status === "FAILED",
        ).length;
        return {
          locally_recorded: filtered.length,
          pending_count: pending,
          synced_count: synced,
          issues_count: issues,
          failed_count: failed,
        } as T;
      }
      const [owner, workshop, reg] = params as [string, string, string];
      const found = rows.find(
        (r) =>
          r.owner_user_id === owner &&
          r.workshop_id === workshop &&
          r.registration_id === reg,
      );
      return (found ?? null) as T | null;
    },
    async getAllAsync<T>(source: string, ...params: SqliteBindValue[]) {
      const [owner, workshop] = params as [string, string];
      let filtered = rows.filter(
        (r) => r.owner_user_id === owner && r.workshop_id === workshop,
      );
      if (source.includes("sync_status IN ('PENDING', 'FAILED')")) {
        filtered = filtered.filter(
          (r) => r.sync_status === "PENDING" || r.sync_status === "FAILED",
        );
        filtered.sort((a, b) =>
          a.scanned_at === b.scanned_at
            ? a.sync_id.localeCompare(b.sync_id)
            : a.scanned_at.localeCompare(b.scanned_at),
        );
      } else {
        filtered.sort((a, b) =>
          a.scanned_at === b.scanned_at
            ? b.sync_id.localeCompare(a.sync_id)
            : b.scanned_at.localeCompare(a.scanned_at),
        );
      }
      return filtered as T[];
    },
    async runAsync(
      source: string,
      ...params: SqliteBindValue[]
    ): Promise<SqliteRunResult> {
      if (source.includes("INSERT INTO mobile_sync_queue")) {
        const [syncId, owner, workshop, reg, scannedAt, status] = params as [
          string,
          string,
          string,
          string,
          string,
          string,
        ];
        rows.push({
          sync_id: syncId,
          owner_user_id: owner,
          workshop_id: workshop,
          registration_id: reg,
          scanned_at: scannedAt,
          sync_status: status,
        });
        return { changes: 1, lastInsertRowId: rows.length };
      }
      if (source.includes("SET sync_status = ?")) {
        const [status, owner, workshop, syncId] = params as [
          string,
          string,
          string,
          string,
        ];
        const target = rows.find(
          (r) =>
            r.owner_user_id === owner &&
            r.workshop_id === workshop &&
            r.sync_id === syncId,
        );
        if (target) {
          target.sync_status = status;
          return { changes: 1, lastInsertRowId: 0 };
        }
        return { changes: 0, lastInsertRowId: 0 };
      }
      if (source.includes("SET sync_status = 'FAILED'")) {
        const [owner, workshop, syncId] = params as [string, string, string];
        const target = rows.find(
          (r) =>
            r.owner_user_id === owner &&
            r.workshop_id === workshop &&
            r.sync_id === syncId &&
            (r.sync_status === "PENDING" || r.sync_status === "FAILED"),
        );
        if (target) {
          target.sync_status = "FAILED";
          return { changes: 1, lastInsertRowId: 0 };
        }
        return { changes: 0, lastInsertRowId: 0 };
      }
      return { changes: 0, lastInsertRowId: 0 };
    },
    async withTransactionAsync(task: () => Promise<void>) {
      await task();
    },
  };
}

describe("createSyncQueueLocalStore", () => {
  it("records a new capture atomically as PENDING and returns updated counts", async () => {
    const db = createInMemorySyncQueueDb();
    const store = createSyncQueueLocalStore(async () => db);

    const result = await store.recordCapture({
      syncId: "sync-1",
      ownerUserId: "staff-1",
      workshopId: "ws-1",
      registrationId: "reg-1",
      scannedAt: "2026-12-25T10:00:00Z",
    });

    expect(result).toEqual({
      kind: "recorded",
      syncId: "sync-1",
      registrationId: "reg-1",
      scannedAt: "2026-12-25T10:00:00Z",
    });

    const counts = await store.getWorkshopCounts("staff-1", "ws-1");
    expect(counts).toEqual({ locallyRecorded: 1, pendingSync: 1 });
  });

  it("detects duplicates for the same owner, workshop and registration", async () => {
    const db = createInMemorySyncQueueDb();
    const store = createSyncQueueLocalStore(async () => db);

    await store.recordCapture({
      syncId: "sync-1",
      ownerUserId: "staff-1",
      workshopId: "ws-1",
      registrationId: "reg-1",
      scannedAt: "2026-12-25T10:00:00Z",
    });

    const dup = await store.recordCapture({
      syncId: "sync-2",
      ownerUserId: "staff-1",
      workshopId: "ws-1",
      registrationId: "reg-1",
      scannedAt: "2026-12-25T10:05:00Z",
    });

    expect(dup).toEqual({
      kind: "duplicate",
      registrationId: "reg-1",
      originalScannedAt: "2026-12-25T10:00:00Z",
    });
    expect(db.rows).toHaveLength(1);
  });

  it("isolates queue rows and counts per owner_user_id (OQ-02)", async () => {
    const db = createInMemorySyncQueueDb();
    const store = createSyncQueueLocalStore(async () => db);

    await store.recordCapture({
      syncId: "sync-1",
      ownerUserId: "staff-A",
      workshopId: "ws-1",
      registrationId: "reg-1",
      scannedAt: "2026-12-25T10:00:00Z",
    });

    const staffBResult = await store.recordCapture({
      syncId: "sync-2",
      ownerUserId: "staff-B",
      workshopId: "ws-1",
      registrationId: "reg-1",
      scannedAt: "2026-12-25T10:01:00Z",
    });

    expect(staffBResult.kind).toBe("recorded");
    await expect(store.getWorkshopCounts("staff-A", "ws-1")).resolves.toEqual({
      locallyRecorded: 1,
      pendingSync: 1,
    });
    await expect(store.getWorkshopCounts("staff-B", "ws-1")).resolves.toEqual({
      locallyRecorded: 1,
      pendingSync: 1,
    });
  });

  it("lists queue entries, applies outcomes, marks failed, and counts PENDING + FAILED as pendingSync", async () => {
    const db = createInMemorySyncQueueDb();
    const store = createSyncQueueLocalStore(async () => db);

    await store.recordCapture({
      syncId: "sync-1",
      ownerUserId: "staff-1",
      workshopId: "ws-1",
      registrationId: "reg-1",
      scannedAt: "2026-12-26T09:00:00Z",
    });
    await store.recordCapture({
      syncId: "sync-2",
      ownerUserId: "staff-1",
      workshopId: "ws-1",
      registrationId: "reg-2",
      scannedAt: "2026-12-26T09:01:00Z",
    });
    await store.recordCapture({
      syncId: "sync-3",
      ownerUserId: "staff-1",
      workshopId: "ws-1",
      registrationId: "reg-3",
      scannedAt: "2026-12-26T09:02:00Z",
    });

    await store.applySyncOutcomes("staff-1", "ws-1", [
      { syncId: "sync-1", status: "SUCCESS" },
    ]);
    await store.markEntriesFailed("staff-1", "ws-1", ["sync-2"]);

    const summary = await store.getWorkshopSummaryCounts("staff-1", "ws-1");
    expect(summary).toEqual({
      locallyRecorded: 3,
      pendingSync: 2,
      pending: 1,
      synced: 1,
      issues: 1,
      failed: 1,
    });

    const candidates = await store.listSyncCandidates("staff-1", "ws-1");
    expect(candidates.map((c) => c.syncId)).toEqual(["sync-2", "sync-3"]);

    const listed = await store.listQueueEntries("staff-1", "ws-1");
    expect(listed.map((r) => r.syncId)).toEqual(["sync-3", "sync-2", "sync-1"]);
  });

  it("counts PENDING and FAILED across all workshops strictly for ownerUserId", async () => {
    const db = createInMemorySyncQueueDb();
    const store = createSyncQueueLocalStore(async () => db);

    await store.recordCapture({
      syncId: "s-1",
      ownerUserId: "staff-1",
      workshopId: "ws-1",
      registrationId: "r-1",
      scannedAt: "2026-12-26T09:00:00Z",
    });
    await store.recordCapture({
      syncId: "s-2",
      ownerUserId: "staff-1",
      workshopId: "ws-1",
      registrationId: "r-2",
      scannedAt: "2026-12-26T09:01:00Z",
    });
    await store.recordCapture({
      syncId: "s-3",
      ownerUserId: "staff-1",
      workshopId: "ws-2",
      registrationId: "r-3",
      scannedAt: "2026-12-26T09:02:00Z",
    });
    await store.recordCapture({
      syncId: "s-4",
      ownerUserId: "staff-2",
      workshopId: "ws-1",
      registrationId: "r-4",
      scannedAt: "2026-12-26T09:03:00Z",
    });

    await store.applySyncOutcomes("staff-1", "ws-1", [
      { syncId: "s-1", status: "SUCCESS" },
    ]);
    await store.markEntriesFailed("staff-1", "ws-1", ["s-2"]);

    await expect(store.countPendingForUser("staff-1")).resolves.toBe(2);
    await expect(store.countPendingForUser("staff-2")).resolves.toBe(1);
    await expect(store.countPendingForUser("staff-3")).resolves.toBe(0);
  });
});
