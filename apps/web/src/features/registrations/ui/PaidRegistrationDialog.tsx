import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { CloseButton } from "@/shared/ui/CloseButton";
import {
  getStripePromise,
  getStripePublishableKey,
} from "./stripeClient";
import { useLocale } from "@/shared/ui/useLocale";
import { formatCurrency, formatDateTime } from "@/shared/lib/format";
import {
  createIdempotencyKey,
  type PaidReservation,
  type PaidReservationResult,
  type PaymentAttemptResult,
} from "../model/paidRegistration";
import type { RegistrationDetail } from "../model/wallet";
import type { WalletService } from "../services/contract";
import { PaidProgressIndicator, type PaidStep } from "./PaidProgressIndicator";
import {
  btn,
  btnSecondary,
  dialog as dialogClass,
  dialogActions,
  noticeErrorFlat,
  noticeFlat,
  noticeSuccessFlat,
} from "@/shared/ui/styles";

export interface PaidRegistrationWorkshopInfo {
  workshopId: string;
  slug: string;
  title: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  location: string;
  price: number;
  currency: string;
  seats: number;
}

export interface PaidRegistrationDialogProps {
  open: boolean;
  studentId: string;
  workshop: PaidRegistrationWorkshopInfo;
  service: WalletService;
  resumeRegistration?: RegistrationDetail | null;
  onClose: () => void;
  onConfirmed: (
    registration: RegistrationDetail,
    advisorySeatsRemaining: number,
  ) => void;
  onSeatsChanged: (seats: number) => void;
  onSessionExpired: () => void;
}

type Stage =
  | "reserve"
  | "pay"
  | "processing"
  | "timeout"
  | "failed"
  | "expired"
  | "confirmed";

type Busy = null | "reserve" | "pay" | "check";

const TRANSIENT_RESERVE_ERRORS = new Set([
  "in-flight",
  "rate-limited",
  "unavailable",
  "offline",
]);

function reservationFrom(
  registration: RegistrationDetail,
  currency: string,
  fallbackPrice: number,
): PaidReservation {
  return {
    registrationId: registration.id,
    workshopId: registration.workshopId,
    workshopSlug: registration.slug ?? "",
    status: "PENDING",
    priceAtRegistration: registration.priceAtRegistration ?? fallbackPrice,
    currency: registration.currency ?? currency,
    createdAt: registration.createdAt,
    paymentHandle: "",
  };
}

function progressStep(stage: Stage): PaidStep {
  if (stage === "confirmed") return "ticket";
  if (stage === "reserve") return "reserve";
  return "pay";
}

export function PaidRegistrationDialog({
  open,
  studentId,
  workshop,
  service,
  resumeRegistration,
  onClose,
  onConfirmed,
  onSeatsChanged,
  onSessionExpired,
}: PaidRegistrationDialogProps) {
  const { locale, t } = useLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const inFlightRef = useRef(false);

  const stripePublishableKey = getStripePublishableKey();
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    createIdempotencyKey(),
  );
  const [stage, setStage] = useState<Stage>(() => {
    if (!resumeRegistration) return "reserve";
    return stripePublishableKey ? "processing" : "pay";
  });
  const [reservation, setReservation] = useState<PaidReservation | null>(() =>
    resumeRegistration
      ? reservationFrom(resumeRegistration, workshop.currency, workshop.price)
      : null,
  );
  const [reserveError, setReserveError] =
    useState<PaidReservationResult | null>(null);
  const [payError, setPayError] = useState<PaymentAttemptResult | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [seats, setSeats] = useState(
    Math.max(0, workshop.seats - (resumeRegistration ? 1 : 0)),
  );
  const [confirmation, setConfirmation] = useState<{
    registration: RegistrationDetail;
    seats: number;
  } | null>(null);

  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return;
    if (open) {
      if (!node.open) {
        if (typeof node.showModal === "function") {
          node.showModal();
        } else {
          node.setAttribute("open", "");
        }
      }
    } else if (node.open) {
      node.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open || busy) return;
    if (stage === "confirmed") {
      headingRef.current?.focus();
    } else {
      primaryRef.current?.focus();
    }
  }, [stage, open, busy]);

  const amount = formatCurrency(
    reservation ? reservation.priceAtRegistration : workshop.price,
    reservation ? reservation.currency : workshop.currency,
    locale,
  );

  const start = formatDateTime(workshop.startsAt, locale, workshop.timezone);
  const end = formatDateTime(workshop.endsAt, locale, workshop.timezone);

  const seatsCopy = t("paidSeatsValue").replace("{count}", String(seats));

  const useStripeElements = Boolean(
    stripePublishableKey && stage === "pay" && reservation?.paymentHandle,
  );

  const reconcileAfterStripe = async (stripeError?: { type?: string }) => {
    if (!reservation || inFlightRef.current) return;
    if (stripeError) {
      if (
        stripeError.type === "card_error" ||
        stripeError.type === "validation_error"
      ) {
        setPayError({ kind: "unavailable" });
      } else {
        setPayError({ kind: "unavailable" });
      }
      return;
    }

    inFlightRef.current = true;
    setBusy("pay");
    setPayError(null);
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const result = await service.getRegistration(
          studentId,
          reservation.registrationId,
        );
        if (result.kind === "session-expired") {
          handleSessionExpired();
          return;
        }
        if (result.kind === "offline") {
          setPayError({ kind: "offline" });
          return;
        }
        if (result.kind !== "ok") {
          setPayError({ kind: "unavailable" });
          return;
        }
        if (result.detail.status === "CONFIRMED") {
          setConfirmation({ registration: result.detail, seats });
          setStage("confirmed");
          onConfirmed(result.detail, seats);
          return;
        }
        if (
          result.detail.status === "FAILED" ||
          result.detail.status === "CANCELED"
        ) {
          setStage("failed");
          applySeats(workshop.seats);
          return;
        }
        if (attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 600));
        }
      }
      setStage("processing");
    } catch {
      setPayError({ kind: "unavailable" });
    } finally {
      inFlightRef.current = false;
      setBusy(null);
    }
  };

  const handleClose = () => {
    if (inFlightRef.current) return;
    onClose();
  };

  const applySeats = (next: number) => {
    setSeats(next);
    onSeatsChanged(next);
  };

  const handleSessionExpired = () => {
    onClose();
    onSessionExpired();
  };

  const reserve = async (key: string) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy("reserve");
    setReserveError(null);
    setStage("reserve");

    try {
      const result = await service.reservePaidWorkshop({
        studentId,
        workshopId: workshop.workshopId,
        workshopSlug: workshop.slug,
        workshopTitle: workshop.title,
        startsAt: workshop.startsAt,
        endsAt: workshop.endsAt,
        timezone: workshop.timezone,
        location: workshop.location,
        price: workshop.price,
        currency: workshop.currency,
        seats,
        idempotencyKey: key,
      });

      if (result.kind === "reserved") {
        setReservation(result.reservation);
        setStage("pay");
        applySeats(Math.max(0, seats - 1));
        return;
      }
      if (result.kind === "session-expired") {
        handleSessionExpired();
        return;
      }
      if (result.kind === "capacity-full") {
        applySeats(0);
      }
      setReserveError(result);
    } catch {
      setReserveError({ kind: "unavailable" });
    } finally {
      inFlightRef.current = false;
      setBusy(null);
    }
  };

  const pay = async () => {
    if (!reservation || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy("pay");
    setPayError(null);

    try {
      const result = await service.payReservation({
        studentId,
        registrationId: reservation.registrationId,
        amount: reservation.priceAtRegistration,
        currency: reservation.currency,
      });

      switch (result.kind) {
        case "confirmed":
          setConfirmation({
            registration: result.registration,
            seats: result.advisorySeatsRemaining,
          });
          setStage("confirmed");
          applySeats(result.advisorySeatsRemaining);
          onConfirmed(result.registration, result.advisorySeatsRemaining);
          break;
        case "pending":
          setStage("processing");
          break;
        case "timed-out":
          setStage("timeout");
          applySeats(workshop.seats);
          break;
        case "failed":
          setStage("failed");
          applySeats(workshop.seats);
          break;
        case "session-expired":
          handleSessionExpired();
          break;
        case "offline":
        case "unavailable":
          setPayError(result);
          break;
      }
    } catch {
      setPayError({ kind: "unavailable" });
    } finally {
      inFlightRef.current = false;
      setBusy(null);
    }
  };

  const checkStatus = async () => {
    if (!reservation || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy("check");
    setStatusError(null);

    try {
      const result = await service.getRegistration(
        studentId,
        reservation.registrationId,
      );

      if (result.kind !== "ok") {
        if (result.kind === "session-expired") {
          handleSessionExpired();
        } else {
          setStatusError(
            result.kind === "offline" ? "paidErrOffline" : "paidErrUnavailable",
          );
        }
        return;
      }

      if (result.detail.status === "CONFIRMED") {
        setConfirmation({ registration: result.detail, seats });
        setStage("confirmed");
        onConfirmed(result.detail, seats);
      } else if (
        result.detail.status === "FAILED" ||
        result.detail.status === "CANCELED"
      ) {
        setStage("expired");
        applySeats(workshop.seats);
      }
    } catch {
      setStatusError("paidErrUnavailable");
    } finally {
      inFlightRef.current = false;
      setBusy(null);
    }
  };

  const tryAgain = () => {
    const key = createIdempotencyKey();
    setIdempotencyKey(key);
    setReservation(null);
    setConfirmation(null);
    setPayError(null);
    setStatusError(null);
    void reserve(key);
  };

  const reserveErrorKey = (error: PaidReservationResult): string => {
    switch (error.kind) {
      case "capacity-full":
        return "paidErrCapacityFull";
      case "already-registered":
        return error.registrationStatus === "PENDING"
          ? "paidErrAlreadyPending"
          : "paidErrAlreadyRegistered";
      case "schedule-overlap":
        return "paidErrScheduleOverlap";
      case "rate-limited":
        return "paidErrRateLimited";
      case "in-flight":
        return "paidErrInFlight";
      case "offline":
        return "paidErrOffline";
      case "not-eligible":
        return "paidErrNotEligible";
      default:
        return "paidErrUnavailable";
    }
  };

  const titleKey =
    stage === "reserve"
      ? "paidReserveTitle"
      : stage === "pay"
        ? "paidPayTitle"
        : stage === "processing"
          ? "paidProcessingTitle"
          : stage === "timeout"
            ? "paidTimeoutTitle"
            : stage === "failed"
              ? "paidFailedTitle"
              : stage === "expired"
                ? "paidExpiredTitle"
                : "paidSuccessTitle";

  const descriptionKey =
    stage === "reserve"
      ? "paidReserveSubtitle"
      : stage === "pay"
        ? "paidPaySubtitle"
        : stage === "processing"
          ? "paidProcessingBody"
          : stage === "timeout"
            ? "paidTimeoutBody"
            : stage === "failed"
              ? "paidFailedBody"
              : stage === "expired"
                ? "paidExpiredBody"
                : "paidSuccessBody";

  const isBusy = busy !== null;
  const existingRegistrationLink =
    reserveError?.kind === "already-registered" &&
    reserveError.registrationStatus === "CONFIRMED"
      ? reserveError.existingRegistrationId
      : null;
  const canRetryReserve =
    reserveError !== null && TRANSIENT_RESERVE_ERRORS.has(reserveError.kind);

  return (
    <dialog
      ref={dialogRef}
      className={dialogClass}
      aria-labelledby="paid-reg-title"
      aria-describedby="paid-reg-desc"
      onCancel={(event) => {
        event.preventDefault();
        handleClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <CloseButton onClick={handleClose} />
      <h2 id="paid-reg-title" ref={headingRef} tabIndex={-1}>
        {t(titleKey)}
      </h2>
      <p id="paid-reg-desc">{t(descriptionKey)}</p>

      <div className="mt-5">
        <PaidProgressIndicator current={progressStep(stage)} />
      </div>

      {stage === "reserve" && (
        <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="font-semibold text-(--muted)">{t("paidTimeLabel")}</dt>
          <dd>
            {start} – {end} · {workshop.timezone}
          </dd>
          <dt className="font-semibold text-(--muted)">
            {t("paidLocationLabel")}
          </dt>
          <dd>{workshop.location}</dd>
          <dt className="font-semibold text-(--muted)">
            {t("paidPriceLabel")}
          </dt>
          <dd>{amount}</dd>
          <dt className="font-semibold text-(--muted)">
            {t("paidSeatsLabel")}
          </dt>
          <dd>{seatsCopy}</dd>
        </dl>
      )}

      {stage === "pay" && reservation && (
        <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="font-semibold text-(--muted)">
            {t("paidReservedRefLabel")}
          </dt>
          <dd className="break-all">
            <code>{reservation.registrationId}</code>
          </dd>
          <dt className="font-semibold text-(--muted)">
            {t("paidAmountLabel")}
          </dt>
          <dd>{amount}</dd>
          <dt className="font-semibold text-(--muted)">
            {t("paidSeatsLabel")}
          </dt>
          <dd>{seatsCopy}</dd>
        </dl>
      )}

      {stage === "pay" && (
        <p className={`${noticeFlat} mt-4`}>{t("paidExpiryNotice")}</p>
      )}

      {useStripeElements && stripePublishableKey && reservation && (
        <div className="mt-4">
          <Elements
            stripe={getStripePromise(stripePublishableKey)}
            options={{ clientSecret: reservation.paymentHandle }}
          >
            <StripeElementsSection
              amountLabel={amount}
              isBusy={isBusy}
              payCta={
                busy === "pay"
                  ? t("paidPaying")
                  : payError
                    ? t("retry")
                    : t("paidPayCta").replace("{amount}", amount)
              }
              closeLabel={t("close")}
              onClose={handleClose}
              onConfirm={reconcileAfterStripe}
              onBusyChange={(next) => setBusy(next ? "pay" : null)}
            />
          </Elements>
        </div>
      )}

      {stage === "processing" && statusError && (
        <p className={`${noticeErrorFlat} mt-4`} role="alert">
          {t(statusError)}
        </p>
      )}

      {stage === "timeout" && statusError && (
        <p className={`${noticeErrorFlat} mt-4`} role="alert">
          {t(statusError)}
        </p>
      )}

      {(stage === "timeout" || stage === "expired" || stage === "failed") && (
        <p className={`${noticeErrorFlat} mt-4`} role="alert">
          {t(
            stage === "timeout"
              ? "paidTimeoutAlert"
              : stage === "expired"
                ? "paidExpiredAlert"
                : "paidFailedAlert",
          )}
        </p>
      )}

      {stage === "confirmed" && confirmation && (
        <div className={`${noticeSuccessFlat} mt-4`} role="status">
          <p>
            <strong>{workshop.title}</strong>
          </p>
          <p>
            {t("paidSuccessRefLabel")}:{" "}
            <code>{confirmation.registration.id}</code>
          </p>
        </div>
      )}

      {stage === "reserve" && reserveError && (
        <div className={`${noticeErrorFlat} mt-4`} role="alert">
          <p>{t(reserveErrorKey(reserveError))}</p>
          {existingRegistrationLink && (
            <p>
              <Link
                to={`/tickets/${existingRegistrationLink}`}
                onClick={onClose}
              >
                {t("paidViewTicket")}
              </Link>
            </p>
          )}
        </div>
      )}

      {stage === "pay" && payError && (
        <p className={`${noticeErrorFlat} mt-4`} role="alert">
          {t(
            payError.kind === "offline"
              ? "paidErrOffline"
              : "paidErrUnavailable",
          )}
        </p>
      )}

      <div className={dialogActions}>
        {stage === "reserve" && (
          <>
            <button
              type="button"
              className={btnSecondary}
              disabled={isBusy}
              onClick={handleClose}
            >
              {t("cancel")}
            </button>
            <button
              ref={primaryRef}
              type="button"
              className={btn}
              disabled={isBusy}
              onClick={() => void reserve(idempotencyKey)}
            >
              {busy === "reserve"
                ? t("paidReserving")
                : canRetryReserve
                  ? t("retry")
                  : t("paidReserveSeat")}
            </button>
          </>
        )}

        {stage === "pay" && !useStripeElements && (
          <>
            <button
              type="button"
              className={btnSecondary}
              disabled={isBusy}
              onClick={handleClose}
            >
              {t("close")}
            </button>
            <button
              ref={primaryRef}
              type="button"
              className={btn}
              disabled={isBusy}
              onClick={() => void pay()}
            >
              {busy === "pay"
                ? t("paidPaying")
                : payError
                  ? t("retry")
                  : t("paidPayCta").replace("{amount}", amount)}
            </button>
          </>
        )}

        {(stage === "processing" || stage === "timeout") && (
          <>
            <button
              type="button"
              className={btnSecondary}
              disabled={isBusy}
              onClick={handleClose}
            >
              {t("close")}
            </button>
            <button
              ref={primaryRef}
              type="button"
              className={btn}
              disabled={isBusy}
              onClick={() => void checkStatus()}
            >
              {busy === "check" ? t("paidChecking") : t("paidCheckStatus")}
            </button>
          </>
        )}

        {(stage === "failed" || stage === "expired") && (
          <>
            <button
              type="button"
              className={btnSecondary}
              disabled={isBusy}
              onClick={handleClose}
            >
              {t("close")}
            </button>
            <button
              ref={primaryRef}
              type="button"
              className={btn}
              disabled={isBusy}
              onClick={tryAgain}
            >
              {busy === "reserve" ? t("paidReserving") : t("paidTryAgain")}
            </button>
          </>
        )}

        {stage === "confirmed" && confirmation && (
          <>
            <button
              type="button"
              className={btnSecondary}
              onClick={handleClose}
            >
              {t("close")}
            </button>
            <Link
              className={btn}
              to={`/tickets/${confirmation.registration.id}`}
              onClick={onClose}
            >
              {t("paidViewTicket")}
            </Link>
          </>
        )}
      </div>
    </dialog>
  );
}

function StripeElementsSection({
  amountLabel,
  isBusy,
  payCta,
  closeLabel,
  onClose,
  onConfirm,
  onBusyChange,
}: {
  amountLabel: string;
  isBusy: boolean;
  payCta: string;
  closeLabel: string;
  onClose: () => void;
  onConfirm: (stripeError?: { type?: string }) => Promise<void>;
  onBusyChange: (busy: boolean) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [elementError, setElementError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!stripe || !elements || isBusy) return;

    setElementError(null);
    onBusyChange(true);
    try {
      const result = await stripe.confirmPayment({
        elements,
        redirect: "if_required",
      });
      if (result.error) {
        setElementError(result.error.message ?? null);
        await onConfirm({ type: result.error.type });
        return;
      }
      await onConfirm();
    } finally {
      onBusyChange(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} aria-label={amountLabel}>
      <PaymentElement />
      {elementError && (
        <p className={`${noticeErrorFlat} mt-3`} role="alert">
          {elementError}
        </p>
      )}
      <div className={dialogActions}>
        <button
          type="button"
          className={btnSecondary}
          disabled={isBusy}
          onClick={onClose}
        >
          {closeLabel}
        </button>
        <button
          type="submit"
          className={btn}
          disabled={isBusy || !stripe || !elements}
        >
          {payCta}
        </button>
      </div>
    </form>
  );
}
