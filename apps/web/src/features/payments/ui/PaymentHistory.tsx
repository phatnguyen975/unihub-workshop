import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useLocale } from "@/shared/ui/useLocale";
import {
  mergePayments,
  parsePaymentFilterStatus,
  paymentStatusCopyKey,
  type PaymentFilterStatus,
  type PaymentRecord,
} from "../model/payment";
import { formatCurrency, formatDateTime } from "@/shared/lib/format";
import { paymentViewCache } from "../model/paymentCache";
import type { PaymentService } from "../services/contract";
import {
  btn,
  btnSecondary,
  paymentStatusTone,
  walletCard,
  walletCardLink,
  walletPage,
  walletStatePanel,
} from "@/shared/ui/styles";

export interface PaymentHistoryProps {
  studentId: string;
  service: PaymentService;
  onSessionExpired?: () => void;
}

const FILTER_OPTIONS: readonly {
  value: PaymentFilterStatus;
  labelKey: string;
}[] = [
  { value: "ALL", labelKey: "paymentFilterAll" },
  { value: "PENDING", labelKey: "paymentStatusPending" },
  { value: "COMPLETED", labelKey: "paymentStatusCompleted" },
  { value: "FAILED", labelKey: "paymentStatusFailed" },
  { value: "REFUNDED", labelKey: "paymentStatusRefunded" },
];

type LoadErrorKind = "error" | "rate-limited" | "offline" | null;

export function PaymentHistory({
  studentId,
  service,
  onSessionExpired,
}: PaymentHistoryProps) {
  const { t, locale } = useLocale();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlStatus = parsePaymentFilterStatus(searchParams.get("status"));
  const cached = paymentViewCache.get(studentId);
  const canReuseCache =
    Boolean(cached?.loaded) && cached?.statusFilter === urlStatus;

  const [statusFilter, setStatusFilter] =
    useState<PaymentFilterStatus>(urlStatus);
  const [items, setItems] = useState<PaymentRecord[]>(
    canReuseCache && cached ? cached.items : [],
  );
  const [nextCursor, setNextCursor] = useState<string | null>(
    canReuseCache && cached ? cached.nextCursor : null,
  );
  const [hasMore, setHasMore] = useState<boolean>(
    canReuseCache && cached ? cached.hasMore : false,
  );
  const [loading, setLoading] = useState<boolean>(!canReuseCache);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [errorKind, setErrorKind] = useState<LoadErrorKind>(null);
  const [continuationError, setContinuationError] = useState<boolean>(false);

  const requestSeqRef = useRef(0);
  const studentRef = useRef(studentId);
  useEffect(() => {
    studentRef.current = studentId;
  }, [studentId]);

  const loadPage = useCallback(
    async (
      filter: PaymentFilterStatus,
      cursor: string | null,
      append: boolean,
      showLoading = true,
    ) => {
      const seq = ++requestSeqRef.current;
      if (append) {
        setLoadingMore(true);
        setContinuationError(false);
      } else if (showLoading) {
        setLoading(true);
        setErrorKind(null);
        setContinuationError(false);
      }

      const result = await service.listMyPayments(studentId, {
        status: filter === "ALL" ? undefined : filter,
        cursor,
      });

      if (seq !== requestSeqRef.current || studentRef.current !== studentId) {
        return;
      }

      setLoading(false);
      setLoadingMore(false);

      if (result.ok) {
        setItems((prev) => {
          const nextItems = append
            ? mergePayments(prev, result.items)
            : result.items;
          paymentViewCache.set(studentId, {
            statusFilter: filter,
            items: nextItems,
            nextCursor: result.nextCursor,
            hasMore: result.hasMore,
            loaded: true,
          });
          return nextItems;
        });
        setNextCursor(result.nextCursor);
        setHasMore(result.hasMore);
        setErrorKind(null);
        return;
      }

      if (result.kind === "unauthorized") {
        onSessionExpired?.();
        return;
      }

      if (append) {
        setContinuationError(true);
      } else if (result.kind === "offline") {
        setErrorKind("offline");
      } else if (result.kind === "rate-limited") {
        setErrorKind("rate-limited");
      } else {
        setErrorKind("error");
      }
    },
    [onSessionExpired, service, studentId],
  );

  useEffect(() => {
    if (canReuseCache) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadPage(urlStatus, null, false, false);
    });
    return () => {
      active = false;
    };
  }, [canReuseCache, loadPage, urlStatus]);

  useEffect(() => {
    const onScenarioUpdate = () => {
      paymentViewCache.clear();
      void loadPage(statusFilter, null, false);
    };
    window.addEventListener(
      "unihub:payment-scenario-updated",
      onScenarioUpdate,
    );
    return () =>
      window.removeEventListener(
        "unihub:payment-scenario-updated",
        onScenarioUpdate,
      );
  }, [loadPage, statusFilter]);

  const handleFilterChange = (nextFilter: PaymentFilterStatus) => {
    setStatusFilter(nextFilter);
    setItems([]);
    setNextCursor(null);
    setHasMore(false);
    if (nextFilter === "ALL") {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ status: nextFilter }, { replace: true });
    }
    void loadPage(nextFilter, null, false);
  };

  return (
    <section className={walletPage} aria-live="polite">
      <div className="wallet-header">
        <div className="payment-header-top flex flex-wrap items-center justify-between gap-3">
          <h1
            id="page-title"
            tabIndex={-1}
            className="m-0 text-2xl leading-tight"
          >
            {t("paymentHistoryTitle")}
          </h1>
          <Link
            className="payment-context-link inline-flex min-h-11 items-center gap-1.5 text-[0.92rem] font-[650]"
            to="/tickets"
          >
            {t("paymentGoToTickets")} →
          </Link>
        </div>
        <p className="wallet-subtitle mt-1.5 mb-0 text-[0.95rem] text-muted">
          {t("paymentHistorySubtitle")}
        </p>
      </div>

      <div
        className="payment-filter-bar flex flex-wrap gap-2 pb-1"
        role="group"
        aria-label={t("paymentFilterLabel")}
      >
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className="payment-filter-chip min-h-10 rounded-full border border-line bg-surface px-[0.85rem] py-[0.4rem] text-[0.88rem] font-[650] text-muted transition-[border-color,background-color,color] duration-150 hover:border-brand hover:text-brand aria-pressed:border-brand aria-pressed:bg-tint aria-pressed:text-brand"
            aria-pressed={statusFilter === opt.value}
            onClick={() => handleFilterChange(opt.value)}
          >
            {t(opt.labelKey)}
          </button>
        ))}
      </div>

      {loading ? (
        <div className={walletStatePanel}>
          <p>{t("paymentLoading")}</p>
        </div>
      ) : errorKind ? (
        <div className={walletStatePanel}>
          <h2>
            {t(
              errorKind === "offline"
                ? "paymentOfflineTitle"
                : errorKind === "rate-limited"
                  ? "paymentRateLimitTitle"
                  : "paymentErrorTitle",
            )}
          </h2>
          <p>
            {t(
              errorKind === "offline"
                ? "paymentOfflineText"
                : errorKind === "rate-limited"
                  ? "paymentRateLimitText"
                  : "paymentErrorText",
            )}
          </p>
          <button
            type="button"
            className={btn}
            onClick={() => void loadPage(statusFilter, null, false)}
          >
            {t("paymentRetry")}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className={walletStatePanel}>
          <h2>
            {t(
              statusFilter === "ALL"
                ? "paymentEmptyAllTitle"
                : "paymentEmptyFilteredTitle",
            )}
          </h2>
          <p>
            {t(
              statusFilter === "ALL"
                ? "paymentEmptyAllText"
                : "paymentEmptyFilteredText",
            )}
          </p>
          {statusFilter === "ALL" ? (
            <div className="mt-7 flex flex-wrap gap-3">
              <Link className={btn} to="/workshops">
                {t("paymentDiscoverWorkshops")}
              </Link>
              <Link className={btnSecondary} to="/tickets">
                {t("paymentGoToTickets")}
              </Link>
            </div>
          ) : (
            <button
              type="button"
              className={btn}
              onClick={() => handleFilterChange("ALL")}
            >
              {t("paymentShowAll")}
            </button>
          )}
        </div>
      ) : (
        <>
          <ul className="wallet-list m-0 flex list-none flex-col gap-[0.85rem] p-0">
            {items.map((item) => (
              <li key={item.paymentId} className={walletCard}>
                <Link
                  className={walletCardLink}
                  to={`/payments/${encodeURIComponent(item.paymentId)}`}
                >
                  <div className="wallet-card-copy min-w-0">
                    <h2 className="wallet-card-title m-0 wrap-anywhere text-[1.08rem] leading-[1.35]">
                      {item.workshopTitle}
                    </h2>
                    <div className="payment-card-meta-row flex flex-wrap gap-x-4 gap-y-[0.35rem] text-[0.86rem] text-muted">
                      <span>
                        {t("paymentProviderRef")}:{" "}
                        {item.providerReferenceMasked}
                      </span>
                      <span>
                        {t("paymentStatusOccurredLabel")}:{" "}
                        {formatDateTime(item.statusOccurredAt, locale)}
                      </span>
                      <span>
                        {t("paymentCreatedLabel")}:{" "}
                        {formatDateTime(item.createdAt, locale)}
                      </span>
                    </div>
                  </div>
                  <div className="wallet-card-side flex flex-col items-start gap-[0.35rem] min-[640px]:items-end min-[640px]:text-right">
                    <span className="payment-amount text-[1.08rem] font-[750] tabular-nums">
                      {formatCurrency(item.amount, item.currency, locale)}
                    </span>
                    <span className={paymentStatusTone(item.status)}>
                      {t(paymentStatusCopyKey(item.status))}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {hasMore && (
            <div className="wallet-load-more flex flex-col items-center gap-2 pt-2">
              {continuationError && (
                <p
                  className="wallet-continuation-error m-0 text-[0.9rem] text-[#b91c1c] dark:text-[#fecaca]"
                  role="alert"
                >
                  {t("paymentContinuationError")}
                </p>
              )}
              <button
                type="button"
                className={btnSecondary}
                disabled={loadingMore}
                onClick={() => void loadPage(statusFilter, nextCursor, true)}
              >
                {t(
                  loadingMore
                    ? "paymentLoadingMore"
                    : continuationError
                      ? "paymentRetry"
                      : "paymentLoadMore",
                )}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
