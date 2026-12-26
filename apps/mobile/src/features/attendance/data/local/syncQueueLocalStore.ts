import { runMigrations, type DatabaseExecutor } from "@/shared/platform";
import type {
  AttendanceSyncOutcome,
  AttendanceSyncSummaryCounts,
} from "../../model/attendanceSyncTypes";
import type {
  SyncQueueRecord,
  SyncQueueStatus,
  WorkshopQueueCounts,
} from "../../model/ticketCaptureTypes";
import { attendanceSyncQueueMigrationV3 } from "./attendanceSchema";

export interface RecordCaptureInput {
  readonly syncId: string;
  readonly ownerUserId: string;
  readonly workshopId: string;
  readonly registrationId: string;
  readonly scannedAt: string;
}

export type RecordCaptureResult =
  | {
      readonly kind: "recorded";
      readonly syncId: string;
      readonly registrationId: string;
      readonly scannedAt: string;
    }
  | {
      readonly kind: "duplicate";
      readonly registrationId: string;
      readonly originalScannedAt: string;
    };

export interface SyncQueueLocalStore {
  recordCapture(input: RecordCaptureInput): Promise<RecordCaptureResult>;
  getWorkshopCounts(
    ownerUserId: string,
    workshopId: string,
  ): Promise<WorkshopQueueCounts>;
  getWorkshopSummaryCounts(
    ownerUserId: string,
    workshopId: string,
  ): Promise<AttendanceSyncSummaryCounts>;
  countPendingForUser(ownerUserId: string): Promise<number>;
  listQueueEntries(
    ownerUserId: string,
    workshopId: string,
  ): Promise<SyncQueueRecord[]>;
  listSyncCandidates(
    ownerUserId: string,
    workshopId: string,
  ): Promise<SyncQueueRecord[]>;
  applySyncOutcomes(
    ownerUserId: string,
    workshopId: string,
    outcomes: readonly AttendanceSyncOutcome[],
  ): Promise<void>;
  markEntriesFailed(
    ownerUserId: string,
    workshopId: string,
    syncIds: readonly string[],
  ): Promise<void>;
}

interface ExistingCaptureRow {
  readonly scanned_at: string;
}

interface SyncQueueRow {
  readonly sync_id: string;
  readonly owner_user_id: string;
  readonly workshop_id: string;
  readonly registration_id: string;
  readonly scanned_at: string;
  readonly sync_status: SyncQueueStatus;
}

interface SummaryCountsRow {
  readonly locally_recorded: number;
  readonly pending_count: number | null;
  readonly synced_count: number | null;
  readonly issues_count: number | null;
  readonly failed_count: number | null;
}

interface PendingTotalRow {
  readonly pending_total: number | null;
}

function mapQueueRow(row: SyncQueueRow): SyncQueueRecord {
  return {
    syncId: row.sync_id,
    ownerUserId: row.owner_user_id,
    workshopId: row.workshop_id,
    registrationId: row.registration_id,
    scannedAt: row.scanned_at,
    syncStatus: row.sync_status,
  };
}

export function createSyncQueueLocalStore(
  getDb: () => Promise<DatabaseExecutor>,
): SyncQueueLocalStore {
  let migrated = false;

  async function ensureDb(): Promise<DatabaseExecutor> {
    const db = await getDb();
    if (!migrated) {
      await runMigrations(db, [attendanceSyncQueueMigrationV3]);
      migrated = true;
    }
    return db;
  }

  return {
    async recordCapture(input) {
      const db = await ensureDb();
      let outcome: RecordCaptureResult = {
        kind: "recorded",
        syncId: input.syncId,
        registrationId: input.registrationId,
        scannedAt: input.scannedAt,
      };

      await db.withTransactionAsync(async () => {
        const existing = await db.getFirstAsync<ExistingCaptureRow>(
          `SELECT scanned_at
           FROM mobile_sync_queue
           WHERE owner_user_id = ? AND workshop_id = ? AND registration_id = ?
           LIMIT 1`,
          input.ownerUserId,
          input.workshopId,
          input.registrationId,
        );

        if (existing) {
          outcome = {
            kind: "duplicate",
            registrationId: input.registrationId,
            originalScannedAt: existing.scanned_at,
          };
          return;
        }

        await db.runAsync(
          `INSERT INTO mobile_sync_queue (
            sync_id, owner_user_id, workshop_id, registration_id, scanned_at, sync_status
          ) VALUES (?, ?, ?, ?, ?, ?)`,
          input.syncId,
          input.ownerUserId,
          input.workshopId,
          input.registrationId,
          input.scannedAt,
          "PENDING",
        );
      });

      return outcome;
    },

    async getWorkshopCounts(ownerUserId, workshopId) {
      const summary = await this.getWorkshopSummaryCounts(
        ownerUserId,
        workshopId,
      );
      return {
        locallyRecorded: summary.locallyRecorded,
        pendingSync: summary.pendingSync,
      };
    },

    async getWorkshopSummaryCounts(ownerUserId, workshopId) {
      const db = await ensureDb();
      const row = await db.getFirstAsync<SummaryCountsRow>(
        `SELECT
           COUNT(*) AS locally_recorded,
           SUM(CASE WHEN sync_status = 'PENDING' THEN 1 ELSE 0 END) AS pending_count,
           SUM(CASE WHEN sync_status = 'SUCCESS' THEN 1 ELSE 0 END) AS synced_count,
           SUM(CASE WHEN sync_status IN ('ALREADY_USED', 'INVALID_TICKET', 'FAILED') THEN 1 ELSE 0 END) AS issues_count,
           SUM(CASE WHEN sync_status = 'FAILED' THEN 1 ELSE 0 END) AS failed_count
         FROM mobile_sync_queue
         WHERE owner_user_id = ? AND workshop_id = ?`,
        ownerUserId,
        workshopId,
      );

      const pending = row?.pending_count ?? 0;
      const failed = row?.failed_count ?? 0;

      return {
        locallyRecorded: row?.locally_recorded ?? 0,
        pendingSync: pending + failed,
        pending,
        synced: row?.synced_count ?? 0,
        issues: row?.issues_count ?? 0,
        failed,
      };
    },

    async countPendingForUser(ownerUserId) {
      const db = await ensureDb();
      const row = await db.getFirstAsync<PendingTotalRow>(
        `SELECT COUNT(*) AS pending_total
         FROM mobile_sync_queue
         WHERE owner_user_id = ? AND sync_status IN ('PENDING', 'FAILED')`,
        ownerUserId,
      );
      return row?.pending_total ?? 0;
    },

    async listQueueEntries(ownerUserId, workshopId) {
      const db = await ensureDb();
      const rows = await db.getAllAsync<SyncQueueRow>(
        `SELECT sync_id, owner_user_id, workshop_id, registration_id, scanned_at, sync_status
         FROM mobile_sync_queue
         WHERE owner_user_id = ? AND workshop_id = ?
         ORDER BY scanned_at DESC, sync_id DESC`,
        ownerUserId,
        workshopId,
      );
      return rows.map(mapQueueRow);
    },

    async listSyncCandidates(ownerUserId, workshopId) {
      const db = await ensureDb();
      const rows = await db.getAllAsync<SyncQueueRow>(
        `SELECT sync_id, owner_user_id, workshop_id, registration_id, scanned_at, sync_status
         FROM mobile_sync_queue
         WHERE owner_user_id = ? AND workshop_id = ? AND sync_status IN ('PENDING', 'FAILED')
         ORDER BY scanned_at ASC, sync_id ASC`,
        ownerUserId,
        workshopId,
      );
      return rows.map(mapQueueRow);
    },

    async applySyncOutcomes(ownerUserId, workshopId, outcomes) {
      if (outcomes.length === 0) {
        return;
      }
      const db = await ensureDb();
      await db.withTransactionAsync(async () => {
        for (const outcome of outcomes) {
          await db.runAsync(
            `UPDATE mobile_sync_queue
             SET sync_status = ?
             WHERE owner_user_id = ? AND workshop_id = ? AND sync_id = ?`,
            outcome.status,
            ownerUserId,
            workshopId,
            outcome.syncId,
          );
        }
      });
    },

    async markEntriesFailed(ownerUserId, workshopId, syncIds) {
      if (syncIds.length === 0) {
        return;
      }
      const db = await ensureDb();
      await db.withTransactionAsync(async () => {
        for (const syncId of syncIds) {
          await db.runAsync(
            `UPDATE mobile_sync_queue
             SET sync_status = 'FAILED'
             WHERE owner_user_id = ? AND workshop_id = ? AND sync_id = ?
               AND sync_status IN ('PENDING', 'FAILED')`,
            ownerUserId,
            workshopId,
            syncId,
          );
        }
      });
    },
  };
}
