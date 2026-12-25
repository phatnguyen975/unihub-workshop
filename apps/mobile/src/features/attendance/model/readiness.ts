import type { TranslationKey } from "@/shared/i18n";
import type {
  OfflineReadinessStatus,
  PreparationStep,
  PublicKeyRecord,
} from "./publicKeyTypes";

export const DEFAULT_STALE_THRESHOLD_MS = 24 * 60 * 60 * 1000;

export interface PreparationFailureInfo {
  readonly failedSteps: readonly PreparationStep[];
  readonly messageKey: TranslationKey;
  readonly retryAfterSeconds?: number;
}

export interface OfflineReadinessInput {
  readonly workshopStatus: "PUBLISHED" | "COMPLETED";
  readonly workshopLastSyncedAt: string | null;
  readonly activeKey: PublicKeyRecord | null;
  readonly lastFailure: PreparationFailureInfo | null;
  readonly staleThresholdMs?: number;
  readonly now?: Date;
}

export interface OfflineReadinessEvaluation {
  readonly status: OfflineReadinessStatus;
  readonly missingKey: boolean;
  readonly missingWorkshop: boolean;
  readonly staleKey: boolean;
  readonly staleWorkshop: boolean;
  readonly hasRetainedCache: boolean;
  readonly keyFingerprint: string | null;
  readonly keyFetchedAt: string | null;
  readonly workshopSyncedAt: string | null;
  readonly lastFailure: PreparationFailureInfo | null;
}

export function formatKeyFingerprint(keyId: string): string {
  const trimmed = keyId.trim();
  if (trimmed.length <= 16) {
    return trimmed;
  }
  return `${trimmed.slice(0, 8)}…${trimmed.slice(-8)}`;
}

function isOlderThanThreshold(
  isoTimestamp: string | null,
  nowMs: number,
  thresholdMs: number,
): boolean {
  if (!isoTimestamp) {
    return false;
  }
  const parsed = Date.parse(isoTimestamp);
  if (!Number.isFinite(parsed)) {
    return true;
  }
  return nowMs - parsed > thresholdMs;
}

export function evaluateOfflineReadiness(
  input: OfflineReadinessInput,
): OfflineReadinessEvaluation {
  const nowMs = (input.now ?? new Date()).getTime();
  const thresholdMs = input.staleThresholdMs ?? DEFAULT_STALE_THRESHOLD_MS;

  const missingKey = input.activeKey === null;
  const missingWorkshop = input.workshopLastSyncedAt === null;
  const staleKey = isOlderThanThreshold(
    input.activeKey?.issuedAt ?? null,
    nowMs,
    thresholdMs,
  );
  const staleWorkshop = isOlderThanThreshold(
    input.workshopLastSyncedAt,
    nowMs,
    thresholdMs,
  );
  const hasRetainedCache = !missingKey && !missingWorkshop;
  const keyFingerprint = input.activeKey
    ? formatKeyFingerprint(input.activeKey.keyId)
    : null;
  const keyFetchedAt = input.activeKey?.issuedAt ?? null;
  const workshopSyncedAt = input.workshopLastSyncedAt;

  if (input.workshopStatus === "COMPLETED") {
    return {
      status: "completed-readonly",
      missingKey,
      missingWorkshop,
      staleKey,
      staleWorkshop,
      hasRetainedCache,
      keyFingerprint,
      keyFetchedAt,
      workshopSyncedAt,
      lastFailure: null,
    };
  }

  if (input.lastFailure) {
    return {
      status: "failed",
      missingKey,
      missingWorkshop,
      staleKey,
      staleWorkshop,
      hasRetainedCache,
      keyFingerprint,
      keyFetchedAt,
      workshopSyncedAt,
      lastFailure: input.lastFailure,
    };
  }

  if (missingKey || missingWorkshop) {
    return {
      status: "needs-prep",
      missingKey,
      missingWorkshop,
      staleKey,
      staleWorkshop,
      hasRetainedCache,
      keyFingerprint,
      keyFetchedAt,
      workshopSyncedAt,
      lastFailure: null,
    };
  }

  if (staleKey || staleWorkshop) {
    return {
      status: "stale",
      missingKey,
      missingWorkshop,
      staleKey,
      staleWorkshop,
      hasRetainedCache,
      keyFingerprint,
      keyFetchedAt,
      workshopSyncedAt,
      lastFailure: null,
    };
  }

  return {
    status: "ready",
    missingKey,
    missingWorkshop,
    staleKey,
    staleWorkshop,
    hasRetainedCache,
    keyFingerprint,
    keyFetchedAt,
    workshopSyncedAt,
    lastFailure: null,
  };
}
