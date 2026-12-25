export interface QrTicketPayload {
  readonly registrationId: string;
  readonly workshopId: string;
  readonly studentId: string;
  readonly issuedAt: string;
}

export type SyncQueueStatus =
  | "PENDING"
  | "SUCCESS"
  | "ALREADY_USED"
  | "INVALID_TICKET"
  | "FAILED";

export interface SyncQueueRecord {
  readonly syncId: string;
  readonly ownerUserId: string;
  readonly workshopId: string;
  readonly registrationId: string;
  readonly scannedAt: string;
  readonly syncStatus: SyncQueueStatus;
}

export interface WorkshopQueueCounts {
  readonly locallyRecorded: number;
  readonly pendingSync: number;
}

export type QrRejectionOutcome =
  | "missing-key"
  | "invalid-format"
  | "invalid-signature"
  | "wrong-workshop";

export type QrVerificationResult =
  | {
      readonly ok: true;
      readonly payload: QrTicketPayload;
      readonly matchedKeyId: string;
    }
  | {
      readonly ok: false;
      readonly outcome: QrRejectionOutcome;
    };

export type CaptureScanOutcome =
  | {
      readonly kind: "recorded";
      readonly registrationId: string;
      readonly syncId: string;
      readonly scannedAt: string;
    }
  | {
      readonly kind: "duplicate";
      readonly registrationId: string;
      readonly originalScannedAt: string;
    }
  | {
      readonly kind: QrRejectionOutcome | "storage-error";
    };
