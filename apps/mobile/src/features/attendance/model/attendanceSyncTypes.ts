import type { SyncQueueStatus } from "./ticketCaptureTypes";

export type QueueFilter = "all" | "pending" | "synced" | "issues";

export type AttendanceSyncServerStatus =
  "SUCCESS" | "ALREADY_USED" | "INVALID_TICKET";

export interface AttendanceSyncEntryInput {
  readonly syncId: string;
  readonly registrationId: string;
  readonly scannedAt: string;
}

export interface AttendanceSyncOutcome {
  readonly syncId: string;
  readonly status: AttendanceSyncServerStatus;
}

export interface AttendanceSyncSummaryCounts {
  readonly locallyRecorded: number;
  readonly pendingSync: number;
  readonly pending: number;
  readonly synced: number;
  readonly issues: number;
  readonly failed: number;
}

export interface AttendanceSyncBatchResult {
  readonly totalSent: number;
  readonly succeeded: number;
  readonly alreadyUsed: number;
  readonly invalidTicket: number;
  readonly failed: number;
}

export function isTerminalSyncStatus(
  status: SyncQueueStatus,
): status is AttendanceSyncServerStatus {
  return (
    status === "SUCCESS" ||
    status === "ALREADY_USED" ||
    status === "INVALID_TICKET"
  );
}
