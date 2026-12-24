import { AlertTriangle, CheckCircle2, Users, UserCheck } from "lucide-react";
import { formatDateTime } from "@/shared/lib/format";
import { useLocale } from "@/shared/ui/useLocale";
import {
  isCheckInOverConfirmed,
  resolveDisplayedCheckedInCount,
  type AttendanceSummary,
  type LiveAttendanceState,
} from "../model/attendance";

export interface AttendanceSummaryCardsProps {
  summary: AttendanceSummary;
  liveState: LiveAttendanceState | null;
}

export function AttendanceSummaryCards({
  summary,
  liveState,
}: AttendanceSummaryCardsProps) {
  const { t, locale } = useLocale();
  const { count: displayedCheckedIn, isSyncing } =
    resolveDisplayedCheckedInCount(summary, liveState);
  const overConfirmed = isCheckInOverConfirmed(summary);
  const clampedPct = Math.max(0, Math.min(100, summary.checkInPercentage));
  const formattedPct = new Intl.NumberFormat(
    locale === "vi" ? "vi-VN" : "en-US",
    { maximumFractionDigits: 2 },
  ).format(summary.checkInPercentage);

  return (
    <section aria-label={t("attendancePageTitle")} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted">
            <UserCheck size={15} className="text-ok" aria-hidden="true" />
            <span>{t("attendanceSummaryCheckedIn")}</span>
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {displayedCheckedIn}
          </p>
          {isSyncing && (
            <p className="mt-0.5 text-xs text-muted">
              {t("attendanceSummarySyncingHint")}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted">
            <CheckCircle2 size={15} className="text-brand" aria-hidden="true" />
            <span>{t("attendanceSummaryConfirmed")}</span>
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {summary.confirmedCount}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted">
            <Users size={15} className="text-muted" aria-hidden="true" />
            <span>{t("attendanceSummaryCapacity")}</span>
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {summary.capacity > 0
              ? summary.capacity
              : t("attendanceSummaryCapacityNotSet")}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-muted">
            <span>{t("attendanceSummaryRate")}</span>
            <span className="tabular-nums text-ink">{formattedPct}%</span>
          </div>
          <div
            role="progressbar"
            aria-label={t("attendanceSummaryRate")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(clampedPct)}
            className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-canvas"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${overConfirmed ? "bg-warn" : "bg-brand"}`}
              style={{ width: `${clampedPct}%` }}
            />
          </div>
          {liveState?.lastSyncedAt && (
            <p className="mt-2 text-xs text-muted">
              {t("attendanceSummaryLastLiveSync")}:{" "}
              <span className="font-medium text-ink">
                {formatDateTime(liveState.lastSyncedAt, locale)}
              </span>
            </p>
          )}
        </div>
      </div>

      {overConfirmed && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-xs font-medium text-ink"
        >
          <AlertTriangle
            size={16}
            className="mt-0.5 shrink-0 text-warn"
            aria-hidden="true"
          />
          <span>{t("attendanceOverConfirmedWarning")}</span>
        </div>
      )}
    </section>
  );
}
