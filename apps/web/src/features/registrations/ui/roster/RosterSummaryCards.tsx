import { CheckCircle2, Clock, Users } from "lucide-react";
import { formatDateTime } from "@/shared/lib/format";
import { useLocale } from "@/shared/ui/useLocale";
import type { WorkshopRegistrationSummary } from "../../model/roster";

export interface RosterSummaryCardsProps {
  summary: WorkshopRegistrationSummary;
}

export function RosterSummaryCards({ summary }: RosterSummaryCardsProps) {
  const { t, locale } = useLocale();
  const clampedPct = Math.max(0, Math.min(100, summary.occupancyPercentage));
  const formattedPct = new Intl.NumberFormat(
    locale === "vi" ? "vi-VN" : "en-US",
    { maximumFractionDigits: 2 },
  ).format(summary.occupancyPercentage);

  return (
    <section
      aria-label={t("rosterPageTitle")}
      className="space-y-3"
    >
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted">
            <CheckCircle2 size={15} className="text-ok" aria-hidden="true" />
            <span>{t("rosterSummaryConfirmed")}</span>
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {summary.confirmedCount}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted">
            <Clock size={15} className="text-warn" aria-hidden="true" />
            <span>{t("rosterSummaryPending")}</span>
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {summary.pendingCount}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted">
            <Users size={15} className="text-brand" aria-hidden="true" />
            <span>{t("rosterSummaryAvailable")}</span>
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {summary.availableSeats}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {t("rosterSummaryCapacity").replace(
              "{count}",
              String(summary.capacity),
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-muted">
            <span>{t("rosterSummaryOccupancy")}</span>
            <span className="tabular-nums text-ink">{formattedPct}%</span>
          </div>
          <div
            role="progressbar"
            aria-label={t("rosterSummaryOccupancy")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(clampedPct)}
            className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-canvas"
          >
            <div
              className="h-full rounded-full bg-brand transition-all duration-300"
              style={{ width: `${clampedPct}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted">
            {t("rosterSummaryLastUpdated")}:{" "}
            <span className="font-medium text-ink">
              {formatDateTime(summary.lastUpdatedAt, locale)}
            </span>
          </p>
        </div>
      </div>

      {summary.confirmedCount === 0 && summary.pendingCount === 0 && (
        <p className="text-xs text-muted">{t("rosterSummaryEmptyHint")}</p>
      )}
    </section>
  );
}
