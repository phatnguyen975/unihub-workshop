import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  ArrowLeft,
  Radio,
  RefreshCw,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import { formatDateTime } from "@/shared/lib/format";
import { useLocale } from "@/shared/ui/useLocale";
import {
  backLink,
  btn,
  btnSecondary,
  noticeErrorFlat,
} from "@/shared/ui/styles";
import {
  DEFAULT_ROSTER_PAGE_SIZE,
  ROSTER_STATUS_FILTERS,
  applyRegistrationUpdatedEvent,
  mergeRosterItems,
  type AttendeeRosterItem,
  type RosterStatusFilter,
  type RosterStreamState,
  type WorkshopRegistrationSummary,
} from "../../model/roster";
import type {
  RegistrationRosterErrorCode,
  RegistrationRosterService,
} from "../../services/rosterContract";
import { RosterStatusBadge } from "./RosterStatusBadge";
import { RosterSummaryCards } from "./RosterSummaryCards";

export interface RosterWorkshopContext {
  title: string;
  status: string;
  startsAt?: string | null;
}

export interface RegistrationRosterPageProps {
  service: RegistrationRosterService;
  workshopId: string;
  workshop?: RosterWorkshopContext | null;
  onSessionExpired: () => void;
}

const FILTER_LABEL_KEYS: Record<RosterStatusFilter, string> = {
  ALL: "rosterFilterAll",
  CONFIRMED: "rosterFilterConfirmed",
  PENDING: "rosterFilterPending",
  CANCELED: "rosterFilterCanceled",
  FAILED: "rosterFilterFailed",
};

const STREAM_LABEL_KEYS: Record<RosterStreamState, string> = {
  live: "rosterStreamLive",
  connecting: "rosterStreamConnecting",
  reconnecting: "rosterStreamReconnecting",
  manual: "rosterStreamManual",
};

function formatAmount(
  price: number,
  currency: string,
  locale: "en" | "vi",
  freeLabel: string,
): string {
  if (price <= 0) return freeLabel;
  try {
    return new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: currency === "VND" ? 0 : 2,
    }).format(price);
  } catch {
    return `${price} ${currency}`;
  }
}

export function RegistrationRosterPage({
  service,
  workshopId,
  workshop,
  onSessionExpired,
}: RegistrationRosterPageProps) {
  const { t, locale } = useLocale();
  const [summary, setSummary] = useState<WorkshopRegistrationSummary | null>(
    null,
  );
  const [items, setItems] = useState<AttendeeRosterItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [statusFilter, setStatusFilter] = useState<RosterStatusFilter>("ALL");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorCode, setErrorCode] =
    useState<RegistrationRosterErrorCode | null>(null);
  const [loadMoreError, setLoadMoreError] =
    useState<RegistrationRosterErrorCode | null>(null);
  const [streamState, setStreamState] = useState<RosterStreamState>("manual");
  const [hasNewUpdates, setHasNewUpdates] = useState(false);

  const rosterAbortRef = useRef<AbortController | null>(null);
  const loadMoreAbortRef = useRef<AbortController | null>(null);

  const loadRosterPage = useCallback(
    async (filter: RosterStatusFilter, signal: AbortSignal) => {
      const result = await service.getRoster(
        workshopId,
        {
          size: DEFAULT_ROSTER_PAGE_SIZE,
          status: filter === "ALL" ? undefined : filter,
        },
        signal,
      );
      if (signal.aborted) return;
      if (!result.ok) {
        if (result.code === "unauthorized") {
          onSessionExpired();
          return;
        }
        setErrorCode(result.code);
        return;
      }
      setErrorCode(null);
      setItems(result.items);
      setNextCursor(result.nextCursor);
      setHasMore(result.hasMore);
      setLoadMoreError(null);
    },
    [service, workshopId, onSessionExpired],
  );

  const loadInitial = useCallback(
    async (filter: RosterStatusFilter, isRefresh = false) => {
      rosterAbortRef.current?.abort();
      loadMoreAbortRef.current?.abort();
      const controller = new AbortController();
      rosterAbortRef.current = controller;

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorCode(null);
      setLoadMoreError(null);

      const [summaryRes, rosterRes] = await Promise.all([
        service.getSummary(workshopId, controller.signal),
        service.getRoster(
          workshopId,
          {
            size: DEFAULT_ROSTER_PAGE_SIZE,
            status: filter === "ALL" ? undefined : filter,
          },
          controller.signal,
        ),
      ]);

      if (controller.signal.aborted) return;
      setLoading(false);
      setRefreshing(false);

      if (!summaryRes.ok) {
        if (summaryRes.code === "unauthorized") {
          onSessionExpired();
          return;
        }
        setErrorCode(summaryRes.code);
        return;
      }
      if (!rosterRes.ok) {
        if (rosterRes.code === "unauthorized") {
          onSessionExpired();
          return;
        }
        setErrorCode(rosterRes.code);
        return;
      }

      setSummary(summaryRes.summary);
      setItems(rosterRes.items);
      setNextCursor(rosterRes.nextCursor);
      setHasMore(rosterRes.hasMore);
      if (isRefresh) {
        setHasNewUpdates(false);
      }
    },
    [service, workshopId, onSessionExpired],
  );

  useEffect(() => {
    const controller = new AbortController();
    rosterAbortRef.current = controller;
    void Promise.all([
      service.getSummary(workshopId, controller.signal),
      service.getRoster(
        workshopId,
        { size: DEFAULT_ROSTER_PAGE_SIZE },
        controller.signal,
      ),
    ]).then(([summaryRes, rosterRes]) => {
      if (controller.signal.aborted) return;
      setLoading(false);
      if (!summaryRes.ok) {
        if (summaryRes.code === "unauthorized") {
          onSessionExpired();
          return;
        }
        setErrorCode(summaryRes.code);
        return;
      }
      if (!rosterRes.ok) {
        if (rosterRes.code === "unauthorized") {
          onSessionExpired();
          return;
        }
        setErrorCode(rosterRes.code);
        return;
      }
      setErrorCode(null);
      setSummary(summaryRes.summary);
      setItems(rosterRes.items);
      setNextCursor(rosterRes.nextCursor);
      setHasMore(rosterRes.hasMore);
    });
    return () => {
      controller.abort();
      loadMoreAbortRef.current?.abort();
    };
  }, [service, workshopId, onSessionExpired]);

  useEffect(() => {
    const controller = new AbortController();
    service.subscribeUpdates(
      workshopId,
      {
        onEvent: (event) => {
          setSummary(applyRegistrationUpdatedEvent(event));
          setHasNewUpdates(true);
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
      ? `${t("rosterPageTitle")} · ${workshop.title} · UniHub`
      : `${t("rosterPageTitle")} · UniHub`;
  }, [workshop?.title, t]);

  const handleFilterChange = (nextFilter: RosterStatusFilter) => {
    if (nextFilter === statusFilter) return;
    setStatusFilter(nextFilter);
    rosterAbortRef.current?.abort();
    loadMoreAbortRef.current?.abort();
    const controller = new AbortController();
    rosterAbortRef.current = controller;
    setItems([]);
    setNextCursor(null);
    setHasMore(false);
    setLoadMoreError(null);
    setLoading(true);
    void loadRosterPage(nextFilter, controller.signal).finally(() => {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    });
  };

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;
    loadMoreAbortRef.current?.abort();
    const controller = new AbortController();
    loadMoreAbortRef.current = controller;
    setLoadingMore(true);
    setLoadMoreError(null);

    const result = await service.getRoster(
      workshopId,
      {
        size: DEFAULT_ROSTER_PAGE_SIZE,
        status: statusFilter === "ALL" ? undefined : statusFilter,
        cursor: nextCursor,
      },
      controller.signal,
    );

    if (controller.signal.aborted) return;
    setLoadingMore(false);

    if (!result.ok) {
      if (result.code === "unauthorized") {
        onSessionExpired();
        return;
      }
      if (result.code === "invalid-cursor") {
        void loadInitial(statusFilter, true);
        return;
      }
      setLoadMoreError(result.code);
      return;
    }

    setItems((prev) => mergeRosterItems(prev, result.items));
    setNextCursor(result.nextCursor);
    setHasMore(result.hasMore);
  };

  if (
    errorCode === "invalid-id" ||
    errorCode === "not-found" ||
    errorCode === "forbidden"
  ) {
    return (
      <section className="rounded-2xl border border-line bg-surface p-10 text-center">
        <h1 id="page-title" tabIndex={-1} className="text-xl font-bold">
          {t("rosterNotFoundTitle")}
        </h1>
        <p className="mt-2 text-sm text-muted">{t("rosterNotFoundText")}</p>
        <Link className={backLink} to="/organizer/workshops">
          <ArrowLeft size={16} className="mr-1.5" aria-hidden="true" />
          {t("rosterBackToWorkshops")}
        </Link>
      </section>
    );
  }

  const streamBadgeClass =
    streamState === "live"
      ? "bg-ok-soft text-ok"
      : streamState === "connecting" || streamState === "reconnecting"
        ? "bg-warn-soft text-warn"
        : "bg-canvas text-muted border border-line";

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          className={`${backLink} mt-0`}
          to={`/organizer/workshops/${workshopId}`}
        >
          <ArrowLeft size={16} className="mr-1.5" aria-hidden="true" />
          {t("rosterBackToWorkshop")}
        </Link>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${streamBadgeClass}`}
            role="status"
            aria-live="polite"
          >
            {streamState === "manual" ? (
              <WifiOff size={12} aria-hidden="true" />
            ) : (
              <Radio size={12} aria-hidden="true" />
            )}
            {t(STREAM_LABEL_KEYS[streamState])}
          </span>

          <button
            type="button"
            className={`${btnSecondary} gap-1.5`}
            disabled={loading || refreshing}
            onClick={() => void loadInitial(statusFilter, true)}
          >
            <RefreshCw
              size={14}
              className={refreshing ? "animate-spin" : ""}
              aria-hidden="true"
            />
            {refreshing ? t("rosterRefreshing") : t("rosterRefresh")}
          </button>
        </div>
      </div>

      <header className="space-y-1">
        <h1
          id="page-title"
          tabIndex={-1}
          className="text-[1.75rem] font-bold"
        >
          {t("rosterPageTitle")}
        </h1>
        {workshop && (
          <p className="text-sm text-muted">
            <span className="font-medium text-ink">{workshop.title}</span>
            {workshop.startsAt && (
              <span> · {formatDateTime(workshop.startsAt, locale)}</span>
            )}
          </p>
        )}
      </header>

      {workshop?.status === "DRAFT" && (
        <div
          className="rounded-xl border border-line bg-warn-soft/50 px-4 py-3 text-sm text-ink"
          role="note"
        >
          {t("rosterDraftNote")}
        </div>
      )}

      {errorCode && (
        <div className={noticeErrorFlat} role="alert">
          <p>
            {errorCode === "rate-limited"
              ? t("rosterRateLimited")
              : errorCode === "offline"
                ? t("rosterOffline")
                : t("rosterLoadError")}
          </p>
          <button
            type="button"
            className={btnSecondary}
            onClick={() => void loadInitial(statusFilter, false)}
          >
            {t("retry")}
          </button>
        </div>
      )}

      {summary && <RosterSummaryCards summary={summary} />}

      {hasNewUpdates && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/30 bg-brand-soft/40 px-4 py-2.5 text-sm"
          role="status"
          aria-live="polite"
        >
          <span className="font-medium text-ink">
            {t("rosterNewUpdatesBanner")}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className={`${btn} py-1.5 text-xs`}
              disabled={refreshing}
              onClick={() => void loadInitial(statusFilter, true)}
            >
              {t("rosterRefreshList")}
            </button>
            <button
              type="button"
              className="rounded-lg p-1 text-muted hover:bg-canvas hover:text-ink"
              aria-label={t("rosterDismissBanner")}
              onClick={() => setHasNewUpdates(false)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <div
        role="group"
        aria-label={t("rosterFilterLabel")}
        className="flex flex-wrap gap-2"
      >
        {ROSTER_STATUS_FILTERS.map((filter) => {
          const active = statusFilter === filter;
          return (
            <button
              key={filter}
              type="button"
              aria-pressed={active}
              onClick={() => handleFilterChange(filter)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "bg-brand text-white"
                  : "border border-line bg-surface text-muted hover:bg-canvas hover:text-ink"
              }`}
            >
              {t(FILTER_LABEL_KEYS[filter])}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div
          className="rounded-2xl border border-line bg-surface p-10 text-center text-sm text-muted"
          role="status"
          aria-live="polite"
        >
          {t("rosterLoading")}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center">
          <Users
            size={28}
            className="mx-auto text-muted"
            aria-hidden="true"
          />
          <h2 className="mt-3 text-base font-semibold">
            {statusFilter === "ALL"
              ? t("rosterEmptyTitle")
              : t("rosterEmptyFilteredTitle").replace(
                  "{status}",
                  t(FILTER_LABEL_KEYS[statusFilter]),
                )}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {statusFilter === "ALL"
              ? t("rosterEmptyText")
              : t("rosterEmptyFilteredText")}
          </p>
          {statusFilter !== "ALL" && (
            <button
              type="button"
              className={`${btnSecondary} mt-4`}
              onClick={() => handleFilterChange("ALL")}
            >
              {t("rosterShowAll")}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Mobile stacked cards (< 768px) */}
          <ul className="space-y-3 md:hidden">
            {items.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl border border-line bg-surface p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">
                      {item.student.fullName}
                    </p>
                    <p className="text-xs text-muted truncate">
                      {item.student.email}
                    </p>
                  </div>
                  <RosterStatusBadge status={item.status} />
                </div>
                <dl className="grid grid-cols-2 gap-2 border-t border-line pt-2.5 text-xs">
                  <div>
                    <dt className="text-muted">
                      {t("rosterColStudentNumber")}
                    </dt>
                    <dd className="mt-0.5 font-medium tabular-nums">
                      {item.student.studentNumber || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">{t("rosterColAmount")}</dt>
                    <dd className="mt-0.5 font-medium tabular-nums">
                      {formatAmount(
                        item.price,
                        item.currency,
                        locale,
                        t("rosterPriceFree"),
                      )}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-muted">{t("rosterColRegisteredAt")}</dt>
                    <dd className="mt-0.5 font-medium">
                      {formatDateTime(item.registeredAt, locale)}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>

          {/* Desktop table (>= 768px) */}
          <div className="hidden overflow-x-auto rounded-2xl border border-line bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas/60 text-xs font-semibold text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    {t("rosterColStudent")}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t("rosterColStudentNumber")}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t("rosterColStatus")}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t("rosterColAmount")}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t("rosterColRegisteredAt")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-canvas/40"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium">{item.student.fullName}</p>
                      <p className="text-xs text-muted">{item.student.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">
                      {item.student.studentNumber || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <RosterStatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {formatAmount(
                        item.price,
                        item.currency,
                        locale,
                        t("rosterPriceFree"),
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {formatDateTime(item.registeredAt, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {loadMoreError && (
            <div className={noticeErrorFlat} role="alert">
              <p>
                {loadMoreError === "rate-limited"
                  ? t("rosterRateLimited")
                  : loadMoreError === "offline"
                    ? t("rosterOffline")
                    : t("rosterLoadMoreError")}
              </p>
              <button
                type="button"
                className={btnSecondary}
                onClick={() => void handleLoadMore()}
              >
                {t("retry")}
              </button>
            </div>
          )}

          {hasMore && nextCursor && (
            <div className="flex justify-center">
              <button
                type="button"
                className={btnSecondary}
                disabled={loadingMore}
                onClick={() => void handleLoadMore()}
              >
                {loadingMore ? t("rosterLoadingMore") : t("rosterLoadMore")}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
