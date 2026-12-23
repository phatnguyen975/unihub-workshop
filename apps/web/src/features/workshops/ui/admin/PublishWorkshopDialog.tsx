import { useEffect, useRef, useState } from "react";
import { CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { CloseButton } from "@/shared/ui/CloseButton";
import { useLocale } from "@/shared/ui/useLocale";
import { formatDateTime } from "@/shared/lib/format";
import {
  btn,
  btnSecondary,
  dialog as dialogClass,
  dialogActions,
  noticeErrorFlat,
} from "@/shared/ui/styles";
import {
  evaluatePublishReadiness,
  type AdminWorkshopDetail,
  type PublishReadinessIssueKey,
} from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";

export interface PublishWorkshopTarget {
  id: string;
  title: string;
  location: string | null;
  timezone: string;
  startsAt: string | null;
  endsAt: string | null;
  capacity: number | null;
  version: number;
  speakerCount?: number;
}

export interface PublishWorkshopDialogProps {
  target: PublishWorkshopTarget | null;
  service: AdminWorkshopService;
  showEditLink?: boolean;
  onEditDraft?: (id: string) => void;
  onClose: () => void;
  onSessionExpired: () => void;
  onPublished: (workshop: AdminWorkshopDetail) => void;
  onReloaded?: (workshop: AdminWorkshopDetail) => void;
}

const CHECK_LABEL_KEY: Record<PublishReadinessIssueKey, string> = {
  title: "adminWorkshopPublishCheckTitle",
  location: "adminWorkshopPublishCheckLocation",
  startsAt: "adminWorkshopPublishCheckStartsAt",
  startsAtFuture: "adminWorkshopPublishCheckStartsAtFuture",
  endsAt: "adminWorkshopPublishCheckEndsAt",
  endsAtAfterStart: "adminWorkshopPublishCheckEndsAtAfterStart",
  capacity: "adminWorkshopPublishCheckCapacity",
};

export function PublishWorkshopDialog({
  target,
  service,
  showEditLink = true,
  onEditDraft,
  onClose,
  onSessionExpired,
  onPublished,
  onReloaded,
}: PublishWorkshopDialogProps) {
  const { t, locale } = useLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [publishing, setPublishing] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [reloadedTarget, setReloadedTarget] =
    useState<PublishWorkshopTarget | null>(null);

  const activeTarget =
    reloadedTarget && target && reloadedTarget.id === target.id
      ? reloadedTarget
      : target;

  const closeDialog = () => {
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

  const readiness = activeTarget
    ? evaluatePublishReadiness(activeTarget)
    : { ready: false, checks: [], issues: [] };

  const handleConfirm = async () => {
    if (!activeTarget || publishing || !readiness.ready) return;
    setPublishing(true);
    setError(null);
    setValidationErrors([]);
    setConflict(false);

    const result = await service.publish(activeTarget.id, activeTarget.version);
    setPublishing(false);

    if (!result.ok) {
      if (result.code === "unauthorized") {
        closeDialog();
        onSessionExpired();
        return;
      }
      if (result.code === "conflict") {
        setConflict(true);
        setError(t("adminWorkshopPublishConflict"));
        return;
      }
      if (result.code === "validation") {
        setError(result.detail ?? t("adminWorkshopPublishError"));
        setValidationErrors(result.validationErrors ?? []);
        return;
      }
      setError(
        result.code === "rate-limited"
          ? t("adminWorkshopsRateLimited")
          : result.code === "offline"
            ? t("adminWorkshopsOffline")
            : (result.detail ?? t("adminWorkshopPublishError")),
      );
      return;
    }

    onPublished(result.workshop);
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
      setError(t("adminWorkshopPublishError"));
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
      capacity: latest.capacity,
      version: latest.version,
      speakerCount: latest.speakers.length,
    });
    setConflict(false);
    setError(null);
    setValidationErrors([]);
    onReloaded?.(latest);
  };

  return (
    <dialog
      ref={dialogRef}
      className={dialogClass}
      aria-labelledby="publish-workshop-title"
      aria-describedby="publish-workshop-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!publishing) closeDialog();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !publishing) closeDialog();
      }}
    >
      <CloseButton onClick={() => !publishing && closeDialog()} />
      <h2 id="publish-workshop-title" className="text-lg font-bold">
        {t("adminWorkshopPublishTitle")}
      </h2>
      <p id="publish-workshop-description" className="mt-1 text-sm text-muted">
        {t("adminWorkshopPublishSubtitle")}
      </p>

      {activeTarget && (
        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-line bg-canvas/50 p-3 text-sm">
            <p className="font-semibold text-ink">{activeTarget.title}</p>
            <p className="mt-1 text-xs text-muted">
              {activeTarget.startsAt
                ? `${formatDateTime(activeTarget.startsAt, locale)} (${activeTarget.timezone})`
                : t("adminWorkshopsNotScheduled")}
              {activeTarget.location ? ` · ${activeTarget.location}` : ""}
              {activeTarget.capacity !== null
                ? ` · ${activeTarget.capacity}`
                : ""}
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
              {t("adminWorkshopPublishReadinessHeading")}
            </h3>
            <ul className="space-y-1.5 text-sm">
              {readiness.checks.map((check) => (
                <li key={check.key} className="flex items-center gap-2">
                  {check.passed ? (
                    <CheckCircle2
                      size={16}
                      className="shrink-0 text-success"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      size={16}
                      className="shrink-0 text-danger"
                      aria-hidden="true"
                    />
                  )}
                  <span className={check.passed ? "text-ink" : "text-danger"}>
                    {t(CHECK_LABEL_KEY[check.key])}
                  </span>
                </li>
              ))}
            </ul>
            {!readiness.ready && (
              <p className="text-xs text-danger">
                {t("adminWorkshopPublishNotReady")}
              </p>
            )}
          </div>
        </div>
      )}

      {error && (
        <div className={`${noticeErrorFlat} mt-4 space-y-2`} role="alert">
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
          disabled={publishing}
          onClick={closeDialog}
        >
          {t("cancel")}
        </button>
        {!readiness.ready && showEditLink && activeTarget && onEditDraft && (
          <button
            type="button"
            className={btnSecondary}
            disabled={publishing}
            onClick={() => {
              const id = activeTarget.id;
              closeDialog();
              onEditDraft(id);
            }}
          >
            {t("adminWorkshopDetailEditDraft")}
          </button>
        )}
        <button
          type="button"
          className={`${btn} ${publishing ? "disabled:cursor-wait" : "disabled:cursor-not-allowed"} disabled:opacity-60`}
          disabled={publishing || !readiness.ready}
          onClick={() => void handleConfirm()}
        >
          {publishing
            ? t("adminWorkshopPublishPublishing")
            : t("adminWorkshopPublishConfirm")}
        </button>
      </div>
    </dialog>
  );
}
