import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  Ban,
  CalendarClock,
  CalendarDays,
  Eye,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { CustomSelect } from "@/shared/ui/CustomSelect";
import { useLocale } from "@/shared/ui/useLocale";
import { formatDateTime } from "@/shared/lib/format";
import {
  btn,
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
  canCancelWorkshop,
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
  onPublishDraft?: (workshop: AdminWorkshopSummary) => void;
  onReschedule?: (workshop: AdminWorkshopSummary) => void;
  onCancelWorkshop?: (workshop: AdminWorkshopSummary) => void;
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
  onPublishDraft,
  onReschedule,
  onCancelWorkshop,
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
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    setSearchDraft("");
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const errorMessage =
    errorCode === "rate-limited"
      ? t("adminWorkshopsRateLimited")
      : errorCode === "offline"
        ? t("adminWorkshopsOffline")
        : t("adminWorkshopsLoadError");

  return (
    <section className="flex w-full flex-col gap-5">
      <div className="flex flex-col gap-3 min-[651px]:flex-row min-[651px]:items-start min-[651px]:justify-between">
        <div>
          <h1
            id="page-title"
            tabIndex={-1}
            className="text-[1.75rem] font-bold"
          >
            {t("adminWorkshopsTitle")}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {t("adminWorkshopsSubtitle")}
          </p>
        </div>
        <Link
          className={`${btn} self-start gap-2`}
          to="/organizer/workshops/new"
        >
          <Plus size={18} aria-hidden="true" />
          {t("adminWorkshopsCreate")}
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-surface p-4 min-[640px]:grid-cols-2 min-[1100px]:flex min-[1100px]:flex-row min-[1100px]:items-end">
        <form
          className="flex min-w-0 flex-1 flex-col gap-1.5 min-[640px]:col-span-2 min-[1100px]:col-span-1"
          onSubmit={(event) => {
            event.preventDefault();
            updateParam("q", normalizeAdminSearchQuery(searchDraft));
          }}
        >
          <label htmlFor="admin-ws-search" className="text-sm font-semibold">
            {t("adminWorkshopsSearchLabel")}
          </label>
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="admin-ws-search"
              type="search"
              className={`${fieldInput} pl-10 text-sm`}
              placeholder={t("adminWorkshopsSearchPlaceholder")}
              value={searchDraft}
              maxLength={100}
              onChange={(event) => setSearchDraft(event.target.value)}
            />
          </div>
        </form>

        <div className="flex min-w-0 flex-col gap-1.5 min-[1100px]:w-40">
          <label htmlFor="admin-ws-status" className="text-sm font-semibold">
            {t("adminWorkshopsColStatus")}
          </label>
          <CustomSelect
            id="admin-ws-status"
            label={t("adminWorkshopsColStatus")}
            value={statusFilter ?? ""}
            options={[
              { value: "", label: t("adminWorkshopsStatusAll") },
              ...ADMIN_WORKSHOP_STATUSES.map((status) => ({
                value: status,
                label: t(`adminWorkshopsStatus${status}`),
              })),
            ]}
            onChange={(value) => updateParam("status", value || undefined)}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 min-[1100px]:w-36">
          <label htmlFor="admin-ws-price" className="text-sm font-semibold">
            {t("adminWorkshopsColPrice")}
          </label>
          <CustomSelect
            id="admin-ws-price"
            label={t("adminWorkshopsColPrice")}
            value={priceTypeFilter ?? ""}
            options={[
              { value: "", label: t("adminWorkshopsPriceAll") },
              { value: "FREE", label: t("adminWorkshopsPriceFree") },
              { value: "PAID", label: t("adminWorkshopsPricePaid") },
            ]}
            onChange={(value) => updateParam("priceType", value || undefined)}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 min-[1100px]:w-48">
          <label htmlFor="admin-ws-sort" className="text-sm font-semibold">
            {t("adminWorkshopsSortLabel")}
          </label>
          <CustomSelect
            id="admin-ws-sort"
            label={t("adminWorkshopsSortLabel")}
            value={sortFilter}
            options={ADMIN_WORKSHOP_SORTS.map((sort) => ({
              value: sort,
              label: t(sortLabelKey[sort]),
            }))}
            onChange={(value) =>
              updateParam(
                "sort",
                value === DEFAULT_ADMIN_SORT ? undefined : value,
              )
            }
          />
        </div>

        {hasFilters && (
          <button
            type="button"
            className={`${btnOutline} min-h-12 gap-1.5 whitespace-nowrap text-sm transition-colors hover:bg-tint`}
            onClick={clearFilters}
          >
            <X size={16} aria-hidden="true" />
            {t("adminWorkshopsClearFilters")}
          </button>
        )}
      </div>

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
              <Link className={`${btn} gap-2`} to="/organizer/workshops/new">
                <Plus size={18} aria-hidden="true" />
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
                  <th className="px-4 py-3 text-left">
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
                  <th className="px-4 py-3 text-right">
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
                              className="block font-semibold text-ink no-underline hover:text-brand hover:no-underline"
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
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Link
                            to={`/organizer/workshops/${workshop.id}`}
                            title={t("adminWorkshopsView")}
                            aria-label={`${t("adminWorkshopsView")} ${workshop.title}`}
                            className="inline-grid size-9 place-items-center rounded-lg border border-line bg-surface text-ink no-underline transition-colors hover:border-brand/40 hover:bg-tint hover:text-brand hover:no-underline"
                          >
                            <Eye size={16} aria-hidden="true" />
                          </Link>
                          <Link
                            to={`/organizer/workshops/${workshop.id}#staff`}
                            title={t("adminWorkshopStaffManageAction")}
                            aria-label={`${t("adminWorkshopStaffManageAction")} ${workshop.title}`}
                            className="inline-grid size-9 place-items-center rounded-lg border border-line bg-surface text-ink no-underline transition-colors hover:border-brand/40 hover:bg-tint hover:text-brand hover:no-underline"
                          >
                            <Users size={16} aria-hidden="true" />
                          </Link>
                          {workshop.status === "PUBLISHED" && onReschedule && (
                            <button
                              type="button"
                              title={t("adminWorkshopRescheduleAction")}
                              aria-label={`${t("adminWorkshopRescheduleAction")} ${workshop.title}`}
                              onClick={() => onReschedule(workshop)}
                              className="inline-grid size-9 cursor-pointer place-items-center rounded-lg border border-line bg-surface text-ink transition-colors hover:border-brand/40 hover:bg-tint hover:text-brand"
                            >
                              <CalendarClock size={16} aria-hidden="true" />
                            </button>
                          )}
                          {workshop.status === "PUBLISHED" &&
                            onCancelWorkshop &&
                            (() => {
                              const cancelAllowed = canCancelWorkshop(workshop);
                              return (
                                <button
                                  type="button"
                                  disabled={!cancelAllowed}
                                  title={
                                    cancelAllowed
                                      ? t("cancel")
                                      : t("adminWorkshopCancelConcluded")
                                  }
                                  aria-label={`${t("adminWorkshopCancelAction")} ${workshop.title}`}
                                  onClick={() => onCancelWorkshop(workshop)}
                                  className="inline-grid size-9 cursor-pointer place-items-center rounded-lg border border-line bg-surface text-danger transition-colors hover:border-danger/40 hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-line disabled:hover:bg-surface"
                                >
                                  <Ban size={16} aria-hidden="true" />
                                </button>
                              );
                            })()}
                          {(workshop.status === "DRAFT" ||
                            workshop.status === "PUBLISHED") && (
                            <Link
                              to={`/organizer/workshops/${workshop.id}/edit`}
                              title={t(
                                workshop.status === "DRAFT"
                                  ? "adminWorkshopsEdit"
                                  : "adminWorkshopEditAction",
                              )}
                              aria-label={`${t(
                                workshop.status === "DRAFT"
                                  ? "adminWorkshopsEdit"
                                  : "adminWorkshopEditAction",
                              )} ${workshop.title}`}
                              className="inline-grid size-9 place-items-center rounded-lg border border-line bg-surface text-ink no-underline transition-colors hover:border-brand/40 hover:bg-tint hover:text-brand hover:no-underline"
                            >
                              <Pencil size={16} aria-hidden="true" />
                            </Link>
                          )}
                          {workshop.status === "DRAFT" && (
                            <>
                              {onPublishDraft && (
                                <button
                                  type="button"
                                  title={t("adminWorkshopPublishAction")}
                                  aria-label={`${t("adminWorkshopPublishAction")} ${workshop.title}`}
                                  onClick={() => onPublishDraft(workshop)}
                                  className="inline-grid size-9 cursor-pointer place-items-center rounded-lg border border-brand/40 bg-tint text-brand transition-colors hover:border-brand hover:bg-brand hover:text-white"
                                >
                                  <Send size={16} aria-hidden="true" />
                                </button>
                              )}
                              <button
                                type="button"
                                title={t("adminWorkshopsDelete")}
                                aria-label={`${t("adminWorkshopsDelete")} ${workshop.title}`}
                                onClick={() => onDeleteDraft(workshop)}
                                className="inline-grid size-9 cursor-pointer place-items-center rounded-lg border border-danger/50 bg-transparent text-danger transition-colors hover:border-danger hover:bg-danger/10"
                              >
                                <Trash2 size={16} aria-hidden="true" />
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
