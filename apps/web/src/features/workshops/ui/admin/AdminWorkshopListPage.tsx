import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  CalendarDays,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";
import { formatDateTime } from "@/shared/lib/format";
import {
  btn,
  btnDanger,
  btnOutline,
  btnSecondary,
  fieldInput,
  notice,
  noticeErrorFlat,
} from "@/shared/ui/styles";
import {
  ADMIN_WORKSHOP_SORTS,
  ADMIN_WORKSHOP_STATUSES,
  DEFAULT_ADMIN_SORT,
  isSafeHttpUrl,
  mergeWorkshopsById,
  normalizeAdminSearchQuery,
  parseAdminSortParam,
  parseAdminStatusParam,
  parsePriceTypeParam,
  type AdminWorkshopSort,
  type AdminWorkshopSummary,
} from "../../model/admin";
import type {
  AdminWorkshopErrorCode,
  AdminWorkshopService,
} from "../../services/adminContract";
import { WorkshopStatusBadge } from "./WorkshopStatusBadge";

export interface AdminWorkshopListPageProps {
  service: AdminWorkshopService;
  onSessionExpired: () => void;
  onDeleteDraft: (workshop: AdminWorkshopSummary) => void;
  reloadToken?: number;
  deletedId?: string | null;
}

const sortLabelKey: Record<AdminWorkshopSort, string> = {
  "createdAt,desc": "adminWorkshopsSortNewest",
  "createdAt,asc": "adminWorkshopsSortOldest",
  "startsAt,asc": "adminWorkshopsSortStartsAsc",
  "startsAt,desc": "adminWorkshopsSortStartsDesc",
  "capacity,asc": "adminWorkshopsSortCapacityAsc",
  "capacity,desc": "adminWorkshopsSortCapacityDesc",
  "price,asc": "adminWorkshopsSortPriceAsc",
  "price,desc": "adminWorkshopsSortPriceDesc",
};

function formatPrice(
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

export function AdminWorkshopListPage({
  service,
  onSessionExpired,
  onDeleteDraft,
  reloadToken = 0,
  deletedId = null,
}: AdminWorkshopListPageProps) {
  const { t, locale } = useLocale();
  const [searchParams, setSearchParams] = useSearchParams();

  const statusFilter = parseAdminStatusParam(searchParams.get("status"));
  const priceTypeFilter = parsePriceTypeParam(searchParams.get("priceType"));
  const qFilter = normalizeAdminSearchQuery(searchParams.get("q"));
  const sortFilter = parseAdminSortParam(searchParams.get("sort"));
  const hasFilters =
    statusFilter !== undefined ||
    priceTypeFilter !== undefined ||
    qFilter !== undefined ||
    sortFilter !== DEFAULT_ADMIN_SORT;

  const [searchDraft, setSearchDraft] = useState(qFilter ?? "");
  const [rawItems, setItems] = useState<AdminWorkshopSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorCode, setErrorCode] = useState<AdminWorkshopErrorCode | null>(
    null,
  );
  const [continuationError, setContinuationError] = useState(false);

  const requestSeq = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const items = deletedId
    ? rawItems.filter((item) => item.id !== deletedId)
    : rawItems;

  const fetchPage = useCallback(
    async (cursor: string | null, append: boolean) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++requestSeq.current;

      if (append) {
        setLoadingMore(true);
        setContinuationError(false);
      } else {
        setLoading(true);
        setErrorCode(null);
        setContinuationError(false);
      }

      const result = await service.list(
        {
          status: statusFilter,
          priceType: priceTypeFilter,
          q: qFilter,
          sort: sortFilter,
          cursor,
          size: 20,
        },
        controller.signal,
      );

      if (seq !== requestSeq.current || controller.signal.aborted) return;

      if (append) setLoadingMore(false);
      else setLoading(false);

      if (!result.ok) {
        if (result.code === "unauthorized") {
          onSessionExpired();
          return;
        }
        if (append) {
          setContinuationError(true);
        } else {
          setErrorCode(result.code);
          setItems([]);
          setHasMore(false);
          setNextCursor(null);
        }
        return;
      }

      setItems((prev) =>
        append ? mergeWorkshopsById(prev, result.items) : result.items,
      );
      setNextCursor(result.nextCursor);
      setHasMore(result.hasMore);
    },
    [
      service,
      statusFilter,
      priceTypeFilter,
      qFilter,
      sortFilter,
      onSessionExpired,
    ],
  );

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++requestSeq.current;
    void service
      .list(
        {
          status: statusFilter,
          priceType: priceTypeFilter,
          q: qFilter,
          sort: sortFilter,
          cursor: null,
          size: 20,
        },
        controller.signal,
      )
      .then((result) => {
        if (seq !== requestSeq.current || controller.signal.aborted) return;
        setLoading(false);
        setContinuationError(false);
        if (!result.ok) {
          if (result.code === "unauthorized") {
            onSessionExpired();
            return;
          }
          setErrorCode(result.code);
          setItems([]);
          setHasMore(false);
          setNextCursor(null);
          return;
        }
        setErrorCode(null);
        setItems(result.items);
        setNextCursor(result.nextCursor);
        setHasMore(result.hasMore);
      });
    return () => controller.abort();
  }, [
    service,
    statusFilter,
    priceTypeFilter,
    qFilter,
    sortFilter,
    onSessionExpired,
    reloadToken,
  ]);

  const updateParam = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(searchParams);
    if (value && value.trim()) next.set(key, value.trim());
    else next.delete(key);
    next.delete("cursor");
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearchDraft("");
    setSearchParams({});
  };

  const errorMessage =
    errorCode === "rate-limited"
      ? t("adminWorkshopsRateLimited")
      : errorCode === "offline"
        ? t("adminWorkshopsOffline")
        : t("adminWorkshopsLoadError");

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 min-[651px]:flex-row min-[651px]:items-center min-[651px]:justify-between">
        <div>
          <h1 id="page-title" tabIndex={-1} className="text-2xl font-bold">
            {t("adminWorkshopsTitle")}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {t("adminWorkshopsSubtitle")}
          </p>
        </div>
        <Link className={`${btn} gap-3.5`} to="/organizer/workshops/new">
          <Plus size={20} aria-hidden="true" />
          {t("adminWorkshopsCreate")}
        </Link>
      </div>

      <form
        className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-surface p-4 min-[651px]:grid-cols-2 min-[1024px]:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,0.8fr))_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          updateParam("q", searchDraft.slice(0, 100));
        }}
      >
        <div className="relative flex items-center">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            className={`${fieldInput} pl-10`}
            aria-label={t("adminWorkshopsSearchLabel")}
            placeholder={t("adminWorkshopsSearchPlaceholder")}
            value={searchDraft}
            maxLength={100}
            onChange={(event) => setSearchDraft(event.target.value)}
          />
        </div>
        <select
          className={fieldInput}
          aria-label={t("adminWorkshopsColStatus")}
          value={statusFilter ?? ""}
          onChange={(event) =>
            updateParam("status", event.target.value || undefined)
          }
        >
          <option value="">{t("adminWorkshopsStatusAll")}</option>
          {ADMIN_WORKSHOP_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(`adminWorkshopsStatus${status}`)}
            </option>
          ))}
        </select>
        <select
          className={fieldInput}
          aria-label={t("adminWorkshopsColPrice")}
          value={priceTypeFilter ?? ""}
          onChange={(event) =>
            updateParam("priceType", event.target.value || undefined)
          }
        >
          <option value="">{t("adminWorkshopsPriceAll")}</option>
          <option value="FREE">{t("adminWorkshopsPriceFree")}</option>
          <option value="PAID">{t("adminWorkshopsPricePaid")}</option>
        </select>
        <select
          className={fieldInput}
          aria-label={t("adminWorkshopsSortLabel")}
          value={sortFilter}
          onChange={(event) =>
            updateParam(
              "sort",
              event.target.value === DEFAULT_ADMIN_SORT
                ? undefined
                : event.target.value,
            )
          }
        >
          {ADMIN_WORKSHOP_SORTS.map((sort) => (
            <option key={sort} value={sort}>
              {t(sortLabelKey[sort])}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button type="submit" className={btnSecondary}>
            {t("adminWorkshopsSearchLabel")}
          </button>
          {hasFilters && (
            <button
              type="button"
              className={btnOutline}
              onClick={clearFilters}
              aria-label={t("adminWorkshopsClearFilters")}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </form>

      {loading && (
        <div
          className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted"
          role="status"
          aria-live="polite"
        >
          {t("adminWorkshopsLoadingMore")}
        </div>
      )}

      {!loading && errorCode && (
        <div className={noticeErrorFlat} role="alert">
          <p>{errorMessage}</p>
          <button
            type="button"
            className={btnSecondary}
            onClick={() => void fetchPage(null, false)}
          >
            {t("retry")}
          </button>
        </div>
      )}

      {!loading && !errorCode && items.length === 0 && (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center">
          <h2 className="text-lg font-semibold">
            {t(
              hasFilters
                ? "adminWorkshopsFilteredEmptyTitle"
                : "adminWorkshopsEmptyTitle",
            )}
          </h2>
          <p className="mt-2 text-sm text-muted">
            {t(
              hasFilters
                ? "adminWorkshopsFilteredEmptyText"
                : "adminWorkshopsEmptyText",
            )}
          </p>
          <div className="mt-5 flex justify-center">
            {hasFilters ? (
              <button
                type="button"
                className={btnSecondary}
                onClick={clearFilters}
              >
                {t("adminWorkshopsClearFilters")}
              </button>
            ) : (
              <Link className={`${btn} gap-3.5`} to="/organizer/workshops/new">
                <Plus size={20} aria-hidden="true" />
                {t("adminWorkshopsCreate")}
              </Link>
            )}
          </div>
        </div>
      )}

      {!loading && !errorCode && items.length > 0 && (
        <div className="space-y-4">
          <div
            role="region"
            aria-label={t("adminWorkshopsTableLabel")}
            tabIndex={0}
            className="overflow-x-auto rounded-2xl border border-line bg-surface"
          >
            <table className="w-full min-w-[780px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas/60 text-xs font-semibold uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 text-center">
                    {t("adminWorkshopsColWorkshop")}
                  </th>
                  <th className="px-3 py-3 text-center">
                    {t("adminWorkshopsColStatus")}
                  </th>
                  <th className="px-3 py-3 text-center">
                    {t("adminWorkshopsColSchedule")}
                  </th>
                  <th className="px-3 py-3 text-center">
                    {t("adminWorkshopsColPrice")}
                  </th>
                  <th className="px-3 py-3 text-center">
                    {t("adminWorkshopsColCapacity")}
                  </th>
                  <th className="px-3 py-3 text-center">
                    {t("adminWorkshopsColSpeakers")}
                  </th>
                  <th className="px-4 py-3 text-center">
                    {t("adminWorkshopsColActions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((workshop) => {
                  const hasCover =
                    workshop.coverImageUrl &&
                    isSafeHttpUrl(workshop.coverImageUrl);
                  return (
                    <tr key={workshop.id} className="hover:bg-tint/30">
                      <td className="px-4 py-3 text-left">
                        <div className="flex items-center gap-3">
                          {hasCover ? (
                            <img
                              src={workshop.coverImageUrl!}
                              alt=""
                              className="size-12 shrink-0 rounded-lg object-cover"
                            />
                          ) : (
                            <span
                              className="grid size-12 shrink-0 place-items-center rounded-lg bg-tint text-brand"
                              aria-hidden="true"
                            >
                              <CalendarDays size={20} />
                            </span>
                          )}
                          <div className="min-w-0">
                            <Link
                              to={`/organizer/workshops/${workshop.id}`}
                              className="block font-semibold text-ink hover:text-brand"
                            >
                              {workshop.title}
                            </Link>
                            {workshop.location && (
                              <span className="block truncate text-xs text-muted">
                                {workshop.location}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <WorkshopStatusBadge status={workshop.status} />
                      </td>
                      <td className="px-3 py-3 text-center text-muted">
                        {workshop.startsAt
                          ? formatDateTime(workshop.startsAt, locale)
                          : t("adminWorkshopsNotScheduled")}
                      </td>
                      <td className="px-3 py-3 text-center font-medium">
                        {formatPrice(
                          workshop.price,
                          workshop.currency,
                          locale,
                          t("adminWorkshopsPriceFree"),
                        )}
                      </td>
                      <td className="px-3 py-3 text-center text-muted">
                        {workshop.capacity ?? "—"}
                      </td>
                      <td className="px-3 py-3 text-center text-muted">
                        {workshop.speakerCount}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/organizer/workshops/${workshop.id}`}
                            className={`${btnOutline} gap-1.5 px-3 py-1.5 text-xs`}
                            aria-label={`${t("adminWorkshopsView")} ${workshop.title}`}
                          >
                            <Eye size={14} aria-hidden="true" />
                            {t("adminWorkshopsView")}
                          </Link>
                          {workshop.status === "DRAFT" && (
                            <>
                              <Link
                                to={`/organizer/workshops/${workshop.id}/edit`}
                                className={`${btnOutline} gap-1.5 px-3 py-1.5 text-xs`}
                                aria-label={`${t("adminWorkshopsEdit")} ${workshop.title}`}
                              >
                                <Pencil size={14} aria-hidden="true" />
                                {t("adminWorkshopsEdit")}
                              </Link>
                              <button
                                type="button"
                                className={`${btnDanger} gap-1.5 px-3 py-1.5 text-xs`}
                                aria-label={`${t("adminWorkshopsDelete")} ${workshop.title}`}
                                onClick={() => onDeleteDraft(workshop)}
                              >
                                <Trash2 size={14} aria-hidden="true" />
                                {t("adminWorkshopsDelete")}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {continuationError && (
            <div className={notice} role="alert">
              <p>{t("adminWorkshopsLoadMoreError")}</p>
              <button
                type="button"
                className={btnSecondary}
                onClick={() => void fetchPage(nextCursor, true)}
              >
                {t("retry")}
              </button>
            </div>
          )}

          {hasMore && (
            <div className="flex justify-center">
              <button
                type="button"
                className={btnSecondary}
                disabled={loadingMore}
                onClick={() => void fetchPage(nextCursor, true)}
              >
                {loadingMore
                  ? t("adminWorkshopsLoadingMore")
                  : t("adminWorkshopsLoadMore")}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
