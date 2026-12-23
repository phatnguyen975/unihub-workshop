import { useEffect, useRef, useState, type FormEvent } from "react";
import { CalendarClock, Info, RefreshCw } from "lucide-react";
import { CloseButton } from "@/shared/ui/CloseButton";
import { useLocale } from "@/shared/ui/useLocale";
import { formatDateTime } from "@/shared/lib/format";
import {
  btn,
  btnSecondary,
  dialog as dialogClass,
  dialogActions,
  field,
  fieldError,
  fieldInput,
  fieldLabel,
  noticeErrorFlat,
} from "@/shared/ui/styles";
import {
  toDateTimeLocalValue,
  validateRescheduleForm,
  type AdminWorkshopDetail,
  type RescheduleErrorReason,
  type RescheduleFieldErrorKey,
} from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";

export interface RescheduleWorkshopTarget {
  id: string;
  title: string;
  location: string | null;
  timezone: string;
  startsAt: string | null;
  endsAt: string | null;
  version: number;
  speakerCount?: number;
}

export interface RescheduleWorkshopDialogProps {
  target: RescheduleWorkshopTarget | null;
  service: AdminWorkshopService;
  onClose: () => void;
  onSessionExpired: () => void;
  onRescheduled: (workshop: AdminWorkshopDetail) => void;
  onReloaded?: (workshop: AdminWorkshopDetail) => void;
}

function getBrowserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function RescheduleWorkshopDialog({
  target,
  service,
  onClose,
  onSessionExpired,
  onRescheduled,
  onReloaded,
}: RescheduleWorkshopDialogProps) {
  const { t, locale } = useLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<RescheduleFieldErrorKey, RescheduleErrorReason>>
  >({});
  const [reloadedTarget, setReloadedTarget] =
    useState<RescheduleWorkshopTarget | null>(null);
  const [startsAtDraft, setStartsAtDraft] = useState<string | null>(null);
  const [endsAtDraft, setEndsAtDraft] = useState<string | null>(null);

  const activeTarget =
    reloadedTarget && target && reloadedTarget.id === target.id
      ? reloadedTarget
      : target;

  const startsAtLocal =
    startsAtDraft ?? toDateTimeLocalValue(activeTarget?.startsAt ?? null);
  const endsAtLocal =
    endsAtDraft ?? toDateTimeLocalValue(activeTarget?.endsAt ?? null);

  const closeDialog = () => {
    setError(null);
    setValidationErrors([]);
    setFieldErrors({});
    setConflict(false);
    setReloadedTarget(null);
    setStartsAtDraft(null);
    setEndsAtDraft(null);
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

  const reasonText = (reason: RescheduleErrorReason | undefined): string => {
    if (reason === "required") return t("adminWorkshopErrorRequired");
    if (reason === "invalid-date") return t("adminWorkshopErrorInvalidDate");
    if (reason === "must-be-future")
      return t("adminWorkshopRescheduleErrorFuture");
    if (reason === "ends-before-starts")
      return t("adminWorkshopErrorEndsBeforeStarts");
    if (reason === "unchanged")
      return t("adminWorkshopRescheduleErrorUnchanged");
    return "";
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeTarget || submitting) return;

    const validation = validateRescheduleForm({
      startsAtLocal,
      endsAtLocal,
      currentStartsAt: activeTarget.startsAt,
      currentEndsAt: activeTarget.endsAt,
    });

    if (!validation.valid || !validation.startsAtIso || !validation.endsAtIso) {
      setFieldErrors(validation.errors);
      setError(null);
      setValidationErrors([]);
      return;
    }

    setFieldErrors({});
    setError(null);
    setValidationErrors([]);
    setConflict(false);
    setSubmitting(true);

    const result = await service.reschedule({
      id: activeTarget.id,
      version: activeTarget.version,
      startsAt: validation.startsAtIso,
      endsAt: validation.endsAtIso,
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
        setError(t("adminWorkshopRescheduleConflict"));
        return;
      }
      if (result.code === "validation") {
        setError(result.detail ?? t("adminWorkshopRescheduleError"));
        setValidationErrors(result.validationErrors ?? []);
        return;
      }
      setError(
        result.code === "rate-limited"
          ? t("adminWorkshopsRateLimited")
          : result.code === "offline"
            ? t("adminWorkshopsOffline")
            : (result.detail ?? t("adminWorkshopRescheduleError")),
      );
      return;
    }

    onRescheduled(result.workshop);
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
      setError(t("adminWorkshopRescheduleError"));
      return;
    }

    const latest = res.workshop;
    setReloadedTarget({
      id: latest.id,
      title: latest.title,
      location: latest.location,
      timezone: latest.timezone,
      startsAt: latest.startsAt,
      endsAt: latest.endsAt,
      version: latest.version,
      speakerCount: latest.speakers.length,
    });
    setStartsAtDraft(null);
    setEndsAtDraft(null);
    setConflict(false);
    setError(null);
    setValidationErrors([]);
    setFieldErrors({});
    onReloaded?.(latest);
  };

  const localTz = getBrowserTimeZone();
  const workshopTz = activeTarget?.timezone || localTz;
  const tzNote =
    workshopTz === localTz
      ? t("adminWorkshopRescheduleTimezoneSame").replace("{tz}", workshopTz)
      : t("adminWorkshopRescheduleTimezoneNote")
          .replace("{tz}", workshopTz)
          .replace("{localTz}", localTz);

  return (
    <dialog
      ref={dialogRef}
      className={`${dialogClass} w-[min(540px,calc(100vw-2rem))] max-w-[540px]`}
      aria-labelledby="reschedule-workshop-title"
      aria-describedby="reschedule-workshop-description"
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
        id="reschedule-workshop-title"
        className="flex items-center gap-2 text-lg font-bold"
      >
        <CalendarClock size={20} className="text-brand" aria-hidden="true" />
        {t("adminWorkshopRescheduleTitle")}
      </h2>
      <p
        id="reschedule-workshop-description"
        className="mt-1 text-sm text-muted"
      >
        {t("adminWorkshopRescheduleSubtitle")}
      </p>

      {activeTarget && (
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
        >
          <div className="space-y-2.5 rounded-xl border border-line bg-canvas/50 p-4 text-sm">
            <p className="font-semibold text-ink">{activeTarget.title}</p>
            <dl className="space-y-1.5 text-xs">
              {activeTarget.location && (
                <div className="flex flex-wrap gap-x-2 gap-y-0.5">
                  <dt className="font-medium text-muted">
                    {t("adminWorkshopDetailLocation")}:
                  </dt>
                  <dd className="text-ink">{activeTarget.location}</dd>
                </div>
              )}
              <div className="flex flex-wrap gap-x-2 gap-y-0.5">
                <dt className="font-medium text-muted">
                  {t("adminWorkshopRescheduleCurrentLabel")}:
                </dt>
                <dd className="text-ink">
                  {activeTarget.startsAt
                    ? `${formatDateTime(activeTarget.startsAt, locale)}${activeTarget.endsAt ? ` → ${formatDateTime(activeTarget.endsAt, locale)}` : ""} (${workshopTz})`
                    : t("adminWorkshopsNotScheduled")}
                </dd>
              </div>
            </dl>
          </div>

          <div
            className="flex flex-row items-start gap-2.5 rounded-xl border border-brand/25 bg-tint/60 px-3.5 py-2.5 text-xs leading-relaxed text-ink"
            role="note"
          >
            <Info
              size={16}
              className="mt-0.5 shrink-0 text-brand"
              aria-hidden="true"
            />
            <p className="m-0 min-w-0 flex-1">
              {t("adminWorkshopRescheduleImpactNotice")}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div className={field}>
              <label className={fieldLabel} htmlFor="reschedule-starts-at">
                {t("adminWorkshopRescheduleStartsAt")}
              </label>
              <input
                id="reschedule-starts-at"
                className={fieldInput}
                type="datetime-local"
                value={startsAtLocal}
                disabled={submitting}
                onChange={(e) => setStartsAtDraft(e.target.value)}
                aria-invalid={Boolean(fieldErrors.startsAt)}
              />
              {fieldErrors.startsAt && (
                <p className={fieldError}>{reasonText(fieldErrors.startsAt)}</p>
              )}
            </div>

            <div className={field}>
              <label className={fieldLabel} htmlFor="reschedule-ends-at">
                {t("adminWorkshopRescheduleEndsAt")}
              </label>
              <input
                id="reschedule-ends-at"
                className={fieldInput}
                type="datetime-local"
                value={endsAtLocal}
                disabled={submitting}
                onChange={(e) => setEndsAtDraft(e.target.value)}
                aria-invalid={Boolean(fieldErrors.endsAt)}
              />
              {fieldErrors.endsAt && (
                <p className={fieldError}>{reasonText(fieldErrors.endsAt)}</p>
              )}
            </div>
          </div>

          <p className="text-xs text-muted">{tzNote}</p>

          {fieldErrors.schedule && (
            <p
              className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-medium text-danger"
              role="alert"
            >
              {reasonText(fieldErrors.schedule)}
            </p>
          )}

          {error && (
            <div className={`${noticeErrorFlat} space-y-2`} role="alert">
              <p>{error}</p>
              {validationErrors.length > 0 && (
                <ul className="list-disc pl-5 text-xs">
                  {validationErrors.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
              {conflict && (
                <button
                  type="button"
                  className={`${btnSecondary} gap-1.5 text-xs`}
                  disabled={reloading}
                  onClick={() => void handleReloadLatest()}
                >
                  <RefreshCw size={14} aria-hidden="true" />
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
              className={`${btn} ${submitting ? "disabled:cursor-wait" : "disabled:cursor-not-allowed"} disabled:opacity-60`}
              disabled={submitting}
            >
              {submitting
                ? t("adminWorkshopRescheduleSubmitting")
                : t("adminWorkshopRescheduleConfirm")}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
