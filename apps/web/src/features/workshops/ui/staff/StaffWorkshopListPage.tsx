import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Building2, CalendarDays, MapPin, Search, X } from "lucide-react";
import { formatDateRange, formatShortDate } from "@/shared/lib/format";
import { CustomSelect } from "@/shared/ui/CustomSelect";
import {
  btn,
  btnSecondary,
  fieldInput,
  fieldLabel,
  noticeErrorFlat,
  walletCard,
  walletCardLink,
  walletCardMeta,
  walletPage,
  walletStatePanel,
} from "@/shared/ui/styles";
import { useLocale } from "@/shared/ui/useLocale";
import {
  appendUniqueWorkshops,
  buildStaffWorkshopDateBounds,
  type StaffAssignedWorkshopItem,
  type StaffAssignedWorkshopStatus,
} from "../../model/staff";
import type {
  StaffWorkshopErrorResult,
  StaffWorkshopService,
} from "../../services/staffContract";
import { WorkshopStatusBadge } from "../admin/WorkshopStatusBadge";

const DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh";

export interface StaffWorkshopListPageProps {
  service: StaffWorkshopService;
  onSessionExpired: () => void;
}

function readStatusParam(
  value: string | null,
): StaffAssignedWorkshopStatus | "" {
  if (value === "PUBLISHED" || value === "COMPLETED") return value;
  return "";
}

export function StaffWorkshopListPage({
  service,
  onSessionExpired,
}: StaffWorkshopListPageProps) {
  const { t, locale } = useLocale();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQ = searchParams.get("q") ?? "";
  const urlStatus = readStatusParam(searchParams.get("status"));
  const urlFrom = searchParams.get("from") ?? "";
  const urlTo = searchParams.get("to") ?? "";

  const [searchInput, setSearchInput] = useState(urlQ);
  const [items, setItems] = useState<StaffAssignedWorkshopItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<StaffWorkshopErrorResult | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const dateBounds = buildStaffWorkshopDateBounds(urlFrom, urlTo);
  const fromIso = dateBounds.valid ? dateBounds.from : undefined;
  const toIso = dateBounds.valid ? dateBounds.to : undefined;
  const hasFilters = Boolean(urlQ.trim() || urlStatus || urlFrom || urlTo);

  const updateParams = useCallback(
    (patch: Record<string, string>) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(patch)) {
        if (value.trim()) next.set(key, value.trim());
        else next.delete(key);
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  // Debounce search query updates to URL
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlQ.trim()) return;
    const timer = window.setTimeout(() => {
      updateParams({ q: trimmed });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, urlQ, updateParams]);

  // Fetch first page whenever active filters or reloadKey change
  useEffect(() => {
    if (!dateBounds.valid) return;
    const controller = new AbortController();
    let cancelled = false;

    void (async () => {
      const result = await service.listAssigned(
        {
          q: urlQ.trim() || undefined,
          status: urlStatus || undefined,
          from: fromIso,
          to: toIso,
          size: 20,
        },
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
      setItems(result.items);
      setNextCursor(result.nextCursor);
      setHasMore(result.hasMore);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    service,
    urlQ,
    urlStatus,
    dateBounds.valid,
    fromIso,
    toIso,
    reloadKey,
    onSessionExpired,
  ]);

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore || !dateBounds.valid) return;
    setLoadingMore(true);
    setError(null);
    const result = await service.listAssigned({
      q: urlQ.trim() || undefined,
      status: urlStatus || undefined,
      from: dateBounds.from,
      to: dateBounds.to,
      cursor: nextCursor,
      size: 20,
    });
    setLoadingMore(false);
    if (result.kind === "error") {
      if (result.code === "unauthorized") {
        onSessionExpired();
        return;
      }
      setError(result);
      return;
    }
    setItems((prev) => appendUniqueWorkshops(prev, result.items));
    setNextCursor(result.nextCursor);
    setHasMore(result.hasMore);
  };

  const clearFilters = () => {
    setSearchInput("");
    setSearchParams({}, { replace: true });
    setError(null);
  };

  const errorMessage = error
    ? error.code === "forbidden"
      ? t("deniedText")
      : error.code === "bad-request"
        ? t("staffWorkshopsBadRequestError")
        : error.code === "rate-limited"
          ? t("staffWorkshopsRateLimited")
          : error.code === "offline"
            ? t("staffWorkshopsOffline")
            : t("staffWorkshopsLoadError")
    : null;

  return (
    <section className={walletPage} aria-labelledby="page-title">
      <header className="flex flex-col gap-1.5">
        <h1
          id="page-title"
          tabIndex={-1}
          className="text-[clamp(1.6rem,3vw,2.2rem)] font-bold tracking-tight"
        >
          {t("staffWorkshopsTitle")}
        </h1>
        <p className="m-0 text-muted">{t("staffWorkshopsSubtitle")}</p>
      </header>

      <div className="rounded-2xl border border-line bg-surface p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_180px_160px_160px]">
          <div className="min-w-0">
            <label htmlFor="staff-search" className={fieldLabel}>
              {t("staffWorkshopsSearchLabel")}
            </label>
            <div className="relative">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
              />
              <input
                id="staff-search"
                type="text"
                maxLength={200}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t("staffWorkshopsSearchPlaceholder")}
                className={`${fieldInput} pl-9 ${searchInput ? "pr-9" : ""}`}
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label={t("staffWorkshopsClearFilters")}
                  onClick={() => {
                    setSearchInput("");
                    updateParams({ q: "" });
                  }}
                  className="absolute top-1/2 right-2.5 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-muted transition-colors hover:text-ink"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="min-w-0">
            <label htmlFor="staff-status" className={fieldLabel}>
              {t("staffWorkshopsStatusLabel")}
            </label>
            <CustomSelect
              id="staff-status"
              label={t("staffWorkshopsStatusLabel")}
              value={urlStatus}
              options={[
                { value: "", label: t("staffWorkshopsStatusAll") },
                {
                  value: "PUBLISHED",
                  label: t("staffWorkshopsStatusPublished"),
                },
                {
                  value: "COMPLETED",
                  label: t("staffWorkshopsStatusCompleted"),
                },
              ]}
              onChange={(value) => updateParams({ status: value })}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="staff-from" className={fieldLabel}>
              {t("staffWorkshopsFromLabel")}
            </label>
            <input
              id="staff-from"
              type="date"
              value={urlFrom}
              onChange={(e) => updateParams({ from: e.target.value })}
              className={fieldInput}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="staff-to" className={fieldLabel}>
              {t("staffWorkshopsToLabel")}
            </label>
            <input
              id="staff-to"
              type="date"
              value={urlTo}
              onChange={(e) => updateParams({ to: e.target.value })}
              className={fieldInput}
            />
          </div>
        </div>

        {!dateBounds.valid && (
          <p className="mt-2.5 text-sm text-danger" role="alert">
            {t("staffWorkshopsDateRangeError")}
          </p>
        )}

        {hasFilters && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={clearFilters}
              className="text-sm font-semibold text-brand hover:underline"
            >
              {t("staffWorkshopsClearFilters")}
            </button>
          </div>
        )}
      </div>

      {errorMessage && (
        <div className={noticeErrorFlat} role="alert">
          <p className="m-0">{errorMessage}</p>
          {error?.retryAfterSeconds ? (
            <p className="m-0 text-muted">
              {t("attendanceRetryAfterHint").replace(
                "{seconds}",
                String(error.retryAfterSeconds),
              )}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2.5">
            {error?.code === "bad-request" ? (
              <button
                type="button"
                className={btnSecondary}
                onClick={clearFilters}
              >
                {t("staffWorkshopsClearFilters")}
              </button>
            ) : (
              <button
                type="button"
                className={btnSecondary}
                onClick={() => setReloadKey((k) => k + 1)}
              >
                {t("retry")}
              </button>
            )}
          </div>
        </div>
      )}

      {loading && dateBounds.valid ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-[0.9rem] border border-line bg-surface"
            />
          ))}
        </div>
      ) : items.length === 0 && !error ? (
        <div className={walletStatePanel}>
          <h3>
            {hasFilters
              ? t("staffWorkshopsFilteredEmptyTitle")
              : t("staffWorkshopsEmptyTitle")}
          </h3>
          <p className="text-muted">
            {hasFilters
              ? t("staffWorkshopsFilteredEmptyText")
              : t("staffWorkshopsEmptyText")}
          </p>
          {hasFilters && (
            <button
              type="button"
              className={`${btnSecondary} mt-2`}
              onClick={clearFilters}
            >
              {t("staffWorkshopsClearFilters")}
            </button>
          )}
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {items.map((workshop) => (
            <li key={workshop.id} className={walletCard}>
              <Link
                to={`/staff/workshops/${workshop.id}`}
                className={walletCardLink}
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  {workshop.coverImageUrl ? (
                    <img
                      src={workshop.coverImageUrl}
                      alt=""
                      className="size-16 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="grid size-16 shrink-0 place-items-center rounded-xl bg-tint text-brand"
                    >
                      <CalendarDays size={24} />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <WorkshopStatusBadge status={workshop.status} />
                      <span className="text-xs text-muted">
                        {t("staffWorkshopsAssignedAt").replace(
                          "{date}",
                          formatShortDate(workshop.assignedAt, locale),
                        )}
                      </span>
                    </div>
                    <h2 className="m-0 text-base font-semibold text-ink wrap-anywhere">
                      {workshop.title}
                    </h2>
                    <dl className={`${walletCardMeta} mt-2`}>
                      <dd>
                        <CalendarDays size={15} aria-hidden="true" />
                        <span>
                          {formatDateRange(
                            workshop.startsAt,
                            workshop.endsAt,
                            workshop.timezone ?? DEFAULT_TIMEZONE,
                            locale,
                          )}
                        </span>
                      </dd>
                      <dd>
                        <MapPin size={15} aria-hidden="true" />
                        <span>{workshop.location}</span>
                      </dd>
                      <dd>
                        <Building2 size={15} aria-hidden="true" />
                        <span>{workshop.organizationName}</span>
                      </dd>
                    </dl>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {hasMore && !loading && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            className={btn}
            disabled={loadingMore}
            onClick={() => void handleLoadMore()}
          >
            {loadingMore
              ? t("staffWorkshopsLoadingMore")
              : t("staffWorkshopsLoadMore")}
          </button>
        </div>
      )}
    </section>
  );
}
