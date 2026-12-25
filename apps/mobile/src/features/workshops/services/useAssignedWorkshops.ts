import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/shared/transport";
import {
  buildAssignedWorkshopsQuery,
  isUnfilteredSnapshotQuery,
} from "../model/workshopFilters";
import type {
  AssignedWorkshopSummary,
  WorkshopFilterState,
} from "../model/workshopTypes";
import { useWorkshopsServices } from "./WorkshopsProvider";

export interface UseAssignedWorkshopsResult {
  readonly items: readonly AssignedWorkshopSummary[];
  readonly loading: boolean;
  readonly refreshing: boolean;
  readonly loadingMore: boolean;
  readonly isUsingCache: boolean;
  readonly lastSyncedAt: string | null;
  readonly hasMore: boolean;
  readonly error: unknown;
  refresh(): Promise<void>;
  loadMore(): Promise<void>;
}

function isCacheFallbackError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.isNetworkError || error.status === 0 || error.status >= 500)
  );
}

export function useAssignedWorkshops(
  ownerUserId: string | null,
  filters: WorkshopFilterState,
): UseAssignedWorkshopsResult {
  const { workshopsService, localStore } = useWorkshopsServices();
  const [items, setItems] = useState<readonly AssignedWorkshopSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [isUsingCache, setIsUsingCache] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const fetchFirstPage = useCallback(
    async (isRefresh: boolean) => {
      if (!ownerUserId) {
        setItems([]);
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const query = buildAssignedWorkshopsQuery(filters);
        const page = await workshopsService.listAssigned(query);
        const syncedAt = new Date().toISOString();

        if (isUnfilteredSnapshotQuery(filters) && !page.cursor.hasMore) {
          await localStore.replaceSnapshot(ownerUserId, page.items, syncedAt);
        } else if (page.items.length > 0) {
          await localStore.upsertWorkshops(ownerUserId, page.items, syncedAt);
        }

        setItems(page.items);
        setNextCursor(page.cursor.nextCursor ?? null);
        setHasMore(page.cursor.hasMore);
        setIsUsingCache(false);
        setLastSyncedAt(syncedAt);
      } catch (err) {
        if (isCacheFallbackError(err)) {
          const cached = await localStore.listCached(ownerUserId, filters);
          setItems(cached.items);
          setLastSyncedAt(cached.lastSyncedAt);
          setIsUsingCache(true);
          setNextCursor(null);
          setHasMore(false);
          setError(cached.items.length === 0 ? err : null);
        } else {
          setError(err);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filters, localStore, ownerUserId, workshopsService],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchFirstPage(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchFirstPage]);

  const loadMore = useCallback(async () => {
    if (!ownerUserId || !hasMore || !nextCursor || loadingMore) {
      return;
    }

    setLoadingMore(true);
    try {
      const query = buildAssignedWorkshopsQuery(
        filters,
        new Date(),
        nextCursor,
      );
      const page = await workshopsService.listAssigned(query);
      if (page.items.length > 0) {
        await localStore.upsertWorkshops(
          ownerUserId,
          page.items,
          new Date().toISOString(),
        );
      }
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...page.items.filter((item) => !seen.has(item.id))];
      });
      setNextCursor(page.cursor.nextCursor ?? null);
      setHasMore(page.cursor.hasMore);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setNextCursor(null);
        await fetchFirstPage(true);
      } else {
        setError(err);
      }
    } finally {
      setLoadingMore(false);
    }
  }, [
    fetchFirstPage,
    filters,
    hasMore,
    loadingMore,
    localStore,
    nextCursor,
    ownerUserId,
    workshopsService,
  ]);

  return {
    items,
    loading,
    refreshing,
    loadingMore,
    isUsingCache,
    lastSyncedAt,
    hasMore,
    error,
    refresh: () => fetchFirstPage(true),
    loadMore,
  };
}
