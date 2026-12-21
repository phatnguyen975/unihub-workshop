import { useEffect, useRef, useState } from "react";
import { CloseButton } from "@/shared/ui/CloseButton";
import { useLocale } from "@/shared/ui/useLocale";
import {
  btn,
  btnDanger,
  btnSecondary,
  dialog as dialogClass,
  dialogActions,
  noticeErrorFlat,
} from "@/shared/ui/styles";
import type { MemberSummary } from "../../model/members";
import type { MemberAdminService } from "../../services/memberAdminService";

export interface MemberStatusDialogProps {
  member: MemberSummary | null;
  service: MemberAdminService;
  onClose: () => void;
  onSuccess: (update: {
    userId: string;
    isActive: boolean;
    updatedAt: string;
  }) => void;
  onSessionExpired: () => void;
}

export function MemberStatusDialog({
  member,
  service,
  onClose,
  onSuccess,
  onSessionExpired,
}: MemberStatusDialogProps) {
  const { t } = useLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (member) {
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [member]);

  const handleClose = () => {
    setErrorText(null);
    onClose();
  };

  const suspending = member?.isActive === true;

  const handleConfirm = async () => {
    if (!member || submitting) return;
    setSubmitting(true);
    setErrorText(null);

    const result = await service.updateMemberStatus(
      member.id,
      !member.isActive,
    );
    setSubmitting(false);

    if (result.ok) {
      onSuccess({
        userId: result.userId,
        isActive: result.isActive,
        updatedAt: result.updatedAt,
      });
      onClose();
      return;
    }

    if (result.code === "unauthorized") {
      onClose();
      onSessionExpired();
      return;
    }
    if (result.code === "self-forbidden") {
      setErrorText(t("membersStatusSelfForbidden"));
      return;
    }
    if (result.code === "service-unavailable") {
      setErrorText(t("membersStatusServiceUnavailable"));
      return;
    }
    if (result.code === "rate-limited") {
      setErrorText(t("membersRateLimitText"));
      return;
    }
    if (result.code === "offline") {
      setErrorText(t("membersOfflineText"));
      return;
    }
    setErrorText(t("membersStatusError"));
  };

  return (
    <dialog
      ref={dialogRef}
      className={dialogClass}
      aria-labelledby="member-status-title"
      aria-describedby="member-status-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!submitting) handleClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) handleClose();
      }}
    >
      <CloseButton onClick={() => !submitting && handleClose()} />
      <h2 id="member-status-title" className="text-xl font-bold">
        {t(suspending ? "membersSuspendTitle" : "membersRestoreTitle")}
      </h2>
      {member && (
        <p id="member-status-description" className="text-sm">
          <strong className="text-ink">{member.fullName}</strong> (
          {member.email}) —{" "}
          {t(suspending ? "membersSuspendText" : "membersRestoreText")}
        </p>
      )}
      {errorText && (
        <div className={`${noticeErrorFlat} mt-4`} role="alert">
          {errorText}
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
          className={suspending ? btnDanger : btn}
          disabled={submitting}
          onClick={() => void handleConfirm()}
        >
          {submitting
            ? t("membersStatusUpdating")
            : errorText
              ? t("retry")
              : t(
                  suspending
                    ? "membersSuspendConfirm"
                    : "membersRestoreConfirm",
                )}
        </button>
      </div>
    </dialog>
  );
}
