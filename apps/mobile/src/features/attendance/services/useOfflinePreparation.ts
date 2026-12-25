import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError } from "@/shared/transport";
import { mapPublicKeyError } from "../model/publicKeyErrorMapper";
import type { PreparationStep, PublicKeyRecord } from "../model/publicKeyTypes";
import {
  evaluateOfflineReadiness,
  type OfflineReadinessEvaluation,
  type PreparationFailureInfo,
} from "../model/readiness";
import { useAttendanceServices } from "./AttendanceProvider";

export interface UseOfflinePreparationInput {
  readonly workshopStatus: "PUBLISHED" | "COMPLETED";
  readonly workshopLastSyncedAt: string | null;
  readonly refreshWorkshopDetail: () => Promise<{
    readonly ok: boolean;
    readonly error?: unknown;
    readonly notFound?: boolean;
  }>;
}

export interface UseOfflinePreparationResult {
  readonly activeKey: PublicKeyRecord | null;
  readonly readiness: OfflineReadinessEvaluation;
  readonly loading: boolean;
  readonly preparing: boolean;
  prepare(): Promise<void>;
}

export function useOfflinePreparation(
  input: UseOfflinePreparationInput,
): UseOfflinePreparationResult {
  const { publicKeyService, publicKeysLocalStore } = useAttendanceServices();
  const [activeKey, setActiveKey] = useState<PublicKeyRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [preparing, setPreparing] = useState(false);
  const [lastFailure, setLastFailure] = useState<PreparationFailureInfo | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    void publicKeysLocalStore
      .getActivePublicKey()
      .then((key) => {
        if (active) {
          setActiveKey(key);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [publicKeysLocalStore]);

  const prepare = useCallback(async () => {
    setPreparing(true);
    setLastFailure(null);

    const failedSteps: PreparationStep[] = [];
    let primaryError: unknown = null;

    const [keyResult, workshopResult] = await Promise.all([
      (async () => {
        try {
          const fetched = await publicKeyService.fetchActivePublicKey();
          await publicKeysLocalStore.savePublicKey(fetched);
          setActiveKey(fetched);
          return { ok: true as const };
        } catch (err) {
          return { ok: false as const, error: err };
        }
      })(),
      input.refreshWorkshopDetail(),
    ]);

    if (!keyResult.ok) {
      failedSteps.push("public-key");
      primaryError = keyResult.error;
    }

    if (!workshopResult.ok) {
      failedSteps.push("workshop-detail");
      if (primaryError === null) {
        primaryError = workshopResult.error ?? new Error("WORKSHOP_REFRESH");
      }
    }

    if (failedSteps.length > 0 && !workshopResult.notFound) {
      const mapped = mapPublicKeyError(primaryError);
      const isForbiddenWorkshop =
        primaryError instanceof ApiError && primaryError.status === 403;
      setLastFailure({
        failedSteps,
        messageKey: isForbiddenWorkshop
          ? "workshops.error.forbidden"
          : mapped.messageKey,
        ...(mapped.retryAfterSeconds !== undefined
          ? { retryAfterSeconds: mapped.retryAfterSeconds }
          : {}),
      });
    }

    setPreparing(false);
  }, [input, publicKeyService, publicKeysLocalStore]);

  const readiness = useMemo(
    () =>
      evaluateOfflineReadiness({
        workshopStatus: input.workshopStatus,
        workshopLastSyncedAt: input.workshopLastSyncedAt,
        activeKey,
        lastFailure,
      }),
    [input.workshopStatus, input.workshopLastSyncedAt, activeKey, lastFailure],
  );

  return {
    activeKey,
    readiness,
    loading,
    preparing,
    prepare,
  };
}
