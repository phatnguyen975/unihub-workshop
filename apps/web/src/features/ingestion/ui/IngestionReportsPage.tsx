import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileWarning,
  RefreshCw,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useLocale } from "@/shared/ui/useLocale";
import { btn, btnOutline, noticeError, statusTone } from "@/shared/ui/styles";
import {
  classifyIngestionOutcome,
  extractSourceFileName,
  isArtifactUrlExpired,
  matchesIngestionFilter,
  mergeIngestionPages,
  type IngestionFilter,
  type IngestionJobReport,
  type IngestionOutcomeCategory,
  type RejectArtifactUrl,
} from "../model/ingestion";
import type {
  IngestionErrorKind,
  IngestionReportService,
} from "../services/contract";

const FILTER_OPTIONS: readonly { value: IngestionFilter; labelKey: string }[] =
  [
    { value: "all", labelKey: "ingestionFilterAll" },
    { value: "COMPLETED_CLEAN", labelKey: "ingestionFilterCompleted" },
    { value: "COMPLETED_WITH_REJECTS", labelKey: "ingestionFilterWithRejects" },
    { value: "FILE_REJECTED", labelKey: "ingestionFilterFileRejected" },
  ];

function outcomeBadgeClass(category: IngestionOutcomeCategory): string {
  if (category === "COMPLETED_CLEAN") return statusTone("CONFIRMED");
  if (category === "COMPLETED_WITH_REJECTS") return statusTone("PENDING");
  return statusTone("FAILED");
}

function outcomeLabelKey(category: IngestionOutcomeCategory): string {
  if (category === "COMPLETED_CLEAN") return "ingestionOutcomeCompletedClean";
  if (category === "COMPLETED_WITH_REJECTS") {
    return "ingestionOutcomeCompletedRejects";
  }
  return "ingestionOutcomeFileRejected";
}

function mapLoadErrorKey(error: IngestionErrorKind): string {
  switch (error) {
    case "bad_request":
      return "ingestionErrorBadRequest";
    case "forbidden":
      return "ingestionErrorForbidden";
    case "rate_limited":
      return "ingestionErrorRateLimited";
    case "offline":
      return "ingestionErrorOffline";
    default:
      return "ingestionErrorLoad";
  }
}

export interface IngestionReportsPageProps {
  service: IngestionReportService;
  onSessionExpired: () => void;
  onSelectReport?: (report: IngestionJobReport) => void;
  artifactLinks?: Record<string, RejectArtifactUrl>;
  downloadingJobId?: string | null;
  onDownloadArtifact?: (report: IngestionJobReport) => void;
  reloadToken?: number;
}

export function IngestionReportsPage({
  service,
  onSessionExpired,
  onSelectReport,
  artifactLinks = {},
  downloadingJobId = null,
  onDownloadArtifact,
  reloadToken = 0,
}: IngestionReportsPageProps) {
  const { t, locale } = useLocale();
  const [items, setItems] = useState<IngestionJobReport[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [filter, setFilter] = useState<IngestionFilter>("all");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [noticeKey, setNoticeKey] = useState<string | null>(null);
  const [internalReload, setInternalReload] = useState(0);
  const activeAbort = useRef<AbortController | null>(null);

  const localeTag = locale === "vi" ? "vi-VN" : "en-US";

  const formatDateTime = useCallback(
    (iso: string) => {
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return iso;
      return new Intl.DateTimeFormat(localeTag, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
    },
    [localeTag],
  );

  const formatNumber = useCallback(
    (value: number) => new Intl.NumberFormat(localeTag).format(value),
    [localeTag],
  );

  const loadPage = useCallback(
    async (cursor: string | null, append: boolean) => {
      activeAbort.current?.abort();
      const controller = new AbortController();
      activeAbort.current = controller;

      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setErrorKey(null);
      }

      const result = await service.listIngestionJobs(
        { cursor, size: 20 },
        controller.signal,
      );

      if (controller.signal.aborted) return;

      if (result.kind === "ok") {
        setItems((prev) =>
          append ? mergeIngestionPages(prev, result.items) : result.items,
        );
        setNextCursor(result.nextCursor);
        setHasMore(result.hasMore);
        setErrorKey(null);
        setLoading(false);
        setLoadingMore(false);
        return;
      }

      setLoading(false);
      setLoadingMore(false);

      if (result.error === "unauthorized") {
        onSessionExpired();
        return;
      }

      if (result.error === "bad_request" && append) {
        setNoticeKey("ingestionErrorBadRequest");
        setInternalReload((n) => n + 1);
        return;
      }

      setErrorKey(mapLoadErrorKey(result.error));
      if (append) {
        toast.error(t(mapLoadErrorKey(result.error)));
      }
    },
    [service, onSessionExpired, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    activeAbort.current?.abort();
    activeAbort.current = controller;

    void (async () => {
      const result = await service.listIngestionJobs(
        { cursor: null, size: 20 },
        controller.signal,
      );
      if (controller.signal.aborted) return;

      if (result.kind === "ok") {
        setItems(result.items);
        setNextCursor(result.nextCursor);
        setHasMore(result.hasMore);
        setErrorKey(null);
        setLoading(false);
        setLoadingMore(false);
        return;
      }

      setLoading(false);
      setLoadingMore(false);
      if (result.error === "unauthorized") {
        onSessionExpired();
        return;
      }
      setErrorKey(mapLoadErrorKey(result.error));
    })();

    return () => controller.abort();
  }, [service, onSessionExpired, reloadToken, internalReload]);

  const counts = useMemo(() => {
    let withRejects = 0;
    let fileRejected = 0;
    for (const item of items) {
      const cat = classifyIngestionOutcome(item);
      if (cat === "COMPLETED_WITH_REJECTS") withRejects += 1;
      else if (cat === "FILE_REJECTED") fileRejected += 1;
    }
    return { total: items.length, withRejects, fileRejected };
  }, [items]);

  const filteredItems = useMemo(
    () => items.filter((item) => matchesIngestionFilter(item, filter)),
    [items, filter],
  );

  const handleRefresh = () => {
    setNoticeKey(null);
    void loadPage(null, false);
  };

  return (
    <section className="boundary mx-auto w-full max-w-[1080px] space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1
            id="page-title"
            tabIndex={-1}
            className="m-0 text-[1.75rem] font-bold"
          >
            {t("ingestionTitle")}
          </h1>
          <p className="mt-1.5 mb-0 text-sm text-muted">
            {t("ingestionSubtitle")}
          </p>
        </div>
        <button
          type="button"
          className={`${btnOutline} min-h-11 shrink-0 gap-2 self-start`}
          onClick={handleRefresh}
          disabled={loading}
        >
          <RefreshCw
            size={16}
            aria-hidden="true"
            className={loading ? "animate-spin" : ""}
          />
          {loading ? t("ingestionRefreshing") : t("ingestionRefresh")}
        </button>
      </div>

      {noticeKey && (
        <div className={noticeError} role="status">
          {t(noticeKey)}
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="m-0 text-xs font-medium text-muted">
              {t("ingestionKpiLoaded")}
            </p>
            <p className="mt-1 mb-0 text-2xl font-bold text-ink">
              {formatNumber(counts.total)}
            </p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="m-0 text-xs font-medium text-muted">
              {t("ingestionKpiWithRejects")}
            </p>
            <p className="mt-1 mb-0 text-2xl font-bold text-ink">
              {formatNumber(counts.withRejects)}
            </p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="m-0 text-xs font-medium text-muted">
              {t("ingestionKpiFileRejected")}
            </p>
            <p className="mt-1 mb-0 text-2xl font-bold text-ink">
              {formatNumber(counts.fileRejected)}
            </p>
          </div>
        </div>
      )}

      {items.length > 0 && (
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label={t("ingestionColOutcome")}
        >
          {FILTER_OPTIONS.map((option) => {
            const active = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(option.value)}
                className={`min-h-10 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  active
                    ? "border-brand bg-brand text-on-brand"
                    : "border-line bg-surface text-muted hover:bg-tint hover:text-ink"
                }`}
              >
                {t(option.labelKey)}
              </button>
            );
          })}
        </div>
      )}

      {loading && items.length === 0 ? (
        <div
          className="space-y-3"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="h-20 animate-pulse rounded-xl border border-line bg-surface"
            />
          ))}
        </div>
      ) : errorKey && items.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-6 text-center">
          <div
            className={`${noticeError} mx-auto max-w-lg text-left`}
            role="alert"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                size={18}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-danger"
              />
              <span>{t(errorKey)}</span>
            </div>
          </div>
          <button
            type="button"
            className={btn}
            onClick={() => void loadPage(null, false)}
          >
            {t("retry")}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface px-6 py-12 text-center">
          <FileSpreadsheet
            size={36}
            aria-hidden="true"
            className="mx-auto text-muted"
          />
          <h2 className="mt-4 mb-1 text-lg font-semibold text-ink">
            {t("ingestionEmptyTitle")}
          </h2>
          <p className="mx-auto m-0 max-w-md text-sm text-muted">
            {t("ingestionEmptyText")}
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface px-6 py-10 text-center">
          <FileWarning
            size={32}
            aria-hidden="true"
            className="mx-auto text-muted"
          />
          <h2 className="mt-3 mb-1 text-base font-semibold text-ink">
            {t("ingestionFilteredEmptyTitle")}
          </h2>
          <p className="mx-auto m-0 max-w-md text-sm text-muted">
            {t("ingestionFilteredEmptyText")}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              className={btnOutline}
              onClick={() => setFilter("all")}
            >
              {t("ingestionClearFilter")}
            </button>
            {hasMore && nextCursor && (
              <button
                type="button"
                className={btn}
                disabled={loadingMore}
                onClick={() => void loadPage(nextCursor, true)}
              >
                {loadingMore
                  ? t("ingestionLoadingMore")
                  : t("ingestionLoadMore")}
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-line bg-surface md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs font-semibold text-muted uppercase">
                  <th className="px-4 py-3">{t("ingestionColFile")}</th>
                  <th className="px-4 py-3">{t("ingestionColOutcome")}</th>
                  <th className="px-4 py-3 text-right">
                    {t("ingestionColProcessed")}
                  </th>
                  <th className="px-4 py-3 text-right">
                    {t("ingestionColRejected")}
                  </th>
                  <th className="px-4 py-3">{t("ingestionColCompleted")}</th>
                  <th className="px-4 py-3 text-right">
                    {t("ingestionColArtifact")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((report) => {
                  const category = classifyIngestionOutcome(report);
                  const fileName = extractSourceFileName(report.sourceFileKey);
                  const link = artifactLinks[report.id];
                  const expired = link
                    ? isArtifactUrlExpired(link.expiresAt)
                    : false;
                  const busy = downloadingJobId === report.id;

                  return (
                    <tr
                      key={report.id}
                      className="border-b border-line last:border-b-0 hover:bg-tint/40"
                    >
                      <td className="max-w-[260px] px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => onSelectReport?.(report)}
                          className="block max-w-full truncate border-0 bg-transparent p-0 text-left font-semibold text-ink hover:text-brand hover:underline"
                          title={report.sourceFileKey}
                        >
                          {fileName}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={outcomeBadgeClass(category)}>
                          {t(outcomeLabelKey(category))}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-ink">
                        {formatNumber(report.processedRowCount)}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-ink">
                        {formatNumber(report.rejectedRowCount)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-muted">
                        {formatDateTime(report.completedAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        {report.artifactAvailable && onDownloadArtifact ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onDownloadArtifact(report)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-tint disabled:cursor-wait disabled:opacity-60"
                          >
                            <Download size={14} aria-hidden="true" />
                            {busy
                              ? t("ingestionGeneratingLink")
                              : expired
                                ? t("ingestionGetFreshLink")
                                : t("ingestionDownload")}
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-muted">
                            <CheckCircle2 size={14} aria-hidden="true" />
                            {t("ingestionNoArtifact")}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="m-0 flex list-none flex-col gap-3 p-0 md:hidden">
            {filteredItems.map((report) => {
              const category = classifyIngestionOutcome(report);
              const fileName = extractSourceFileName(report.sourceFileKey);
              const link = artifactLinks[report.id];
              const expired = link
                ? isArtifactUrlExpired(link.expiresAt)
                : false;
              const busy = downloadingJobId === report.id;

              return (
                <li
                  key={report.id}
                  className="rounded-xl border border-line bg-surface p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectReport?.(report)}
                      className="min-w-0 flex-1 border-0 bg-transparent p-0 text-left font-semibold wrap-anywhere text-ink hover:text-brand hover:underline"
                    >
                      {fileName}
                    </button>
                    <span className={`${outcomeBadgeClass(category)} shrink-0`}>
                      {t(outcomeLabelKey(category))}
                    </span>
                  </div>
                  <dl className="mt-3 mb-0 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-muted">
                    <div>
                      <dt className="inline">{t("ingestionColProcessed")}: </dt>
                      <dd className="inline font-semibold text-ink">
                        {formatNumber(report.processedRowCount)}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline">{t("ingestionColRejected")}: </dt>
                      <dd className="inline font-semibold text-ink">
                        {formatNumber(report.rejectedRowCount)}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="inline">{t("ingestionColCompleted")}: </dt>
                      <dd className="inline text-ink">
                        {formatDateTime(report.completedAt)}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                    <button
                      type="button"
                      onClick={() => onSelectReport?.(report)}
                      className="min-h-9 border-0 bg-transparent p-0 text-xs font-semibold text-brand underline underline-offset-2"
                    >
                      {t("ingestionViewDetails")}
                    </button>
                    {report.artifactAvailable && onDownloadArtifact ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onDownloadArtifact(report)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-tint disabled:cursor-wait disabled:opacity-60"
                      >
                        <Download size={14} aria-hidden="true" />
                        {busy
                          ? t("ingestionGeneratingLink")
                          : expired
                            ? t("ingestionGetFreshLink")
                            : t("ingestionDownload")}
                      </button>
                    ) : (
                      <span className="text-xs text-muted">
                        {t("ingestionNoArtifact")}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {hasMore && nextCursor && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                className={btnOutline}
                disabled={loadingMore}
                onClick={() => void loadPage(nextCursor, true)}
              >
                {loadingMore
                  ? t("ingestionLoadingMore")
                  : t("ingestionLoadMore")}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
