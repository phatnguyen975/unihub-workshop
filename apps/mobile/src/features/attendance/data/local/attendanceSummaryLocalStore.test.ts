import type { DatabaseExecutor, SqliteRunResult } from "@/shared/platform";
import type { AttendanceSummary } from "../../model/attendanceMonitoringTypes";
import { createAttendanceSummaryLocalStore } from "./attendanceSummaryLocalStore";

interface SummaryRow {
  owner_user_id: string;
  workshop_id: string;
  capacity: number;
  confirmed_count: number;
  checked_in_count: number;
  check_in_percentage: number;
  recent_scans_json: string;
  fetched_at: string;
}

function createInMemoryExecutor(): DatabaseExecutor & {
  rows: Map<string, SummaryRow>;
  userVersion: number;
} {
  const rows = new Map<string, SummaryRow>();
  let userVersion = 0;

  return {
    rows,
    get userVersion() {
      return userVersion;
    },
    async execAsync(source: string) {
      const match = /PRAGMA\s+user_version\s*=\s*(\d+)/i.exec(source);
      if (match) {
        userVersion = Number(match[1]);
      }
    },
    async getFirstAsync<T>(source: string, ...params: unknown[]) {
      if (source.includes("PRAGMA user_version")) {
        return { user_version: userVersion } as T;
      }
      if (
        source.includes("FROM mobile_attendance_summaries") &&
        source.includes("owner_user_id = ? AND workshop_id = ?")
      ) {
        const key = `${String(params[0])}:${String(params[1])}`;
        return (rows.get(key) ?? null) as T | null;
      }
      return null;
    },
    async getAllAsync<T>() {
      return [...rows.values()] as T[];
    },
    async runAsync(
      source: string,
      ...params: unknown[]
    ): Promise<SqliteRunResult> {
      if (
        source.includes("INSERT OR REPLACE INTO mobile_attendance_summaries")
      ) {
        const owner_user_id = String(params[0]);
        const workshop_id = String(params[1]);
        const row: SummaryRow = {
          owner_user_id,
          workshop_id,
          capacity: Number(params[2]),
          confirmed_count: Number(params[3]),
          checked_in_count: Number(params[4]),
          check_in_percentage: Number(params[5]),
          recent_scans_json: String(params[6]),
          fetched_at: String(params[7]),
        };
        rows.set(`${owner_user_id}:${workshop_id}`, row);
        return { changes: 1, lastInsertRowId: rows.size };
      }
      return { changes: 0, lastInsertRowId: 0 };
    },
    async withTransactionAsync(task: () => Promise<void>) {
      await task();
    },
  };
}

describe("createAttendanceSummaryLocalStore", () => {
  const workshopId = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";
  const summary: AttendanceSummary = {
    workshopId,
    capacity: 100,
    confirmedCount: 32,
    checkedInCount: 12,
    checkInPercentage: 37.5,
    recentScans: [
      {
        id: "c342b3a0-3510-4b19-9671-fdff8b653193",
        registrationId: "5adb6f71-8e23-4e63-8c46-c836f6c64881",
        checkedInAt: "2026-12-26T09:04:02Z",
        createdAt: "2026-12-26T09:08:00Z",
        student: {
          id: "11111111-1111-4111-8111-111111111111",
          fullName: "Nguyen Van A",
          studentNumber: "SE123456",
        },
      },
    ],
  };

  it("round-trips summary snapshot and isolates by ownerUserId", async () => {
    const db = createInMemoryExecutor();
    const store = createAttendanceSummaryLocalStore(async () => db);

    expect(await store.getSummary("staff-1", workshopId)).toBeNull();

    await store.saveSummary("staff-1", summary, "2026-12-26T09:10:00Z");

    expect(db.userVersion).toBe(4);
    expect(await store.getSummary("staff-1", workshopId)).toEqual({
      summary,
      fetchedAt: "2026-12-26T09:10:00Z",
    });
    expect(await store.getSummary("staff-2", workshopId)).toBeNull();
  });

  it("overwrites previous snapshot on refresh", async () => {
    const db = createInMemoryExecutor();
    const store = createAttendanceSummaryLocalStore(async () => db);

    await store.saveSummary("staff-1", summary, "2026-12-26T09:10:00Z");
    const updated: AttendanceSummary = {
      ...summary,
      checkedInCount: 15,
      checkInPercentage: 46.88,
    };
    await store.saveSummary("staff-1", updated, "2026-12-26T09:15:00Z");

    expect(await store.getSummary("staff-1", workshopId)).toEqual({
      summary: updated,
      fetchedAt: "2026-12-26T09:15:00Z",
    });
  });

  it("falls back to empty recentScans if stored JSON is corrupted", async () => {
    const db = createInMemoryExecutor();
    const store = createAttendanceSummaryLocalStore(async () => db);
    await store.saveSummary("staff-1", summary, "2026-12-26T09:10:00Z");

    const row = db.rows.get(`staff-1:${workshopId}`);
    if (row) {
      row.recent_scans_json = "{corrupted";
    }

    const loaded = await store.getSummary("staff-1", workshopId);
    expect(loaded?.summary.recentScans).toEqual([]);
  });
});
