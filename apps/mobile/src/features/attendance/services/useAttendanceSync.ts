import { useCallback, useEffect, useRef, useState } from "react";
import * as Crypto from "expo-crypto";
import * as Haptics from "expo-haptics";
import { chunkSyncEntries } from "../model/attendanceSyncChunker";
import {
  mapAttendanceSyncError,
  type MappedAttendanceSyncError,
} from "../model/attendanceSyncErrorMapper";
import type {
  AttendanceSyncBatchResult,
  AttendanceSyncSummaryCounts,
} from "../model/attendanceSyncTypes";
import type { SyncQueueRecord } from "../model/ticketCaptureTypes";
import { useAttendanceServices } from "./AttendanceProvider";

const EMPTY_COUNTS: AttendanceSyncSummaryCounts = {
  locallyRecorded: 0,
  pendingSync: 0,
  pending: 0,
  synced: 0,
  issues: 0,
  failed: 0,
};

export interface UseAttendanceSyncOptions {
  readonly ownerUserId: string | null;
  readonly workshopId: string | undefined;
  readonly onCountsChanged?: () => void;
}

export interface UseAttendanceSyncResult {
  readonly entries: readonly SyncQueueRecord[];
  readonly counts: AttendanceSyncSummaryCounts;
  readonly loading: boolean;
  readonly syncing: boolean;
  readonly progress: { readonly done: number; readonly total: number } | null;
  readonly lastResult: AttendanceSyncBatchResult | null;
  readonly syncError: MappedAttendanceSyncError | null;
  readonly refresh: () => Promise<void>;
  readonly syncNow: () => Promise<void>;
  readonly clearBanner: () => void;
}

export function useAttendanceSync({
  ownerUserId,
  workshopId,
  onCountsChanged,
}: UseAttendanceSyncOptions): UseAttendanceSyncResult {
  const { syncQueueLocalStore, attendanceSyncService, getDeviceId } =
    useAttendanceServices();

  const [entries, setEntries] = useState<readonly SyncQueueRecord[]>([]);
  const [counts, setCounts] =
    useState<AttendanceSyncSummaryCounts>(EMPTY_COUNTS);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState<{
    readonly done: number;
    readonly total: number;
  } | null>(null);
  const [lastResult, setLastResult] =
    useState<AttendanceSyncBatchResult | null>(null);
  const [syncError, setSyncError] = useState<MappedAttendanceSyncError | null>(
    null,
  );

  const syncingRef = useRef(false);

  const reloadFromStore = useCallback(async () => {
    if (!ownerUserId || !workshopId) {
      setEntries([]);
      setCounts(EMPTY_COUNTS);
      setLoading(false);
      return;
    }

    try {
      const [nextEntries, nextCounts] = await Promise.all([
        syncQueueLocalStore.listQueueEntries(ownerUserId, workshopId),
        syncQueueLocalStore.getWorkshopSummaryCounts(ownerUserId, workshopId),
      ]);
      setEntries(nextEntries);
      setCounts(nextCounts);
    } finally {
      setLoading(false);
    }
  }, [ownerUserId, syncQueueLocalStore, workshopId]);

  useEffect(() => {
    let active = true;
    if (!ownerUserId || !workshopId) {
      setEntries([]);
      setCounts(EMPTY_COUNTS);
      setLoading(false);
      return;
    }

    setLoading(true);
    void Promise.all([
      syncQueueLocalStore.listQueueEntries(ownerUserId, workshopId),
      syncQueueLocalStore.getWorkshopSummaryCounts(ownerUserId, workshopId),
    ])
      .then(([nextEntries, nextCounts]) => {
        if (!active) {
          return;
        }
        setEntries(nextEntries);
        setCounts(nextCounts);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [ownerUserId, syncQueueLocalStore, workshopId]);

  const syncNow = useCallback(async () => {
    if (!ownerUserId || !workshopId || syncingRef.current) {
      return;
    }

    syncingRef.current = true;
    setSyncing(true);
    setSyncError(null);
    setLastResult(null);

    try {
      const candidates = await syncQueueLocalStore.listSyncCandidates(
        ownerUserId,
        workshopId,
      );
      if (candidates.length === 0) {
        await reloadFromStore();
        return;
      }

      const chunks = chunkSyncEntries(candidates);
      const total = candidates.length;
      let done = 0;
      let succeeded = 0;
      let alreadyUsed = 0;
      let invalidTicket = 0;
      let failed = 0;
      const deviceId = await getDeviceId().catch(() => undefined);

      setProgress({ done: 0, total });

      for (const chunk of chunks) {
        const idempotencyKey = Crypto.randomUUID();
        try {
          const outcomes = await attendanceSyncService.syncBatch({
            workshopId,
            idempotencyKey,
            ...(deviceId ? { deviceId } : {}),
            entries: chunk,
          });

          await syncQueueLocalStore.applySyncOutcomes(
            ownerUserId,
            workshopId,
            outcomes,
          );

          for (const outcome of outcomes) {
            if (outcome.status === "SUCCESS") {
              succeeded += 1;
            } else if (outcome.status === "ALREADY_USED") {
              alreadyUsed += 1;
            } else {
              invalidTicket += 1;
            }
          }

          done += chunk.length;
          setProgress({ done, total });
          await reloadFromStore();
          onCountsChanged?.();
        } catch (error) {
          const mapped = mapAttendanceSyncError(error);
          if (mapped.markFailed) {
            await syncQueueLocalStore.markEntriesFailed(
              ownerUserId,
              workshopId,
              chunk.map((item) => item.syncId),
            );
            failed += chunk.length;
          }
          setSyncError(mapped);
          await reloadFromStore();
          onCountsChanged?.();
          void Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Error,
          ).catch(() => undefined);
          return;
        }
      }

      setLastResult({
        totalSent: total,
        succeeded,
        alreadyUsed,
        invalidTicket,
        failed,
      });

      const hasIssues = alreadyUsed > 0 || invalidTicket > 0 || failed > 0;
      void Haptics.notificationAsync(
        hasIssues
          ? Haptics.NotificationFeedbackType.Warning
          : Haptics.NotificationFeedbackType.Success,
      ).catch(() => undefined);
    } finally {
      syncingRef.current = false;
      setSyncing(false);
      setProgress(null);
    }
  }, [
    attendanceSyncService,
    getDeviceId,
    onCountsChanged,
    ownerUserId,
    reloadFromStore,
    syncQueueLocalStore,
    workshopId,
  ]);

  const clearBanner = useCallback(() => {
    setLastResult(null);
    setSyncError(null);
  }, []);

  return {
    entries,
    counts,
    loading,
    syncing,
    progress,
    lastResult,
    syncError,
    refresh: reloadFromStore,
    syncNow,
    clearBanner,
  };
}
