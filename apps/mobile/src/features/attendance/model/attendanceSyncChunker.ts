import type {
  AttendanceSyncEntryInput,
  QueueFilter,
} from "./attendanceSyncTypes";
import type { SyncQueueRecord, SyncQueueStatus } from "./ticketCaptureTypes";

export const MAX_SYNC_BATCH_SIZE = 500;

export function chunkSyncEntries(
  records: readonly SyncQueueRecord[],
  maxBatchSize: number = MAX_SYNC_BATCH_SIZE,
): AttendanceSyncEntryInput[][] {
  if (records.length === 0) {
    return [];
  }

  const size = Math.max(1, Math.min(maxBatchSize, MAX_SYNC_BATCH_SIZE));
  const chunks: AttendanceSyncEntryInput[][] = [];

  for (let offset = 0; offset < records.length; offset += size) {
    const slice = records.slice(offset, offset + size);
    chunks.push(
      slice.map((record) => ({
        syncId: record.syncId,
        registrationId: record.registrationId,
        scannedAt: record.scannedAt,
      })),
    );
  }

  return chunks;
}

export function matchesQueueFilter(
  status: SyncQueueStatus,
  filter: QueueFilter,
): boolean {
  switch (filter) {
    case "all":
      return true;
    case "pending":
      return status === "PENDING";
    case "synced":
      return status === "SUCCESS";
    case "issues":
      return (
        status === "ALREADY_USED" ||
        status === "INVALID_TICKET" ||
        status === "FAILED"
      );
  }
}
