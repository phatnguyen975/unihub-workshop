import { useEffect, useRef, useState } from "react";
import { CloseButton } from "@/shared/ui/CloseButton";
import { useLocale } from "@/shared/ui/useLocale";
import {
  createCancellationIdempotencyKey,
  MAX_CANCELLATION_REASON_LENGTH,
  validateCancellationReason,
  type CancelRegistrationRefund,
} from "../model/cancellation";
import type { RegistrationDetail } from "../model/wallet";
import type { WalletService } from "../services/contract";

export interface CancelRegistrationDialogProps {
  open: boolean;
  studentId: string;
  registration: RegistrationDetail;
  service: WalletService;
  onClose: () => void;
  onCanceled: (
    updated: RegistrationDetail,
    refund: CancelRegistrationRefund | null,
  ) => void;
  onReconciled: (updated: RegistrationDetail | null) => void;
  onSessionExpired: () => void;
}

export function CancelRegistrationDialog({
  open,
  studentId,
  registration,
  service,
  onClose,
  onCanceled,
  onReconciled,
  onSessionExpired,
}: CancelRegistrationDialogProps) {
  const { t } = useLocale();
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const attemptKeyRef = useRef<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!open) {
      attemptKeyRef.current = null;
      return;
    }
    const timer = setTimeout(() => {
      textareaRef.current?.focus();
    }, 0);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, isSubmitting, onClose]);

  if (!open) return null;

  const trimmedLength = reason.trim().length;

  async function handleConfirm() {
    if (isSubmitting) return;

    const validation = validateCancellationReason(reason);
    if (!validation.valid) {
      setReasonError(t("cancelReasonTooLong"));
      return;
    }

    setReasonError(null);
    setSubmitError(null);
    if (!attemptKeyRef.current) {
      attemptKeyRef.current = createCancellationIdempotencyKey();
    }

    setIsSubmitting(true);
    try {
      const result = await service.cancelRegistration({
        studentId,
        registrationId: registration.id,
        reason: validation.normalized,
        idempotencyKey: attemptKeyRef.current,
      });

      switch (result.kind) {
        case "ok":
          attemptKeyRef.current = null;
          setReason("");
          onCanceled(result.detail, result.refund);
          break;
        case "validation-error":
          attemptKeyRef.current = null;
          setReasonError(t("cancelReasonTooLong"));
          break;
        case "rejected-transition":
          attemptKeyRef.current = null;
          onReconciled(result.detail);
          break;
        case "session-expired":
          onSessionExpired();
          break;
        case "offline":
          setSubmitError(t("cancelErrOffline"));
          break;
        case "error":
        case "unavailable":
          setSubmitError(t("cancelErrTransient"));
          break;
      }
    } catch {
      setSubmitError(t("cancelErrTransient"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          setReasonError(null);
          setSubmitError(null);
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-dialog-title"
        className="max-h-[90svh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--line)] bg-[var(--surface)] shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
          <h2
            id="cancel-dialog-title"
            className="text-lg font-semibold text-[var(--ink)]"
          >
            {t("cancelDialogTitle")}
          </h2>
          <CloseButton
            onClick={() => {
              if (!isSubmitting) {
                setReasonError(null);
                setSubmitError(null);
                onClose();
              }
            }}
          />
        </div>

        <div className="space-y-4 p-5">
          <p className="font-medium text-[var(--ink)]">{registration.title}</p>

          <div className="rounded-xl border border-[var(--line)] bg-[var(--canvas)] p-4">
            <h3 className="mb-2 text-sm font-semibold text-[var(--ink)]">
              {t("cancelImpactHeading")}
            </h3>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-[var(--muted)]">
              <li>{t("cancelImpactSeat")}</li>
              <li>{t("cancelImpactQr")}</li>
            </ul>
          </div>

          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger)] bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger)]"
            >
              {submitError}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="cancel-reason-input"
                className="text-sm font-medium text-[var(--ink)]"
              >
                {t("cancelReasonLabel")}
              </label>
              <span className="text-xs text-[var(--muted)]">
                {trimmedLength} / {MAX_CANCELLATION_REASON_LENGTH}
              </span>
            </div>
            <textarea
              ref={textareaRef}
              id="cancel-reason-input"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (
                  reasonError &&
                  e.target.value.trim().length <= MAX_CANCELLATION_REASON_LENGTH
                ) {
                  setReasonError(null);
                }
              }}
              placeholder={t("cancelReasonPlaceholder")}
              className="w-full rounded-xl border border-[var(--field-line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
            {reasonError && (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {reasonError}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[var(--line)] px-5 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="min-h-11 rounded-xl border border-[var(--field-line)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--ink)] disabled:opacity-60"
          >
            {t("cancelKeepAction")}
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleConfirm}
            className="min-h-11 rounded-xl bg-[#b42335] px-4 py-2 text-sm font-semibold !text-white hover:bg-[#911b2a] disabled:opacity-60"
          >
            {isSubmitting
              ? t("cancelConfirmingAction")
              : t("cancelConfirmAction")}
          </button>
        </div>
      </div>
    </div>
  );
}
