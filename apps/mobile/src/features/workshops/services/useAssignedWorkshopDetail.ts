import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/shared/transport";
import type {
  AssignedWorkshopDetail,
  AssignedWorkshopSummary,
} from "../model/workshopTypes";
import { useWorkshopsServices } from "./WorkshopsProvider";

export interface UseAssignedWorkshopDetailResult {
  readonly summary: AssignedWorkshopSummary | null;
  readonly detail: AssignedWorkshopDetail | null;
  readonly loading: boolean;
  readonly isUsingCache: boolean;
  readonly error: unknown;
  reload(): Promise<void>;
}

export function useAssignedWorkshopDetail(
  ownerUserId: string | null,
  workshopId: string | undefined,
): UseAssignedWorkshopDetailResult {
  const { workshopsService, localStore } = useWorkshopsServices();
  const [summary, setSummary] = useState<AssignedWorkshopSummary | null>(null);
  const [detail, setDetail] = useState<AssignedWorkshopDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [isUsingCache, setIsUsingCache] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    if (!ownerUserId || !workshopId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const cached = await localStore.getCachedById(ownerUserId, workshopId);
    if (cached) {
      setSummary(cached);
    }

    try {
      const fresh = await workshopsService.getAssignedDetail(workshopId);
      setDetail(fresh);
      setSummary(fresh);
      setIsUsingCache(false);
      await localStore.upsertWorkshops(
        ownerUserId,
        [fresh],
        new Date().toISOString(),
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        await localStore.removeWorkshop(ownerUserId, workshopId);
        setSummary(null);
        setDetail(null);
        setError(err);
      } else if (
        cached &&
        err instanceof ApiError &&
        (err.isNetworkError || err.status === 0 || err.status >= 500)
      ) {
        setIsUsingCache(true);
      } else {
        setError(err);
      }
    } finally {
      setLoading(false);
    }
  }, [localStore, ownerUserId, workshopsService, workshopId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  return {
    summary,
    detail,
    loading,
    isUsingCache,
    error,
    reload: load,
  };
}
