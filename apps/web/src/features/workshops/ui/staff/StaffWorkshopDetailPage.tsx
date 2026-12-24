import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  MapPin,
  Smartphone,
  Users,
} from "lucide-react";
import { formatDateRange, formatShortDate } from "@/shared/lib/format";
import { Avatar } from "@/shared/ui/Avatar";
import {
  backLink,
  btnSecondary,
  noticeErrorFlat,
  walletPage,
  walletStatePanel,
} from "@/shared/ui/styles";
import { BrochureSummaryEditor } from "../admin/BrochureSummaryEditor";
import { useLocale } from "@/shared/ui/useLocale";
import type {
  StaffAssignedWorkshopDetail,
  StaffAttendanceSnapshot,
} from "../../model/staff";
import type {
  StaffWorkshopErrorResult,
  StaffWorkshopService,
} from "../../services/staffContract";
import { WorkshopStatusBadge } from "../admin/WorkshopStatusBadge";

const DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh";

export interface StaffWorkshopDetailPageProps {
  service: StaffWorkshopService;
  workshopId: string;
  onSessionExpired: () => void;
}

export function StaffWorkshopDetailPage({
  service,
  workshopId,
  onSessionExpired,
}: StaffWorkshopDetailPageProps) {
  const { t, locale } = useLocale();
  const [workshop, setWorkshop] = useState<StaffAssignedWorkshopDetail | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<StaffWorkshopErrorResult | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [snapshot, setSnapshot] = useState<StaffAttendanceSnapshot | null>(
    null,
  );
  const [snapshotError, setSnapshotError] = useState(false);
  const [snapshotReloadKey, setSnapshotReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    void (async () => {
      const result = await service.getAssignedDetail(
        workshopId,
        controller.signal,
      );
      if (cancelled) return;
      if (result.kind === "error") {
        if (result.code === "unauthorized") {
          onSessionExpired();
          return;
        }
        setError(result);
        setLoading(false);
        return;
      }
      setError(null);
      setWorkshop(result.workshop);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [service, workshopId, reloadKey, onSessionExpired]);

  useEffect(() => {
    if (!workshop) return;
    const controller = new AbortController();
    let cancelled = false;

    void (async () => {
      const result = await service.getAttendanceSnapshot(
        workshopId,
        controller.signal,
      );
      if (cancelled) return;
      if (result.kind === "error") {
        if (result.code === "unauthorized") {
          onSessionExpired();
          return;
        }
        setSnapshotError(true);
        return;
      }
      setSnapshotError(false);
      setSnapshot(result.snapshot);
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [service, workshopId, workshop, snapshotReloadKey, onSessionExpired]);

  const backNav = (
    <Link to="/staff/workshops" className={`${backLink} mt-0 gap-1.5`}>
      <ArrowLeft size={16} aria-hidden="true" />
      {t("staffWorkshopBackToList")}
    </Link>
  );

  if (loading) {
    return (
      <section className={walletPage} aria-busy="true">
        {backNav}
        <div className="h-56 animate-pulse rounded-2xl border border-line bg-surface" />
      </section>
    );
  }

  if (error) {
    if (
      error.code === "invalid-id" ||
      error.code === "not-found" ||
      error.code === "forbidden"
    ) {
      return (
        <section className={walletPage}>
          {backNav}
          <div className={walletStatePanel}>
            <h1 id="page-title" tabIndex={-1} className="m-0 text-xl font-bold">
              {t("staffWorkshopDetailNotFoundTitle")}
            </h1>
            <p className="text-muted">{t("staffWorkshopDetailNotFoundText")}</p>
            <Link to="/staff/workshops" className={`${btnSecondary} mt-2`}>
              {t("staffWorkshopBackToList")}
            </Link>
          </div>
        </section>
      );
    }

    return (
      <section className={walletPage}>
        {backNav}
        <div className={noticeErrorFlat} role="alert">
          <p className="m-0">
            {error.code === "rate-limited"
              ? t("staffWorkshopsRateLimited")
              : error.code === "offline"
                ? t("staffWorkshopsOffline")
                : t("staffWorkshopDetailLoadError")}
          </p>
          {error.retryAfterSeconds ? (
            <p className="m-0 text-muted">
              {t("attendanceRetryAfterHint").replace(
                "{seconds}",
                String(error.retryAfterSeconds),
              )}
            </p>
          ) : null}
          <button
            type="button"
            className={`${btnSecondary} mt-3`}
            onClick={() => setReloadKey((k) => k + 1)}
          >
            {t("retry")}
          </button>
        </div>
      </section>
    );
  }

  if (!workshop) return null;

  const progressWidth = snapshot
    ? Math.max(0, Math.min(100, snapshot.checkInPercentage))
    : 0;

  return (
    <section className={walletPage} aria-labelledby="page-title">
      {backNav}

      <article className="overflow-hidden rounded-2xl border border-line bg-surface">
        {workshop.coverImageUrl && (
          <img
            src={workshop.coverImageUrl}
            alt=""
            className="h-48 w-full object-cover md:h-60"
          />
        )}
        <div className="flex flex-col gap-4 p-5 md:p-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <WorkshopStatusBadge status={workshop.status} />
            <span className="text-xs text-muted">
              {t("staffWorkshopDetailAssignedAt")}:{" "}
              {formatShortDate(workshop.assignedAt, locale)}
            </span>
          </div>

          <h1
            id="page-title"
            tabIndex={-1}
            className="m-0 text-[clamp(1.45rem,2.6vw,2rem)] font-bold tracking-tight"
          >
            {workshop.title}
          </h1>

          <dl className="m-0 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <CalendarDays
                size={18}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-brand"
              />
              <div>
                <dt className="font-semibold text-ink">
                  {t("staffWorkshopDetailSchedule")}
                </dt>
                <dd className="m-0 text-muted">
                  {formatDateRange(
                    workshop.startsAt,
                    workshop.endsAt,
                    workshop.timezone ?? DEFAULT_TIMEZONE,
                    locale,
                  )}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin
                size={18}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-brand"
              />
              <div>
                <dt className="font-semibold text-ink">
                  {t("staffWorkshopDetailLocation")}
                </dt>
                <dd className="m-0 text-muted">{workshop.location}</dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Building2
                size={18}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-brand"
              />
              <div>
                <dt className="font-semibold text-ink">
                  {t("staffWorkshopDetailOrganization")}
                </dt>
                <dd className="m-0 text-muted">{workshop.organizationName}</dd>
              </div>
            </div>

            {workshop.capacity !== null && (
              <div className="flex items-start gap-2.5">
                <Users
                  size={18}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-brand"
                />
                <div>
                  <dt className="font-semibold text-ink">
                    {t("staffWorkshopDetailCapacity")}
                  </dt>
                  <dd className="m-0 text-muted">{workshop.capacity}</dd>
                </div>
              </div>
            )}
          </dl>
        </div>
      </article>

      <div className="rounded-2xl border border-line bg-tint/40 p-5">
        <div className="flex items-start gap-3">
          <Smartphone
            size={22}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-brand"
          />
          <div className="min-w-0 flex-1">
            <h2 className="m-0 text-base font-bold text-ink">
              {t("staffWorkshopMobileTitle")}
            </h2>
            <p className="mt-1 mb-3 text-sm text-muted">
              {t("staffWorkshopMobileBody")}
            </p>
            <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm text-ink">
              {[
                "staffWorkshopMobileStep1",
                "staffWorkshopMobileStep2",
                "staffWorkshopMobileStep3",
              ].map((key) => (
                <li key={key} className="flex items-start gap-2">
                  <CheckCircle2
                    size={16}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-success"
                  />
                  <span>{t(key)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <section
        aria-labelledby="checkin-status-heading"
        className="rounded-2xl border border-line bg-surface p-5"
      >
        <h2
          id="checkin-status-heading"
          className="m-0 mb-3 text-base font-bold text-ink"
        >
          {t("staffWorkshopCheckinStatusTitle")}
        </h2>
        {snapshotError ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
            <span>{t("staffWorkshopCheckinLoadError")}</span>
            <button
              type="button"
              className="font-semibold text-brand hover:underline"
              onClick={() => setSnapshotReloadKey((k) => k + 1)}
            >
              {t("staffWorkshopCheckinRetry")}
            </button>
          </div>
        ) : snapshot ? (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-line p-3">
                <span className="block text-xs text-muted">
                  {t("staffWorkshopCheckinCheckedIn")}
                </span>
                <strong className="mt-0.5 block text-xl font-bold text-ink">
                  {snapshot.checkedInCount}
                </strong>
              </div>
              <div className="rounded-xl border border-line p-3">
                <span className="block text-xs text-muted">
                  {t("staffWorkshopCheckinConfirmed")}
                </span>
                <strong className="mt-0.5 block text-xl font-bold text-ink">
                  {snapshot.confirmedCount}
                </strong>
              </div>
              <div className="rounded-xl border border-line p-3">
                <span className="block text-xs text-muted">
                  {t("staffWorkshopCheckinCapacity")}
                </span>
                <strong className="mt-0.5 block text-xl font-bold text-ink">
                  {snapshot.capacity}
                </strong>
              </div>
              <div className="rounded-xl border border-line p-3">
                <span className="block text-xs text-muted">
                  {t("staffWorkshopCheckinRate")}
                </span>
                <strong className="mt-0.5 block text-xl font-bold text-ink">
                  {snapshot.checkInPercentage.toFixed(1)}%
                </strong>
              </div>
            </div>
            <div
              role="progressbar"
              aria-label={t("staffWorkshopCheckinRate")}
              aria-valuenow={progressWidth}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2.5 w-full overflow-hidden rounded-full bg-tint"
            >
              <div
                className="h-full rounded-full bg-brand transition-[width] duration-300"
                style={{ width: `${progressWidth}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="h-16 animate-pulse rounded-xl bg-tint/40" />
        )}
      </section>

      {workshop.description && (
        <section
          aria-labelledby="about-heading"
          className="rounded-2xl border border-line bg-surface p-5"
        >
          <h2
            id="about-heading"
            className="m-0 mb-2 text-base font-bold text-ink"
          >
            {t("staffWorkshopDetailDescription")}
          </h2>
          <div className="mt-2 text-muted">
            <BrochureSummaryEditor
              markdown={workshop.description}
              readOnly
              borderless
            />
          </div>
        </section>
      )}

      {workshop.speakers.length > 0 && (
        <section
          aria-labelledby="speakers-heading"
          className="rounded-2xl border border-line bg-surface p-5"
        >
          <h2
            id="speakers-heading"
            className="m-0 mb-3 text-base font-bold text-ink"
          >
            {t("staffWorkshopDetailSpeakers")}
          </h2>
          <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2">
            {workshop.speakers.map((speaker) => (
              <li
                key={speaker.id}
                className="flex items-start gap-3 rounded-xl border border-line p-3"
              >
                <Avatar
                  name={speaker.name}
                  avatarUrl={speaker.avatarUrl}
                  className="size-11 shrink-0 rounded-full border border-line"
                />
                <div className="min-w-0">
                  <strong className="block text-sm font-semibold text-ink">
                    {speaker.name}
                  </strong>
                  {speaker.bio && (
                    <p className="mt-1 mb-0 text-xs text-muted line-clamp-3">
                      {speaker.bio}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
