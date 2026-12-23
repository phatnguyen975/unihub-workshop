import { useEffect, useRef, useState } from "react";
import { UserMinus } from "lucide-react";
import { CloseButton } from "@/shared/ui/CloseButton";
import { useLocale } from "@/shared/ui/useLocale";
import { btnDanger, btnSecondary } from "@/shared/ui/styles";
import type { AssignedStaffItem } from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";

export interface RevokeStaffDialogProps {
  staff: AssignedStaffItem | null;
  workshopId: string;
  workshopTitle: string;
  service: AdminWorkshopService;
  onClose: () => void;
  onSessionExpired: () => void;
  onRevoked: (staff: AssignedStaffItem, alreadyGone?: boolean) => void;
  onEligibilityChanged?: () => void;
}

export function RevokeStaffDialog({
  staff,
  workshopId,
  workshopTitle,
  service,
  onClose,
  onSessionExpired,
  onRevoked,
  onEligibilityChanged,
}: RevokeStaffDialogProps) {
  const { t } = useLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetAndClose = () => {
    setError(null);
    onClose();
  };

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (staff) {
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [staff]);

  const handleConfirm = async () => {
    if (!staff || submitting) return;
    setError(null);
    setSubmitting(true);

    const result = await service.revokeStaff(workshopId, staff.userId);
    setSubmitting(false);

    if (!result.ok) {
      if (result.code === "unauthorized") {
        resetAndClose();
        onSessionExpired();
        return;
      }
      if (result.code === "not-found") {
        const target = staff;
        resetAndClose();
        onRevoked(target, true);
        return;
      }
      if (result.code === "conflict" || result.code === "validation") {
        onEligibilityChanged?.();
        setError(result.detail || t("adminWorkshopStaffRevokeError"));
        return;
      }
      if (result.code === "rate-limited") {
        setError(t("adminWorkshopStaffRateLimited"));
      } else if (result.code === "offline") {
        setError(t("adminWorkshopStaffOffline"));
      } else {
        setError(result.detail || t("adminWorkshopStaffRevokeError"));
      }
      return;
    }

    const target = staff;
    resetAndClose();
    onRevoked(target, false);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="revoke-staff-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!submitting) resetAndClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !submitting) resetAndClose();
      }}
      className="m-auto w-[min(460px,calc(100%-24px))] rounded-2xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-black/50"
    >
      <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-4">
        <div>
          <h2 id="revoke-staff-title" className="text-lg font-bold">
            {t("adminWorkshopStaffRevokeTitle")}
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            {t("adminWorkshopStaffRevokeSubtitle")}
          </p>
        </div>
        <CloseButton
          onClick={() => {
            if (!submitting) resetAndClose();
          }}
        />
      </div>

      <div className="space-y-4 px-6 py-4">
        {staff && (
          <div className="rounded-xl border border-line bg-canvas/50 p-3 text-sm">
            <p className="font-semibold">{staff.fullName}</p>
            <p className="text-xs text-muted">{staff.email}</p>
          </div>
        )}
        <p className="text-sm text-muted">
          {t("adminWorkshopStaffRevokeWarning").replace(
            "{title}",
            workshopTitle,
          )}
        </p>
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
          >
            {error}
          </div>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-2.5 border-t border-line px-6 py-4">
        <button
          type="button"
          className={btnSecondary}
          disabled={submitting}
          onClick={resetAndClose}
        >
          {t("cancel")}
        </button>
        <button
          type="button"
          className={`${btnDanger} gap-2`}
          disabled={submitting || !staff}
          onClick={() => void handleConfirm()}
        >
          <UserMinus size={16} aria-hidden="true" />
          {submitting
            ? t("adminWorkshopStaffRevokeSubmitting")
            : t("adminWorkshopStaffRevokeConfirm")}
        </button>
      </div>
    </dialog>
  );
}
