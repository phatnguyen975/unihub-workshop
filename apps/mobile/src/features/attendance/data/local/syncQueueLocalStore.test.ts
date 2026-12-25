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
      if (source.includes("COUNT(*)")) {
        const [owner, workshop] = params as [string, string];
        const filtered = rows.filter(
          (r) => r.owner_user_id === owner && r.workshop_id === workshop,
        );
        const pending = filtered.filter(
          (r) => r.sync_status === "PENDING",
        ).length;
        return {
          locally_recorded: filtered.length,
          pending_sync: pending,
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
    async getAllAsync<T>() {
      return [] as T[];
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
});
