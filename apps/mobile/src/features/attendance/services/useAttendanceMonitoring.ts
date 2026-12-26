import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { resolveAttendanceDisplayMetrics } from "../model/attendanceDisplayState";
import {
  mapAttendanceMonitoringError,
  type MappedAttendanceMonitoringError,
} from "../model/attendanceMonitoringErrorMapper";
import type {
  AttendanceDisplayMetrics,
  AttendanceSummary,
  AttendanceUpdatedEvent,
  MonitoringConnectionState,
} from "../model/attendanceMonitoringTypes";
import { useAttendanceServices } from "./AttendanceProvider";

const FALLBACK_POLLING_INTERVAL_MS = 30_000;

export interface UseAttendanceMonitoringOptions {
  readonly ownerUserId: string | null;
  readonly workshopId: string | undefined;
  readonly isOnline: boolean;
  readonly active: boolean;
  readonly pollingIntervalMs?: number;
}

export interface UseAttendanceMonitoringResult {
  readonly metrics: AttendanceDisplayMetrics | null;
  readonly summary: AttendanceSummary | null;
  readonly fetchedAt: string | null;
  readonly connectionState: MonitoringConnectionState;
  readonly loading: boolean;
  readonly refreshing: boolean;
  readonly error: MappedAttendanceMonitoringError | null;
  readonly refresh: () => Promise<void>;
}

interface ScopedMonitoringState {
  readonly scopeKey: string;
  readonly summary: AttendanceSummary | null;
  readonly fetchedAt: string | null;
  readonly liveEvent: AttendanceUpdatedEvent | null;
  readonly streamState: MonitoringConnectionState;
  readonly hydrated: boolean;
  readonly refreshing: boolean;
  readonly error: MappedAttendanceMonitoringError | null;
  readonly cooldownUntilMs: number;
}

function createInitialState(scopeKey: string): ScopedMonitoringState {
  return {
    scopeKey,
    summary: null,
    fetchedAt: null,
    liveEvent: null,
    streamState: "idle",
    hydrated: false,
    refreshing: false,
    error: null,
    cooldownUntilMs: 0,
  };
}

export function useAttendanceMonitoring({
  ownerUserId,
  workshopId,
  isOnline,
  active,
  pollingIntervalMs = FALLBACK_POLLING_INTERVAL_MS,
}: UseAttendanceMonitoringOptions): UseAttendanceMonitoringResult {
  const {
    attendanceSummaryService,
    attendanceSummaryLocalStore,
    attendanceStreamService,
  } = useAttendanceServices();

  const scopeKey =
    ownerUserId && workshopId ? `${ownerUserId}:${workshopId}` : "";

  const [rawState, setRawState] = useState<ScopedMonitoringState>(() =>
    createInitialState(scopeKey),
  );

  const state =
    rawState.scopeKey === scopeKey ? rawState : createInitialState(scopeKey);

  const inFlightRef = useRef(false);
  const queuedRefreshRef = useRef(false);
  const mountedRef = useRef(true);
  const streamClosedByErrorRef = useRef(false);
  const scopeKeyRef = useRef(scopeKey);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    scopeKeyRef.current = scopeKey;
    streamClosedByErrorRef.current = false;
  }, [scopeKey]);

  const updateScopedState = useCallback(
    (
      targetScope: string,
      updater: (prev: ScopedMonitoringState) => ScopedMonitoringState,
    ) => {
      setRawState((current) => {
        if (scopeKeyRef.current !== targetScope) {
          return current;
        }
        const base =
          current.scopeKey === targetScope
            ? current
            : createInitialState(targetScope);
        return updater(base);
      });
    },
    [],
  );

  // Hydrate cached summary from SQLite immediately (OQ-02).
  useEffect(() => {
    if (!ownerUserId || !workshopId || !scopeKey) {
      return;
    }
    const targetScope = scopeKey;
    let cancelled = false;
    void attendanceSummaryLocalStore
      .getSummary(ownerUserId, workshopId)
      .then((cached) => {
        if (cancelled || !mountedRef.current) {
          return;
        }
        updateScopedState(targetScope, (prev) => ({
          ...prev,
          summary: prev.summary ?? cached?.summary ?? null,
          fetchedAt: prev.fetchedAt ?? cached?.fetchedAt ?? null,
          hydrated: true,
        }));
      })
      .catch(() => {
        if (!cancelled && mountedRef.current) {
          updateScopedState(targetScope, (prev) => ({
            ...prev,
            hydrated: true,
          }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    attendanceSummaryLocalStore,
    ownerUserId,
    scopeKey,
    updateScopedState,
    workshopId,
  ]);

  const executeFetch = useCallback(async (): Promise<void> => {
    if (!ownerUserId || !workshopId || !isOnline || !scopeKey) {
      return;
    }
    if (inFlightRef.current) {
      queuedRefreshRef.current = true;
      return;
    }

    const targetScope = scopeKey;
    inFlightRef.current = true;
    if (mountedRef.current) {
      updateScopedState(targetScope, (prev) => ({ ...prev, refreshing: true }));
    }

    try {
      let shouldContinue = true;
      while (shouldContinue) {
        shouldContinue = false;
        try {
          const fresh = await attendanceSummaryService.getSummary(workshopId);
          const nowIso = new Date().toISOString();
          if (mountedRef.current) {
            streamClosedByErrorRef.current = false;
            updateScopedState(targetScope, (prev) => ({
              ...prev,
              summary: fresh,
              fetchedAt: nowIso,
              error: null,
              cooldownUntilMs: 0,
              hydrated: true,
            }));
          }
          await attendanceSummaryLocalStore
            .saveSummary(ownerUserId, fresh, nowIso)
            .catch(() => {
              // Cache write error must not mask successful server response.
            });
        } catch (rawError) {
          const mapped = mapAttendanceMonitoringError(rawError);
          if (mountedRef.current) {
            if (mapped.closeStream) {
              streamClosedByErrorRef.current = true;
            }
            updateScopedState(targetScope, (prev) => ({
              ...prev,
              error: mapped,
              hydrated: true,
              streamState: mapped.closeStream ? "error" : prev.streamState,
              cooldownUntilMs:
                mapped.retryAfterSeconds !== undefined
                  ? Date.now() + mapped.retryAfterSeconds * 1000
                  : prev.cooldownUntilMs,
            }));
          }
        }

        if (
          queuedRefreshRef.current &&
          mountedRef.current &&
          isOnline &&
          scopeKeyRef.current === targetScope &&
          !streamClosedByErrorRef.current
        ) {
          queuedRefreshRef.current = false;
          shouldContinue = true;
        } else {
          queuedRefreshRef.current = false;
        }
      }
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) {
        updateScopedState(targetScope, (prev) => ({
          ...prev,
          refreshing: false,
        }));
      }
    }
  }, [
    attendanceSummaryLocalStore,
    attendanceSummaryService,
    isOnline,
    ownerUserId,
    scopeKey,
    updateScopedState,
    workshopId,
  ]);

  const refresh = useCallback(async () => {
    streamClosedByErrorRef.current = false;
    await executeFetch();
  }, [executeFetch]);

  // Initial fetch when active & online.
  useEffect(() => {
    if (!active || !isOnline || !ownerUserId || !workshopId) {
      return;
    }
    void executeFetch();
  }, [active, executeFetch, isOnline, ownerUserId, workshopId]);

  // SSE subscription while active & online & not blocked by 401/403/404.
  useEffect(() => {
    if (
      !active ||
      !isOnline ||
      !ownerUserId ||
      !workshopId ||
      !scopeKey ||
      state.error?.closeStream
    ) {
      return;
    }

    const targetScope = scopeKey;
    let prevState: MonitoringConnectionState = "idle";
    const unsubscribe = attendanceStreamService.subscribe({
      onConnectionStateChange: (nextState) => {
        if (!mountedRef.current) {
          return;
        }
        const wasDisconnected =
          prevState === "reconnecting" || prevState === "error";
        prevState = nextState;
        updateScopedState(targetScope, (prev) => ({
          ...prev,
          streamState: nextState,
        }));
        if (nextState === "connected" && wasDisconnected) {
          void executeFetch();
        }
      },
      onAttendanceUpdated: (event) => {
        if (!mountedRef.current || event.workshopId !== workshopId) {
          return;
        }
        updateScopedState(targetScope, (prev) => ({
          ...prev,
          liveEvent:
            !prev.liveEvent ||
            event.checkedInCount >= prev.liveEvent.checkedInCount
              ? event
              : prev.liveEvent,
        }));
        void executeFetch();
      },
      onUnauthorized: () => {
        if (!mountedRef.current) {
          return;
        }
        streamClosedByErrorRef.current = true;
        updateScopedState(targetScope, (prev) => ({
          ...prev,
          streamState: "error",
          error: {
            kind: "session-expired",
            messageKey: "auth.notice.sessionExpired",
            canRetry: false,
            closeStream: true,
          },
        }));
      },
    });

    return () => {
      unsubscribe();
    };
  }, [
    active,
    attendanceStreamService,
    executeFetch,
    isOnline,
    ownerUserId,
    scopeKey,
    state.error?.closeStream,
    updateScopedState,
    workshopId,
  ]);

  // 30s fallback polling when online, active, and SSE is not connected (OQ-05).
  useEffect(() => {
    if (
      !active ||
      !isOnline ||
      !ownerUserId ||
      !workshopId ||
      state.streamState === "connected" ||
      state.error?.closeStream
    ) {
      return;
    }

    const timer = setInterval(() => {
      if (Date.now() < state.cooldownUntilMs) {
        return;
      }
      void executeFetch();
    }, pollingIntervalMs);

    return () => {
      clearInterval(timer);
    };
  }, [
    active,
    executeFetch,
    isOnline,
    ownerUserId,
    pollingIntervalMs,
    state.cooldownUntilMs,
    state.error?.closeStream,
    state.streamState,
    workshopId,
  ]);

  const connectionState: MonitoringConnectionState = !isOnline
    ? "offline"
    : state.streamState;

  const loading = Boolean(scopeKey) && !state.hydrated && !state.summary;

  const metrics = useMemo(
    () =>
      resolveAttendanceDisplayMetrics(
        state.summary,
        state.fetchedAt,
        state.liveEvent,
      ),
    [state.fetchedAt, state.liveEvent, state.summary],
  );

  return {
    metrics,
    summary: state.summary,
    fetchedAt: state.fetchedAt,
    connectionState,
    loading,
    refreshing: state.refreshing,
    error: state.error,
    refresh,
  };
}
