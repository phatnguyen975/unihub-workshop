import { useCallback, useEffect, useState } from "react";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { ApiError } from "@/shared/transport";
import { useNetworkStatus } from "@/shared/platform";
import {
  AttendanceQueuePanel,
  AttendanceStatusPanel,
  OfflineSyncBanner,
  ReadinessHeroCard,
  useAttendanceMonitoring,
  useAttendanceSync,
  useOfflinePreparation,
  useWorkshopQueueCounts,
} from "@/features/attendance";
import { useAuth } from "@/features/auth";
import {
  WorkshopWorkspaceScreen,
  useWorkshopsServices,
  type WorkshopStatus,
} from "@/features/workshops";

export default function WorkshopWorkspaceRoute() {
  const router = useRouter();
  const { id, tab } = useLocalSearchParams<{ id?: string; tab?: string }>();
  const { state } = useAuth();
  const { isOnline } = useNetworkStatus();
  const { workshopsService, localStore } = useWorkshopsServices();
  const ownerUserId = state.status === "authenticated" ? state.user.id : null;
  const [selectedTab, setSelectedTab] = useState<
    "overview" | "queue" | "status" | null
  >(null);
  const activeTab: "overview" | "queue" | "status" =
    selectedTab ??
    (tab === "queue" || tab === "status" || tab === "overview"
      ? tab
      : "overview");
  const setActiveTab = setSelectedTab;

  const [workshopStatus, setWorkshopStatus] =
    useState<WorkshopStatus>("PUBLISHED");
  const [workshopLastSyncedAt, setWorkshopLastSyncedAt] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (!ownerUserId || !id) {
      return;
    }
    let active = true;
    void localStore
      .listCached(ownerUserId, { preset: "all", search: "" })
      .then((result) => {
        if (!active) {
          return;
        }
        const matched = result.items.find((item) => item.id === id);
        if (matched) {
          setWorkshopStatus(matched.status);
          setWorkshopLastSyncedAt(result.lastSyncedAt);
        }
      });
    return () => {
      active = false;
    };
  }, [id, localStore, ownerUserId]);

  const refreshWorkshopDetail = useCallback(async () => {
    if (!ownerUserId || !id) {
      return { ok: false as const };
    }
    try {
      const fresh = await workshopsService.getAssignedDetail(id);
      const syncedAt = new Date().toISOString();
      await localStore.upsertWorkshops(ownerUserId, [fresh], syncedAt);
      setWorkshopStatus(fresh.status);
      setWorkshopLastSyncedAt(syncedAt);
      return { ok: true as const };
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        await localStore.removeWorkshop(ownerUserId, id);
        setWorkshopLastSyncedAt(null);
        return { ok: false as const, error, notFound: true };
      }
      return { ok: false as const, error };
    }
  }, [id, localStore, ownerUserId, workshopsService]);

  const { readiness, preparing, prepare } = useOfflinePreparation({
    workshopStatus,
    workshopLastSyncedAt,
    refreshWorkshopDetail,
  });

  const { counts, refresh: refreshCounts } = useWorkshopQueueCounts(
    ownerUserId,
    id,
  );
  const monitoring = useAttendanceMonitoring({
    ownerUserId,
    workshopId: id,
    isOnline,
    active: Boolean(ownerUserId && id),
  });
  const attendanceSync = useAttendanceSync({
    ownerUserId,
    workshopId: id,
    onCountsChanged: () => {
      void refreshCounts();
      if (isOnline) {
        void monitoring.refresh();
      }
    },
  });

  const { refresh: refreshAttendanceSync } = attendanceSync;

  useEffect(() => {
    if (tab === "queue") {
      void refreshAttendanceSync();
    }
  }, [refreshAttendanceSync, tab]);

  const handleStartScan = useCallback(() => {
    if (!id) {
      return;
    }
    const staleParam = readiness.status === "stale" ? "1" : "0";
    router.push(
      `/workshops/${encodeURIComponent(id)}/scan?stale=${staleParam}` as Href,
    );
  }, [id, readiness.status, router]);

  return (
    <WorkshopWorkspaceScreen
      ownerUserId={ownerUserId}
      workshopId={id}
      onBack={() => router.back()}
      activeTab={activeTab}
      onTabChange={(next) => {
        setActiveTab(next);
        if (next === "queue") {
          void attendanceSync.refresh();
        }
      }}
      statusBannerSlot={
        <OfflineSyncBanner
          isOnline={isOnline}
          pendingSyncCount={counts.pendingSync}
          onPress={() => {
            setActiveTab("queue");
            void attendanceSync.refresh();
          }}
        />
      }
      readinessSlot={
        <ReadinessHeroCard
          readiness={readiness}
          isOnline={isOnline}
          preparing={preparing}
          onPrepare={() => void prepare()}
          onStartScan={handleStartScan}
        />
      }
      queueSlot={
        <AttendanceQueuePanel
          entries={attendanceSync.entries}
          counts={attendanceSync.counts}
          isOnline={isOnline}
          loading={attendanceSync.loading}
          syncing={attendanceSync.syncing}
          progress={attendanceSync.progress}
          lastResult={attendanceSync.lastResult}
          syncError={attendanceSync.syncError}
          onSyncNow={() => void attendanceSync.syncNow()}
          onBackToWorkshops={() => router.back()}
        />
      }
      statusSlot={
        <AttendanceStatusPanel
          metrics={monitoring.metrics}
          recentScans={monitoring.summary?.recentScans ?? []}
          pendingSyncCount={counts.pendingSync}
          isOnline={isOnline}
          connectionState={monitoring.connectionState}
          loading={monitoring.loading}
          refreshing={monitoring.refreshing}
          error={monitoring.error}
          onRefresh={() => void monitoring.refresh()}
          onOpenQueue={() => {
            setActiveTab("queue");
            void attendanceSync.refresh();
          }}
          onBackToWorkshops={() => router.back()}
        />
      }
    />
  );
}
