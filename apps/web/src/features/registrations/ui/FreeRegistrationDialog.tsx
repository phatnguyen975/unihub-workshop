import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { CloseButton } from "@/shared/ui/CloseButton";
import { useLocale } from "@/shared/ui/useLocale";
import {
  createIdempotencyKey,
  type FreeRegistrationResult,
} from "../model/freeRegistration";
import type { RegistrationDetail } from "../model/wallet";
import type { WalletService } from "../services/contract";
import {
  btn,
  btnSecondary,
  dialog,
  dialogActions,
  noticeError,
  noticeSuccess,
} from "@/shared/ui/styles";

export interface FreeRegistrationWorkshopInfo {
  workshopId: string;
  slug: string;
  title: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  location: string;
  price: number;
  seats: number;
}

export interface FreeRegistrationDialogProps {
  open: boolean;
  studentId: string;
  workshop: FreeRegistrationWorkshopInfo;
  service: WalletService;
  onClose: () => void;
  onConfirmed: (
    registration: RegistrationDetail,
    advisorySeatsRemaining: number,
  ) => void;
  onCapacityFull: () => void;
  onSessionExpired: () => void;
}

function errorKeyFor(result: FreeRegistrationResult): string {
  switch (result.kind) {
    case "capacity-full":
      return "freeRegErrCapacityFull";
    case "already-registered":
      return "freeRegErrAlreadyRegistered";
    case "schedule-overlap":
      return "freeRegErrScheduleOverlap";
    case "rate-limited":
      return "freeRegErrRateLimited";
    case "offline":
      return "freeRegErrOffline";
    case "not-eligible":
      return "freeRegErrNotEligible";
    default:
      return "freeRegErrUnavailable";
  }
}

export function FreeRegistrationDialog({
  open,
  studentId,
  workshop,
  service,
  onClose,
  onConfirmed,
  onCapacityFull,
  onSessionExpired,
}: FreeRegistrationDialogProps) {
  const { locale, t } = useLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    createIdempotencyKey(),
  );
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<FreeRegistrationResult | null>(null);
  const inFlightRef = useRef(false);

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
      if (typeof node.close === "function") {
        node.close();
      } else {
        node.removeAttribute("open");
      }
    }
  }, [open]);

  const handleClose = () => {
    if (inFlightRef.current) return;
    setIdempotencyKey(createIdempotencyKey());
    setResult(null);
    setSubmitting(false);
    onClose();
  };

  const handleSubmit = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setSubmitting(true);

    try {
      const res = await service.registerFreeWorkshop({
        studentId,
        workshopId: workshop.workshopId,
        workshopSlug: workshop.slug,
        workshopTitle: workshop.title,
        startsAt: workshop.startsAt,
        endsAt: workshop.endsAt,
        timezone: workshop.timezone,
        location: workshop.location,
        price: workshop.price,
        seats: workshop.seats,
        idempotencyKey,
      });

      if (res.kind === "session-expired") {
        inFlightRef.current = false;
        setSubmitting(false);
        onClose();
        onSessionExpired();
        return;
      }

      setResult(res);
      if (res.kind === "confirmed") {
        onConfirmed(res.registration, res.advisorySeatsRemaining);
      } else if (res.kind === "capacity-full") {
        onCapacityFull();
      }
    } catch {
      setResult({ kind: "unavailable" });
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const formattedTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: workshop.timezone,
  }).format(new Date(workshop.startsAt));

  const isConfirmed = result?.kind === "confirmed";
  const existingId =
    result?.kind === "already-registered"
      ? result.existingRegistrationId
      : null;

  return (
    <dialog
      ref={dialogRef}
      className={dialog}
      aria-labelledby="free-reg-dialog-title"
      aria-describedby="free-reg-dialog-desc"
      onCancel={(event) => {
        if (inFlightRef.current) {
          event.preventDefault();
          return;
        }
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <CloseButton onClick={handleClose} />

      {isConfirmed ? (
        <>
          <h2 id="free-reg-dialog-title">{t("freeRegSuccessTitle")}</h2>
          <p id="free-reg-dialog-desc">{t("freeRegSuccessBody")}</p>
          <div className={noticeSuccess} role="status">
            <p>
              <strong>{workshop.title}</strong>
            </p>
            <p>
              {t("freeRegReferenceLabel")}:{" "}
              <code>{result.registration.id}</code>
            </p>
          </div>
          <div className={dialogActions}>
            <button
              type="button"
              className={btnSecondary}
              onClick={handleClose}
            >
              {t("close")}
            </button>
            <Link
              className={btn}
              to={`/tickets/${result.registration.id}`}
              onClick={handleClose}
            >
              {t("freeRegViewTicket")}
            </Link>
          </div>
        </>
      ) : (
        <>
          <h2 id="free-reg-dialog-title">{t("freeRegDialogTitle")}</h2>
          <p id="free-reg-dialog-desc">{t("freeRegDialogSubtitle")}</p>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="font-semibold text-(--muted)">
              {t("freeRegTimeLabel")}
            </dt>
            <dd>
              {formattedTime} · {workshop.timezone}
            </dd>
            <dt className="font-semibold text-(--muted)">
              {t("freeRegLocationLabel")}
            </dt>
            <dd>{workshop.location}</dd>
            <dt className="font-semibold text-(--muted)">
              {t("freeRegFeeLabel")}
            </dt>
            <dd>{t("freeRegFeeValue")}</dd>
          </dl>

          {result && (
            <div className={noticeError} role="alert">
              <p>{t(errorKeyFor(result))}</p>
              {existingId && (
                <p>
                  <Link to={`/tickets/${existingId}`} onClick={handleClose}>
                    {t("freeRegViewTicket")}
                  </Link>
                </p>
              )}
            </div>
          )}

          <div className={dialogActions}>
            <button
              type="button"
              className={btnSecondary}
              disabled={submitting}
              onClick={handleClose}
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              className={btn}
              disabled={submitting}
              onClick={() => void handleSubmit()}
            >
              {submitting
                ? t("freeRegSubmitting")
                : result
                  ? t("retry")
                  : t("freeRegConfirm")}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
