import { runMigrations, type DatabaseExecutor } from "@/shared/platform";
import type { WorkshopQueueCounts } from "../../model/ticketCaptureTypes";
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
}

interface ExistingCaptureRow {
  readonly scanned_at: string;
}

interface CountsRow {
  readonly locally_recorded: number;
  readonly pending_sync: number;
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
      const db = await ensureDb();
      const row = await db.getFirstAsync<CountsRow>(
        `SELECT
           COUNT(*) AS locally_recorded,
           SUM(CASE WHEN sync_status = 'PENDING' THEN 1 ELSE 0 END) AS pending_sync
         FROM mobile_sync_queue
         WHERE owner_user_id = ? AND workshop_id = ?`,
        ownerUserId,
        workshopId,
      );

      return {
        locallyRecorded: row?.locally_recorded ?? 0,
        pendingSync: row?.pending_sync ?? 0,
      };
    },
  };
}
