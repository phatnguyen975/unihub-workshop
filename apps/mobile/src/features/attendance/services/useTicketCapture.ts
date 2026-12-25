import { useCallback, useEffect, useRef, useState } from "react";
import * as Crypto from "expo-crypto";
import * as Haptics from "expo-haptics";
import { verifyRsaSha256Signature } from "@/shared/platform";
import type { PublicKeyRecord } from "../model/publicKeyTypes";
import {
  createScanCooldownGate,
  verifyQrTicketOffline,
} from "../model/qrTicketVerifier";
import type {
  CaptureScanOutcome,
  WorkshopQueueCounts,
} from "../model/ticketCaptureTypes";
import { useAttendanceServices } from "./AttendanceProvider";

export interface UseTicketCaptureInput {
  readonly ownerUserId: string | null;
  readonly workshopId: string | undefined;
  readonly cooldownMs?: number;
}

export interface UseTicketCaptureResult {
  readonly counts: WorkshopQueueCounts;
  readonly lastOutcome: CaptureScanOutcome | null;
  readonly processing: boolean;
  readonly handleBarcodeScanned: (rawQr: string) => Promise<void>;
  readonly clearOutcome: () => void;
}

const ZERO_COUNTS: WorkshopQueueCounts = {
  locallyRecorded: 0,
  pendingSync: 0,
};

async function fireHaptic(
  type: Haptics.NotificationFeedbackType,
): Promise<void> {
  try {
    await Haptics.notificationAsync(type);
  } catch {
    // Haptics are best-effort across devices.
  }
}

export function useTicketCapture(
  input: UseTicketCaptureInput,
): UseTicketCaptureResult {
  const { publicKeysLocalStore, syncQueueLocalStore } = useAttendanceServices();
  const [publicKeys, setPublicKeys] = useState<readonly PublicKeyRecord[]>([]);
  const [counts, setCounts] = useState<WorkshopQueueCounts>(ZERO_COUNTS);
  const [lastOutcome, setLastOutcome] = useState<CaptureScanOutcome | null>(
    null,
  );
  const [processing, setProcessing] = useState(false);

  const cooldownRef = useRef(createScanCooldownGate(input.cooldownMs));
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busyRef = useRef(false);

  const scheduleDismiss = useCallback(() => {
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
    }
    dismissTimerRef.current = setTimeout(() => {
      setLastOutcome(null);
    }, input.cooldownMs ?? 1800);
  }, [input.cooldownMs]);

  useEffect(() => {
    let active = true;
    void publicKeysLocalStore
      .listPublicKeys()
      .then((keys) => {
        if (active) {
          setPublicKeys(keys);
        }
      })
      .catch(() => {
        if (active) {
          setPublicKeys([]);
        }
      });

    return () => {
      active = false;
      if (dismissTimerRef.current) {
        clearTimeout(dismissTimerRef.current);
      }
    };
  }, [publicKeysLocalStore]);

  useEffect(() => {
    const ownerUserId = input.ownerUserId;
    const workshopId = input.workshopId;
    if (!ownerUserId || !workshopId) {
      return;
    }
    let active = true;
    void syncQueueLocalStore
      .getWorkshopCounts(ownerUserId, workshopId)
      .then((next) => {
        if (active) {
          setCounts(next);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [input.ownerUserId, input.workshopId, syncQueueLocalStore]);

  const clearOutcome = useCallback(() => {
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
    }
    setLastOutcome(null);
  }, []);

  const handleBarcodeScanned = useCallback(
    async (rawQr: string) => {
      if (!input.ownerUserId || !input.workshopId || busyRef.current) {
        return;
      }
      if (!cooldownRef.current.shouldProcess(rawQr)) {
        return;
      }

      busyRef.current = true;
      setProcessing(true);

      try {
        const verification = await verifyQrTicketOffline({
          rawQr,
          expectedWorkshopId: input.workshopId,
          publicKeys,
          verifySignature: verifyRsaSha256Signature,
        });

        if (!verification.ok) {
          setLastOutcome({ kind: verification.outcome });
          await fireHaptic(Haptics.NotificationFeedbackType.Error);
          scheduleDismiss();
          return;
        }

        const stored = await syncQueueLocalStore.recordCapture({
          syncId: Crypto.randomUUID(),
          ownerUserId: input.ownerUserId,
          workshopId: input.workshopId,
          registrationId: verification.payload.registrationId,
          scannedAt: new Date().toISOString(),
        });

        if (stored.kind === "duplicate") {
          setLastOutcome({
            kind: "duplicate",
            registrationId: stored.registrationId,
            originalScannedAt: stored.originalScannedAt,
          });
          await fireHaptic(Haptics.NotificationFeedbackType.Warning);
        } else {
          setLastOutcome({
            kind: "recorded",
            registrationId: stored.registrationId,
            syncId: stored.syncId,
            scannedAt: stored.scannedAt,
          });
          const nextCounts = await syncQueueLocalStore.getWorkshopCounts(
            input.ownerUserId,
            input.workshopId,
          );
          setCounts(nextCounts);
          await fireHaptic(Haptics.NotificationFeedbackType.Success);
        }
        scheduleDismiss();
      } catch {
        setLastOutcome({ kind: "storage-error" });
        await fireHaptic(Haptics.NotificationFeedbackType.Error);
        scheduleDismiss();
      } finally {
        busyRef.current = false;
        setProcessing(false);
      }
    },
    [
      input.ownerUserId,
      input.workshopId,
      publicKeys,
      scheduleDismiss,
      syncQueueLocalStore,
    ],
  );

  return {
    counts,
    lastOutcome,
    processing,
    handleBarcodeScanned,
    clearOutcome,
  };
}
