import { useEffect, useRef, useState } from "react";
import { CloseButton } from "@/shared/ui/CloseButton";
import { useLocale } from "@/shared/ui/useLocale";
import {
  btnDanger,
  btnSecondary,
  dialog as dialogClass,
  dialogActions,
  noticeErrorFlat,
} from "@/shared/ui/styles";
import type { AdminWorkshopService } from "../../services/adminContract";

export interface DeleteDraftTarget {
  id: string;
  title: string;
}

export interface DeleteDraftDialogProps {
  target: DeleteDraftTarget | null;
  service: AdminWorkshopService;
  onClose: () => void;
  onSessionExpired: () => void;
  onDeleted: (id: string) => void;
}

export function DeleteDraftDialog({
  target,
  service,
  onClose,
  onSessionExpired,
  onDeleted,
}: DeleteDraftDialogProps) {
  const { t } = useLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const closeDialog = () => {
    setError(null);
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

  const handleConfirm = async () => {
    if (!target || deleting) return;
    setDeleting(true);
    setError(null);
    const result = await service.deleteDraft(target.id);
    setDeleting(false);

    if (!result.ok) {
      if (result.code === "unauthorized") {
        onClose();
        onSessionExpired();
        return;
      }
      setError(
        result.code === "conflict"
          ? t("adminWorkshopDeleteConflict")
          : result.code === "rate-limited"
            ? t("adminWorkshopsRateLimited")
            : result.code === "offline"
              ? t("adminWorkshopsOffline")
              : t("adminWorkshopDeleteError"),
      );
      return;
    }

    onDeleted(target.id);
    closeDialog();
  };

  return (
    <dialog
      ref={dialogRef}
      className={dialogClass}
      aria-labelledby="delete-draft-title"
      aria-describedby="delete-draft-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!deleting) closeDialog();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !deleting) closeDialog();
      }}
    >
      <CloseButton onClick={() => !deleting && closeDialog()} />
      <h2 id="delete-draft-title" className="text-lg font-bold">
        {t("adminWorkshopDeleteTitle")}
      </h2>
      {target && <p className="mt-2 font-semibold text-ink">{target.title}</p>}
      <p id="delete-draft-description">{t("adminWorkshopDeleteText")}</p>
      {error && (
        <div className={`${noticeErrorFlat} mt-4`} role="alert">
          <p>{error}</p>
        </div>
      )}
      <div className={dialogActions}>
        <button
          type="button"
          className={btnSecondary}
          disabled={deleting}
          onClick={closeDialog}
        >
          {t("cancel")}
        </button>
        <button
          type="button"
          className={btnDanger}
          disabled={deleting}
          onClick={() => void handleConfirm()}
        >
          {deleting
            ? t("adminWorkshopDeleteDeleting")
            : t("adminWorkshopDeleteConfirm")}
        </button>
      </div>
    </dialog>
  );
}
