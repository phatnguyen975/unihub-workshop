import { useEffect, useRef, useState, type FormEvent } from "react";
import { AlertTriangle, Ban, RefreshCw } from "lucide-react";
import { CloseButton } from "@/shared/ui/CloseButton";
import { useLocale } from "@/shared/ui/useLocale";
import { formatDateTime } from "@/shared/lib/format";
import {
  btnDanger,
  btnSecondary,
  dialogActions,
  fieldError,
  fieldInput,
  fieldLabel,
} from "@/shared/ui/styles";
import {
  MAX_CANCEL_REASON_LENGTH,
  canCancelWorkshop,
  isWorkshopInProgress,
  validateCancelReason,
  type AdminWorkshopDetail,
  type AdminWorkshopStatus,
} from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";

export interface CancelWorkshopTarget {
  id: string;
  title: string;
  location: string | null;
  timezone: string;
  startsAt: string | null;
  endsAt: string | null;
  status: AdminWorkshopStatus;
  version: number;
}

export interface CancelWorkshopDialogProps {
  target: CancelWorkshopTarget | null;
  service: AdminWorkshopService;
  onClose: () => void;
  onSessionExpired: () => void;
  onCanceled: (workshop: AdminWorkshopDetail) => void;
  onReloaded?: (workshop: AdminWorkshopDetail) => void;
}

export function CancelWorkshopDialog({
  target,
  service,
  onClose,
  onSessionExpired,
  onCanceled,
  onReloaded,
}: CancelWorkshopDialogProps) {
  const { t, locale } = useLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [reloadedTarget, setReloadedTarget] =
    useState<CancelWorkshopTarget | null>(null);

  const activeTarget =
    reloadedTarget && target && reloadedTarget.id === target.id
      ? reloadedTarget
      : target;

  const eligible = activeTarget ? canCancelWorkshop(activeTarget) : false;
  const inProgress = activeTarget ? isWorkshopInProgress(activeTarget) : false;
  const trimmedLength = reason.trim().length;
  const overLimit = trimmedLength > MAX_CANCEL_REASON_LENGTH;

  const closeDialog = () => {
    setReason("");
    setReasonError(false);
    setError(null);
    setValidationErrors([]);
    setConflict(false);
    setReloadedTarget(null);
    onClose();
  };

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (target) {
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [target]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeTarget || submitting || !eligible) return;

    const validation = validateCancelReason(reason);
    if (!validation.valid) {
      setReasonError(true);
      setError(null);
      setValidationErrors([]);
      return;
    }

    setReasonError(false);
    setError(null);
    setValidationErrors([]);
    setConflict(false);
    setSubmitting(true);

    const result = await service.cancel({
      id: activeTarget.id,
      version: activeTarget.version,
      reason: validation.reason,
    });
    setSubmitting(false);

    if (!result.ok) {
      if (result.code === "unauthorized") {
        closeDialog();
        onSessionExpired();
        return;
      }
      if (result.code === "conflict") {
        setConflict(true);
        setError(t("adminWorkshopCancelConflict"));
        return;
      }
      if (result.code === "validation") {
        setError(result.detail ?? t("adminWorkshopCancelError"));
        setValidationErrors(result.validationErrors ?? []);
        return;
      }
      setError(
        result.code === "rate-limited"
          ? t("adminWorkshopsRateLimited")
          : result.code === "offline"
            ? t("adminWorkshopsOffline")
            : (result.detail ?? t("adminWorkshopCancelError")),
      );
      return;
    }

    onCanceled(result.workshop);
    closeDialog();
  };

  const handleReloadLatest = async () => {
    if (!activeTarget || reloading) return;
    setReloading(true);
    const res = await service.get(activeTarget.id);
    setReloading(false);

    if (!res.ok) {
      if (res.code === "unauthorized") {
        closeDialog();
        onSessionExpired();
        return;
      }
      setError(t("adminWorkshopCancelError"));
      return;
    }

    const latest = res.workshop;
    const nextTarget: CancelWorkshopTarget = {
      id: latest.id,
      title: latest.title,
      location: latest.location,
      timezone: latest.timezone,
      startsAt: latest.startsAt,
      endsAt: latest.endsAt,
      status: latest.status,
      version: latest.version,
    };
    setReloadedTarget(nextTarget);
    setConflict(false);
    setError(null);
    setValidationErrors([]);
    setReasonError(false);
    onReloaded?.(latest);
  };

  return (
    <dialog
      ref={dialogRef}
      className="m-auto w-[min(540px,calc(100%-32px))] rounded-[20px] border border-line bg-surface p-7 text-ink [&::backdrop]:bg-[#0b122280] [&_h2]:pr-10"
      aria-labelledby="cancel-workshop-title"
      aria-describedby="cancel-workshop-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!submitting) closeDialog();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) closeDialog();
      }}
    >
      <CloseButton onClick={() => !submitting && closeDialog()} />
      <h2
        id="cancel-workshop-title"
        className="flex items-center gap-2 text-lg font-bold text-danger"
      >
        <Ban size={20} aria-hidden="true" />
        {t("adminWorkshopCancelTitle")}
      </h2>
      <p
        id="cancel-workshop-description"
        className="mt-1 text-sm text-muted"
      >
        {t("adminWorkshopCancelSubtitle")}
      </p>

      {activeTarget && (
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
        >
          <div className="rounded-xl border border-line bg-canvas/50 p-4 text-sm">
            <p className="m-0 font-semibold text-ink">{activeTarget.title}</p>
            <dl className="m-0 mt-3 space-y-2.5 text-xs">
              {activeTarget.location && (
                <div className="space-y-0.5">
                  <dt className="font-medium text-muted">
                    {t("adminWorkshopDetailLocation")}
                  </dt>
                  <dd className="m-0 text-ink">{activeTarget.location}</dd>
                </div>
              )}
              <div className="space-y-0.5">
                <dt className="font-medium text-muted">
                  {t("adminWorkshopsColSchedule")}
                </dt>
                <dd className="m-0 text-ink">
                  {activeTarget.startsAt
                    ? `${formatDateTime(activeTarget.startsAt, locale)}${activeTarget.endsAt ? ` → ${formatDateTime(activeTarget.endsAt, locale)}` : ""} (${activeTarget.timezone})`
                    : t("adminWorkshopsNotScheduled")}
                </dd>
              </div>
            </dl>
          </div>

          <div
            className="flex flex-row items-start gap-2.5 rounded-xl border border-danger/35 bg-danger/10 px-3.5 py-3 text-xs leading-relaxed text-ink"
            role="note"
          >
            <AlertTriangle
              size={15}
              className="mt-[2px] shrink-0 text-danger"
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1">
              {t("adminWorkshopCancelImpactNotice")}
            </span>
          </div>

          {inProgress && (
            <div
              className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-ink"
              role="status"
            >
              {t("adminWorkshopCancelInProgressWarning")}
            </div>
          )}

          {!eligible && (
            <div
              className="rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-xs font-medium text-danger"
              role="alert"
            >
              {t("adminWorkshopCancelNoLongerEligible")}
            </div>
          )}

          <div className="flex flex-col">
            <div className="flex items-baseline justify-between gap-2">
              <label className={fieldLabel} htmlFor="cancel-workshop-reason">
                {t("adminWorkshopCancelReasonLabel")}
              </label>
              <span
                className={`text-xs ${overLimit ? "font-semibold text-danger" : "text-muted"}`}
                aria-live="polite"
              >
                {trimmedLength} / {MAX_CANCEL_REASON_LENGTH}
              </span>
            </div>
            <textarea
              id="cancel-workshop-reason"
              className={`${fieldInput} mt-1 min-h-[96px] resize-y focus:border-brand focus:outline-2 focus:outline-offset-1 focus:outline-brand`}
              value={reason}
              disabled={submitting || !eligible}
              placeholder={t("adminWorkshopCancelReasonPlaceholder")}
              aria-invalid={reasonError || overLimit}
              aria-describedby="cancel-workshop-reason-helper"
              onChange={(e) => {
                setReason(e.target.value);
                if (reasonError) setReasonError(false);
              }}
            />
            <p
              id="cancel-workshop-reason-helper"
              className="m-0 mt-1.5 text-xs text-muted"
            >
              {t("adminWorkshopCancelReasonHelper")}
            </p>
            {(reasonError || overLimit) && (
              <p className={`${fieldError} m-0 mt-1.5`} role="alert">
                {t("adminWorkshopCancelReasonMaxLength")}
              </p>
            )}
          </div>

          {error && (
            <div
              className="rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-xs text-danger"
              role="alert"
            >
              <p className="m-0 font-medium">{error}</p>
              {validationErrors.length > 0 && (
                <ul className="m-0 mt-1.5 list-disc space-y-0.5 pl-4">
                  {validationErrors.map((msg) => (
                    <li key={msg}>{msg}</li>
                  ))}
                </ul>
              )}
              {conflict && (
                <button
                  type="button"
                  className={`${btnSecondary} mt-3 gap-2`}
                  disabled={reloading}
                  onClick={() => void handleReloadLatest()}
                >
                  <RefreshCw size={15} aria-hidden="true" />
                  {t("adminWorkshopEditorReloadLatest")}
                </button>
              )}
            </div>
          )}

          <div className={dialogActions}>
            <button
              type="button"
              className={btnSecondary}
              disabled={submitting}
              onClick={closeDialog}
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              className={btnDanger}
              disabled={submitting || !eligible}
            >
              {submitting
                ? t("adminWorkshopCancelSubmitting")
                : t("adminWorkshopCancelConfirm")}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
