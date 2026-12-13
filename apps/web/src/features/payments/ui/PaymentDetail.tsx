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
import { btn, btnSecondary, paymentStatusTone } from "@/shared/ui/styles";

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
    <section
      className="wallet-page mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 md:gap-5 md:px-8 md:py-6"
      aria-live="polite"
    >
      <Link
        className="payment-context-link inline-flex min-h-11 items-center gap-1.5 text-[0.92rem] font-[650]"
        to={backToPaymentsUrl}
      >
        <ArrowLeft size={16} aria-hidden="true" />
        {t("paymentBackToList")}
      </Link>

      {state.kind === "loading" ? (
        <div className="wallet-state-panel flex flex-col items-center gap-[0.65rem] rounded-[0.9rem] border border-line bg-surface px-5 py-6 text-center [&_h3]:m-0 [&_h3]:max-w-xl [&_p]:m-0 [&_p]:max-w-xl">
          <p>{t("paymentLoadingDetail")}</p>
        </div>
      ) : state.kind === "unavailable" ? (
        <div className="wallet-state-panel flex flex-col items-center gap-[0.65rem] rounded-[0.9rem] border border-line bg-surface px-5 py-6 text-center [&_h3]:m-0 [&_h3]:max-w-xl [&_p]:m-0 [&_p]:max-w-xl">
          <h1 id="page-title" tabIndex={-1}>
            {t("paymentUnavailableTitle")}
          </h1>
          <p>{t("paymentUnavailableText")}</p>
          <Link className={btn} to="/payments">
            {t("paymentBackToList")}
          </Link>
        </div>
      ) : state.kind === "error" ||
        state.kind === "rate-limited" ||
        state.kind === "offline" ? (
        <div className="wallet-state-panel flex flex-col items-center gap-[0.65rem] rounded-[0.9rem] border border-line bg-surface px-5 py-6 text-center [&_h3]:m-0 [&_h3]:max-w-xl [&_p]:m-0 [&_p]:max-w-xl">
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
            className={btn}
            onClick={() => void loadDetail(true)}
          >
            {t("paymentRetry")}
          </button>
        </div>
      ) : (
        <>
          <div className="wallet-header">
            <h1
              id="page-title"
              tabIndex={-1}
              className="m-0 text-2xl leading-tight"
            >
              {t("paymentDetailTitle")}
            </h1>
          </div>
          <article className="wallet-detail-card flex flex-col gap-4 rounded-[0.9rem] border border-line bg-surface p-5">
            <div className="payment-detail-header flex flex-wrap items-start justify-between gap-[0.75rem_1rem] border-b border-line pb-[0.9rem]">
              <div>
                <h2 className="wallet-card-title m-0 wrap-anywhere text-[1.08rem] leading-[1.35]">
                  {state.payment.workshopTitle}
                </h2>
                <p className="wallet-subtitle mt-1.5 mb-0 text-[0.95rem] text-muted">
                  {formatPaymentMoney(
                    state.payment.amount,
                    state.payment.currency,
                    locale,
                  )}
                </p>
              </div>
              <span className={paymentStatusTone(state.payment.status)}>
                {t(paymentStatusCopyKey(state.payment.status))}
              </span>
            </div>

            <p className="payment-detail-explanation rounded-[10px] border border-line bg-canvas px-4 py-[0.85rem] text-[0.94rem]">
              {t(paymentStatusExplanationKey(state.payment.status))}
            </p>

            <dl className="payment-detail-grid m-0 grid grid-cols-1 gap-[0.85rem_1.5rem] min-[640px]:grid-cols-2">
              <div className="payment-detail-item flex flex-col gap-[0.2rem]">
                <dt className="text-[0.82rem] font-semibold text-muted">
                  {t("paymentIdLabel")}
                </dt>
                <dd className="m-0 wrap-anywhere font-[650]">
                  {state.payment.paymentId}
                </dd>
              </div>
              <div className="payment-detail-item flex flex-col gap-[0.2rem]">
                <dt className="text-[0.82rem] font-semibold text-muted">
                  {t("paymentProviderRef")}
                </dt>
                <dd className="m-0 wrap-anywhere font-[650]">
                  {state.payment.providerReferenceMasked}
                </dd>
              </div>
              <div className="payment-detail-item flex flex-col gap-[0.2rem]">
                <dt className="text-[0.82rem] font-semibold text-muted">
                  {t("paymentRegistrationStatusLabel")}
                </dt>
                <dd className="m-0 wrap-anywhere font-[650]">
                  {t(registrationStatusKey(state.payment.registration.status))}
                </dd>
              </div>
              <div className="payment-detail-item flex flex-col gap-[0.2rem]">
                <dt className="text-[0.82rem] font-semibold text-muted">
                  {t("paymentStatusOccurredLabel")}
                </dt>
                <dd className="m-0 wrap-anywhere font-[650]">
                  {formatPaymentDateTime(
                    state.payment.statusOccurredAt,
                    locale,
                  )}
                </dd>
              </div>
              <div className="payment-detail-item flex flex-col gap-[0.2rem]">
                <dt className="text-[0.82rem] font-semibold text-muted">
                  {t("paymentCreatedLabel")}
                </dt>
                <dd className="m-0 wrap-anywhere font-[650]">
                  {formatPaymentDateTime(state.payment.createdAt, locale)}
                </dd>
              </div>
              <div className="payment-detail-item flex flex-col gap-[0.2rem]">
                <dt className="text-[0.82rem] font-semibold text-muted">
                  {t("paymentUpdatedLabel")}
                </dt>
                <dd className="m-0 wrap-anywhere font-[650]">
                  {formatPaymentDateTime(state.payment.updatedAt, locale)}
                </dd>
              </div>
            </dl>

            <div className="payment-detail-actions flex flex-wrap gap-3 border-t border-line pt-[0.4rem]">
              <Link
                className={btn}
                to={`/tickets/${encodeURIComponent(state.payment.registration.id)}`}
              >
                {t("paymentViewRegistration")}
              </Link>
              {state.payment.workshopSlug && (
                <Link
                  className={btnSecondary}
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
