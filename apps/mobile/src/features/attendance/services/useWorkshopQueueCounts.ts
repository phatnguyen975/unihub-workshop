import { useCallback, useEffect, useState } from "react";
import type { WorkshopQueueCounts } from "../model/ticketCaptureTypes";
import { useAttendanceServices } from "./AttendanceProvider";

export interface UseWorkshopQueueCountsResult {
  readonly counts: WorkshopQueueCounts;
  readonly refresh: () => Promise<void>;
}

const ZERO_COUNTS: WorkshopQueueCounts = {
  locallyRecorded: 0,
  pendingSync: 0,
};

export function useWorkshopQueueCounts(
  ownerUserId: string | null,
  workshopId: string | undefined,
): UseWorkshopQueueCountsResult {
  const { syncQueueLocalStore } = useAttendanceServices();
  const [counts, setCounts] = useState<WorkshopQueueCounts>(ZERO_COUNTS);

  const refresh = useCallback(async () => {
    if (!ownerUserId || !workshopId) {
      setCounts(ZERO_COUNTS);
      return;
    }
    try {
      const next = await syncQueueLocalStore.getWorkshopCounts(
        ownerUserId,
        workshopId,
      );
      setCounts(next);
    } catch {
      // Retain last known counts on transient read error.
    }
  }, [ownerUserId, syncQueueLocalStore, workshopId]);

  useEffect(() => {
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
      .catch(() => {
        // Retain last known counts on transient read error.
      });

    return () => {
      active = false;
    };
  }, [ownerUserId, syncQueueLocalStore, workshopId]);

  return { counts, refresh };
}
