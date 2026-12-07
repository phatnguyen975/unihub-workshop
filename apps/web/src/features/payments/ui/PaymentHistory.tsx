import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useLocale } from "@/shared/ui/useLocale";
import {
  formatPaymentDateTime,
  formatPaymentMoney,
  mergePayments,
  parsePaymentFilterStatus,
  paymentStatusCopyKey,
  type PaymentFilterStatus,
  type PaymentRecord,
} from "../model/payment";
import { paymentViewCache } from "../model/paymentCache";
import type { PaymentService } from "../services/contract";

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

function statusClass(status: PaymentRecord["status"]): string {
  switch (status) {
    case "COMPLETED":
      return "wallet-status wallet-status-confirmed";
    case "PENDING":
      return "wallet-status wallet-status-pending";
    case "FAILED":
      return "wallet-status wallet-status-failed";
    case "REFUNDED":
      return "wallet-status wallet-status-refunded";
  }
}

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
    <section className="wallet-page" aria-live="polite">
      <div className="wallet-header">
        <div className="payment-header-top">
          <h1 id="page-title" tabIndex={-1}>
            {t("paymentHistoryTitle")}
          </h1>
          <Link className="payment-context-link" to="/tickets">
            {t("paymentGoToTickets")} →
          </Link>
        </div>
        <p className="wallet-subtitle">{t("paymentHistorySubtitle")}</p>
      </div>

      <div
        className="payment-filter-bar"
        role="group"
        aria-label={t("paymentFilterLabel")}
      >
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className="payment-filter-chip"
            aria-pressed={statusFilter === opt.value}
            onClick={() => handleFilterChange(opt.value)}
          >
            {t(opt.labelKey)}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="wallet-state-panel">
          <p>{t("paymentLoading")}</p>
        </div>
      ) : errorKind ? (
        <div className="wallet-state-panel">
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
            className="btn"
            onClick={() => void loadPage(statusFilter, null, false)}
          >
            {t("paymentRetry")}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="wallet-state-panel">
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
            <div className="actions">
              <Link className="btn" to="/workshops">
                {t("paymentDiscoverWorkshops")}
              </Link>
              <Link className="btn secondary" to="/tickets">
                {t("paymentGoToTickets")}
              </Link>
            </div>
          ) : (
            <button
              type="button"
              className="btn"
              onClick={() => handleFilterChange("ALL")}
            >
              {t("paymentShowAll")}
            </button>
          )}
        </div>
      ) : (
        <>
          <ul className="wallet-list">
            {items.map((item) => (
              <li key={item.paymentId} className="wallet-card">
                <Link
                  className="wallet-card-link"
                  to={`/payments/${encodeURIComponent(item.paymentId)}`}
                >
                  <div className="wallet-card-copy">
                    <h2 className="wallet-card-title">{item.workshopTitle}</h2>
                    <div className="payment-card-meta-row">
                      <span>
                        {t("paymentProviderRef")}:{" "}
                        {item.providerReferenceMasked}
                      </span>
                      <span>
                        {t("paymentStatusOccurredLabel")}:{" "}
                        {formatPaymentDateTime(item.statusOccurredAt, locale)}
                      </span>
                      <span>
                        {t("paymentCreatedLabel")}:{" "}
                        {formatPaymentDateTime(item.createdAt, locale)}
                      </span>
                    </div>
                  </div>
                  <div className="wallet-card-side">
                    <span className="payment-amount">
                      {formatPaymentMoney(item.amount, item.currency, locale)}
                    </span>
                    <span className={statusClass(item.status)}>
                      {t(paymentStatusCopyKey(item.status))}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {hasMore && (
            <div className="wallet-load-more">
              {continuationError && (
                <p className="wallet-continuation-error" role="alert">
                  {t("paymentContinuationError")}
                </p>
              )}
              <button
                type="button"
                className="btn secondary"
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
