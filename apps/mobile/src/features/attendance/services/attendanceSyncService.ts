import type {
  AttendanceSyncEntryInput,
  AttendanceSyncOutcome,
} from "../model/attendanceSyncTypes";

export interface SyncBatchRequest {
  readonly workshopId: string;
  readonly idempotencyKey: string;
  readonly deviceId?: string;
  readonly entries: readonly AttendanceSyncEntryInput[];
}

export interface AttendanceSyncService {
  syncBatch(request: SyncBatchRequest): Promise<AttendanceSyncOutcome[]>;
}
