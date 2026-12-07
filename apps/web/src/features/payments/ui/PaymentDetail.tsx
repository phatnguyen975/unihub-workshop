import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";
import {
  formatPaymentDateTime,
  formatPaymentMoney,
  isPaymentId,
  paymentStatusCopyKey,
  paymentStatusExplanationKey,
  type LinkedRegistrationStatus,
  type PaymentRecord,
} from "../model/payment";
import type { PaymentService } from "../services/contract";
import { paymentViewCache } from "../model/paymentCache";

export interface PaymentDetailProps {
  studentId: string;
  paymentId: string;
  service: PaymentService;
  onSessionExpired?: () => void;
}

type DetailState =
  | { kind: "loading" }
  | { kind: "ok"; payment: PaymentRecord }
  | { kind: "unavailable" }
  | { kind: "error" }
  | { kind: "rate-limited" }
  | { kind: "offline" };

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

function registrationStatusKey(status: LinkedRegistrationStatus): string {
  switch (status) {
    case "PENDING":
      return "paymentRegStatusPending";
    case "CONFIRMED":
      return "paymentRegStatusConfirmed";
    case "CANCELED":
      return "paymentRegStatusCanceled";
    case "FAILED":
      return "paymentRegStatusFailed";
  }
}

export function PaymentDetail({
  studentId,
  paymentId,
  service,
  onSessionExpired,
}: PaymentDetailProps) {
  const { t, locale } = useLocale();
  const [state, setState] = useState<DetailState>(() =>
    isPaymentId(paymentId) ? { kind: "loading" } : { kind: "unavailable" },
  );
  const requestSeqRef = useRef(0);
  const studentRef = useRef(studentId);
  useEffect(() => {
    studentRef.current = studentId;
  }, [studentId]);

  const loadDetail = useCallback(
    async (showLoading = false) => {
      if (!isPaymentId(paymentId)) {
        setState({ kind: "unavailable" });
        return;
      }

      const seq = ++requestSeqRef.current;
      if (showLoading) {
        setState({ kind: "loading" });
      }

      const result = await service.getPaymentDetail(studentId, paymentId);

      if (seq !== requestSeqRef.current || studentRef.current !== studentId) {
        return;
      }

      if (result.ok) {
        setState({ kind: "ok", payment: result.payment });
        return;
      }

      if (result.kind === "unauthorized") {
        onSessionExpired?.();
        return;
      }

      if (result.kind === "invalid-id" || result.kind === "not-found") {
        setState({ kind: "unavailable" });
      } else if (result.kind === "offline") {
        setState({ kind: "offline" });
      } else if (result.kind === "rate-limited") {
        setState({ kind: "rate-limited" });
      } else {
        setState({ kind: "error" });
      }
    },
    [onSessionExpired, paymentId, service, studentId],
  );

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadDetail(false);
    });
    return () => {
      active = false;
    };
  }, [loadDetail]);

  const cachedFilter = paymentViewCache.get(studentId)?.statusFilter;
  const backToPaymentsUrl =
    cachedFilter && cachedFilter !== "ALL"
      ? `/payments?status=${encodeURIComponent(cachedFilter)}`
      : "/payments";

  return (
    <section className="wallet-page" aria-live="polite">
      <Link className="payment-context-link" to={backToPaymentsUrl}>
        <ArrowLeft size={16} aria-hidden="true" />
        {t("paymentBackToList")}
      </Link>

      {state.kind === "loading" ? (
        <div className="wallet-state-panel">
          <p>{t("paymentLoadingDetail")}</p>
        </div>
      ) : state.kind === "unavailable" ? (
        <div className="wallet-state-panel">
          <h1 id="page-title" tabIndex={-1}>
            {t("paymentUnavailableTitle")}
          </h1>
          <p>{t("paymentUnavailableText")}</p>
          <Link className="btn" to="/payments">
            {t("paymentBackToList")}
          </Link>
        </div>
      ) : state.kind === "error" ||
        state.kind === "rate-limited" ||
        state.kind === "offline" ? (
        <div className="wallet-state-panel">
          <h1 id="page-title" tabIndex={-1}>
            {t(
              state.kind === "offline"
                ? "paymentOfflineTitle"
                : state.kind === "rate-limited"
                  ? "paymentRateLimitTitle"
                  : "paymentErrorTitle",
            )}
          </h1>
          <p>
            {t(
              state.kind === "offline"
                ? "paymentOfflineText"
                : state.kind === "rate-limited"
                  ? "paymentRateLimitText"
                  : "paymentErrorText",
            )}
          </p>
          <button
            type="button"
            className="btn"
            onClick={() => void loadDetail(true)}
          >
            {t("paymentRetry")}
          </button>
        </div>
      ) : (
        <>
          <div className="wallet-header">
            <h1 id="page-title" tabIndex={-1}>
              {t("paymentDetailTitle")}
            </h1>
          </div>
          <article className="wallet-detail-card">
            <div className="payment-detail-header">
              <div>
                <h2 className="wallet-card-title">
                  {state.payment.workshopTitle}
                </h2>
                <p className="wallet-subtitle">
                  {formatPaymentMoney(
                    state.payment.amount,
                    state.payment.currency,
                    locale,
                  )}
                </p>
              </div>
              <span className={statusClass(state.payment.status)}>
                {t(paymentStatusCopyKey(state.payment.status))}
              </span>
            </div>

            <p className="payment-detail-explanation">
              {t(paymentStatusExplanationKey(state.payment.status))}
            </p>

            <dl className="payment-detail-grid">
              <div className="payment-detail-item">
                <dt>{t("paymentIdLabel")}</dt>
                <dd>{state.payment.paymentId}</dd>
              </div>
              <div className="payment-detail-item">
                <dt>{t("paymentProviderRef")}</dt>
                <dd>{state.payment.providerReferenceMasked}</dd>
              </div>
              <div className="payment-detail-item">
                <dt>{t("paymentRegistrationStatusLabel")}</dt>
                <dd>
                  {t(registrationStatusKey(state.payment.registration.status))}
                </dd>
              </div>
              <div className="payment-detail-item">
                <dt>{t("paymentStatusOccurredLabel")}</dt>
                <dd>
                  {formatPaymentDateTime(
                    state.payment.statusOccurredAt,
                    locale,
                  )}
                </dd>
              </div>
              <div className="payment-detail-item">
                <dt>{t("paymentCreatedLabel")}</dt>
                <dd>
                  {formatPaymentDateTime(state.payment.createdAt, locale)}
                </dd>
              </div>
              <div className="payment-detail-item">
                <dt>{t("paymentUpdatedLabel")}</dt>
                <dd>
                  {formatPaymentDateTime(state.payment.updatedAt, locale)}
                </dd>
              </div>
            </dl>

            <div className="payment-detail-actions">
              <Link
                className="btn"
                to={`/tickets/${encodeURIComponent(state.payment.registration.id)}`}
              >
                {t("paymentViewRegistration")}
              </Link>
              {state.payment.workshopSlug && (
                <Link
                  className="btn secondary"
                  to={`/workshops/${encodeURIComponent(state.payment.workshopSlug)}`}
                >
                  {t("paymentViewWorkshop")}
                </Link>
              )}
            </div>
          </article>
        </>
      )}
    </section>
  );
}
