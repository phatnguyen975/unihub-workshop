import { runMigrations, type DatabaseExecutor } from "@/shared/platform";
import type {
  AttendanceSummary,
  CachedAttendanceSummary,
  RecentScan,
} from "../../model/attendanceMonitoringTypes";
import { attendanceSummaryCacheMigrationV4 } from "./attendanceSchema";

export interface AttendanceSummaryLocalStore {
  getSummary(
    ownerUserId: string,
    workshopId: string,
  ): Promise<CachedAttendanceSummary | null>;
  saveSummary(
    ownerUserId: string,
    summary: AttendanceSummary,
    fetchedAt: string,
  ): Promise<void>;
}

interface AttendanceSummaryRow {
  readonly owner_user_id: string;
  readonly workshop_id: string;
  readonly capacity: number;
  readonly confirmed_count: number;
  readonly checked_in_count: number;
  readonly check_in_percentage: number;
  readonly recent_scans_json: string;
  readonly fetched_at: string;
}

function parseRecentScans(raw: string): RecentScan[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RecentScan[]) : [];
  } catch {
    return [];
  }
}

export function createAttendanceSummaryLocalStore(
  getDb: () => Promise<DatabaseExecutor>,
): AttendanceSummaryLocalStore {
  let migrated = false;

  async function ensureDb(): Promise<DatabaseExecutor> {
    const db = await getDb();
    if (!migrated) {
      await runMigrations(db, [attendanceSummaryCacheMigrationV4]);
      migrated = true;
    }
    return db;
  }

  return {
    async getSummary(ownerUserId, workshopId) {
      const db = await ensureDb();
      const row = await db.getFirstAsync<AttendanceSummaryRow>(
        `SELECT
           owner_user_id,
           workshop_id,
           capacity,
           confirmed_count,
           checked_in_count,
           check_in_percentage,
           recent_scans_json,
           fetched_at
         FROM mobile_attendance_summaries
         WHERE owner_user_id = ? AND workshop_id = ?
         LIMIT 1`,
        ownerUserId,
        workshopId,
      );

      if (!row) {
        return null;
      }

      return {
        summary: {
          workshopId: row.workshop_id,
          capacity: row.capacity,
          confirmedCount: row.confirmed_count,
          checkedInCount: row.checked_in_count,
          checkInPercentage: row.check_in_percentage,
          recentScans: parseRecentScans(row.recent_scans_json),
        },
        fetchedAt: row.fetched_at,
      };
    },

    async saveSummary(ownerUserId, summary, fetchedAt) {
      const db = await ensureDb();
      await db.runAsync(
        `INSERT OR REPLACE INTO mobile_attendance_summaries (
          owner_user_id,
          workshop_id,
          capacity,
          confirmed_count,
          checked_in_count,
          check_in_percentage,
          recent_scans_json,
          fetched_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ownerUserId,
        summary.workshopId,
        summary.capacity,
        summary.confirmedCount,
        summary.checkedInCount,
        summary.checkInPercentage,
        JSON.stringify(summary.recentScans),
        fetchedAt,
      );
    },
  };
}
