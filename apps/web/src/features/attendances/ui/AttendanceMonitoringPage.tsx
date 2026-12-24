import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  ArrowLeft,
  ClipboardList,
  Radio,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";
import { backLink, btnSecondary, noticeErrorFlat } from "@/shared/ui/styles";
import type {
  AttendanceStreamState,
  AttendanceSummary,
  LiveAttendanceState,
} from "../model/attendance";
import type {
  AttendanceMonitoringErrorCode,
  AttendanceMonitoringService,
} from "../services/attendanceContract";
import { AttendanceRecentScans } from "./AttendanceRecentScans";
import { AttendanceSummaryCards } from "./AttendanceSummaryCards";

export interface AttendanceWorkshopContext {
  title: string;
  status: string;
  startsAt?: string | null;
}

export interface AttendanceMonitoringPageProps {
  service: AttendanceMonitoringService;
  workshopId: string;
  workshop?: AttendanceWorkshopContext | null;
  onSessionExpired: () => void;
}

const STREAM_LABEL_KEYS: Record<AttendanceStreamState, string> = {
  live: "attendanceStreamLive",
  connecting: "attendanceStreamConnecting",
  reconnecting: "attendanceStreamConnecting",
  manual: "attendanceStreamManual",
};

export function AttendanceMonitoringPage({
  service,
  workshopId,
  workshop,
  onSessionExpired,
}: AttendanceMonitoringPageProps) {
  const { t } = useLocale();
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [liveState, setLiveState] = useState<LiveAttendanceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorCode, setErrorCode] =
    useState<AttendanceMonitoringErrorCode | null>(null);
  const [retryAfterSeconds, setRetryAfterSeconds] = useState<
    number | undefined
  >(undefined);
  const [streamState, setStreamState] =
    useState<AttendanceStreamState>("manual");

  const mountedRef = useRef(true);
  const inFlightRef = useRef(false);
  const pendingRefreshRef = useRef(false);
  const requestAbortRef = useRef<AbortController | null>(null);
  const fetchSummaryRef = useRef<
    ((mode: "initial" | "refresh" | "coalesced") => Promise<void>) | null
  >(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestAbortRef.current?.abort();
    };
  }, []);

  const fetchSummary = useCallback(
    async (mode: "initial" | "refresh" | "coalesced") => {
      if (mode === "coalesced" && inFlightRef.current) {
        pendingRefreshRef.current = true;
        return;
      }

      if (mode === "refresh") {
        requestAbortRef.current?.abort();
      }
      const controller = new AbortController();
      requestAbortRef.current = controller;
      inFlightRef.current = true;
      try {
        let currentMode: "initial" | "refresh" | "coalesced" = mode;
        while (mountedRef.current) {
          if (currentMode === "initial") {
            setLoading(true);
          } else if (currentMode === "refresh") {
            setRefreshing(true);
          }
          if (currentMode !== "coalesced") {
            setErrorCode(null);
            setRetryAfterSeconds(undefined);
          }

          const result = await service.getSummary(
            workshopId,
            controller.signal,
          );
          if (controller.signal.aborted || !mountedRef.current) return;

          setLoading(false);
          setRefreshing(false);

          if (!result.ok) {
            if (result.code === "unauthorized") {
              onSessionExpired();
              return;
            }
            setErrorCode(result.code);
            setRetryAfterSeconds(result.retryAfterSeconds);
          } else {
            setErrorCode(null);
            setRetryAfterSeconds(undefined);
            setSummary(result.summary);
          }

          if (!pendingRefreshRef.current) break;
          pendingRefreshRef.current = false;
          currentMode = "coalesced";
        }
      } finally {
        inFlightRef.current = false;
      }
    },
    [service, workshopId, onSessionExpired],
  );

  useEffect(() => {
    fetchSummaryRef.current = fetchSummary;
  }, [fetchSummary]);

  useEffect(() => {
    void fetchSummary("initial");
  }, [fetchSummary]);

  useEffect(() => {
    const controller = new AbortController();
    service.subscribeUpdates(
      workshopId,
      {
        onEvent: (event) => {
          setLiveState({
            checkedInCount: event.checkedInCount,
            capacity: event.capacity,
            lastSyncedAt: event.lastSyncedAt,
          });
          void fetchSummaryRef.current?.("coalesced");
        },
        onStateChange: (nextState) => {
          setStreamState(nextState);
        },
      },
      controller.signal,
    );
    return () => controller.abort();
  }, [service, workshopId]);

  useEffect(() => {
    document.title = workshop?.title
      ? `${t("attendancePageTitle")} · ${workshop.title} · UniHub`
      : `${t("attendancePageTitle")} · UniHub`;
  }, [t, workshop?.title]);

  const errorMessage = (() => {
    if (!errorCode) return null;
    const base =
      errorCode === "rate-limited"
        ? t("attendanceRateLimited")
        : errorCode === "offline"
          ? t("attendanceOffline")
          : t("attendanceLoadError");
    if (retryAfterSeconds !== undefined) {
      return `${base} ${t("attendanceRetryAfterHint").replace("{seconds}", String(retryAfterSeconds))}`;
    }
    return base;
  })();

  if (
    !loading &&
    (errorCode === "invalid-id" ||
      errorCode === "not-found" ||
      errorCode === "forbidden")
  ) {
    return (
      <section className="rounded-2xl border border-line bg-surface p-10 text-center">
        <h1 id="page-title" tabIndex={-1} className="text-xl font-bold">
          {t("attendanceNotFoundTitle")}
        </h1>
        <p className="mt-2 text-sm text-muted">{t("attendanceNotFoundText")}</p>
        <Link className={backLink} to="/organizer/workshops">
          <ArrowLeft size={16} className="mr-1.5" aria-hidden="true" />
          {t("adminWorkshopsBackToList")}
        </Link>
      </section>
    );
  }

  const streamBadgeClass =
    streamState === "live"
      ? "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
      : streamState === "connecting" || streamState === "reconnecting"
        ? "border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300"
        : "border border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300";

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          className={`${backLink} mt-0`}
          to={`/organizer/workshops/${workshopId}`}
        >
          <ArrowLeft size={16} className="mr-1.5" aria-hidden="true" />
          {t("attendanceBackToWorkshop")}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${streamBadgeClass}`}
            role="status"
            aria-live="polite"
          >
            {streamState === "live" ? (
              <span className="relative flex size-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
              </span>
            ) : streamState === "manual" ? (
              <WifiOff size={12} aria-hidden="true" />
            ) : (
              <Radio size={12} aria-hidden="true" />
            )}
            {t(STREAM_LABEL_KEYS[streamState])}
          </span>

          <Link
            to={`/organizer/workshops/${workshopId}/registrations`}
            className={`${btnSecondary} gap-1.5`}
          >
            <ClipboardList size={14} aria-hidden="true" />
            {t("attendanceViewRoster")}
          </Link>

          <button
            type="button"
            className={`${btnSecondary} gap-1.5`}
            disabled={refreshing || loading}
            onClick={() => void fetchSummary("refresh")}
          >
            <RefreshCw
              size={14}
              className={refreshing ? "animate-spin" : ""}
              aria-hidden="true"
            />
            {refreshing ? t("attendanceRefreshing") : t("attendanceRefresh")}
          </button>
        </div>
      </div>

      <header className="space-y-1">
        <h1 id="page-title" tabIndex={-1} className="text-[1.75rem] font-bold">
          {t("attendancePageTitle")}
        </h1>
        <p className="text-sm text-muted">
          {workshop?.title ?? t("attendancePageSubtitle")}
        </p>
      </header>

      {workshop?.status === "DRAFT" && (
        <div
          role="status"
          className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted"
        >
          {t("attendanceDraftNotice")}
        </div>
      )}

      {errorMessage && (
        <div className={noticeErrorFlat} role="alert">
          <p>{errorMessage}</p>
          <button
            type="button"
            className={btnSecondary}
            onClick={() => void fetchSummary("refresh")}
          >
            {t("retry")}
          </button>
        </div>
      )}

      {loading && !summary ? (
        <div
          className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted"
          role="status"
          aria-live="polite"
        >
          {t("adminWorkshopsLoadingMore")}
        </div>
      ) : (
        summary && (
          <div className="space-y-6">
            <AttendanceSummaryCards summary={summary} liveState={liveState} />
            <AttendanceRecentScans
              workshopId={workshopId}
              recentScans={summary.recentScans}
              checkedInCount={
                liveState && liveState.checkedInCount > summary.checkedInCount
                  ? liveState.checkedInCount
                  : summary.checkedInCount
              }
            />
          </div>
        )
      )}
    </section>
  );
}
