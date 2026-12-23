import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CloseButton } from "@/shared/ui/CloseButton";
import { useLocale } from "@/shared/ui/useLocale";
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
  provisionMemberSchema,
  type ProvisionMemberInput,
  type ProvisionableRole,
} from "../../model/members";
import type { MemberAdminService } from "../../services/memberAdminService";
import { CustomSelect } from "./CustomSelect";

export interface ProvisionMemberDialogProps {
  open: boolean;
  service: MemberAdminService;
  onClose: () => void;
  onSuccess: () => void;
  onSessionExpired: () => void;
}

export function ProvisionMemberDialog({
  open,
  service,
  onClose,
  onSuccess,
  onSessionExpired,
}: ProvisionMemberDialogProps) {
  const { t } = useLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors },
  } = useForm<ProvisionMemberInput>({
    resolver: zodResolver(provisionMemberSchema),
    defaultValues: {
      email: "",
      fullName: "",
      phoneNumber: "",
      role: "STAFF",
    },
  });

  const selectedRole = useWatch({ control, name: "role" });

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open) {
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [open]);

  const handleClose = () => {
    setServerError(null);
    reset({ email: "", fullName: "", phoneNumber: "", role: "STAFF" });
    onClose();
  };

  const onSubmit = async (values: ProvisionMemberInput) => {
    if (submitting) return;
    setSubmitting(true);
    setServerError(null);

    const result = await service.provisionMember({
      email: values.email,
      fullName: values.fullName,
      phoneNumber: values.phoneNumber?.trim() || undefined,
      role: values.role,
    });

    setSubmitting(false);

    if (result.ok) {
      onSuccess();
      onClose();
      return;
    }

    if (result.code === "unauthorized") {
      onClose();
      onSessionExpired();
      return;
    }
    if (result.code === "conflict") {
      setError("email", { message: "membersProvisionConflict" });
      return;
    }
    if (result.code === "student-forbidden") {
      setError("role", { message: "membersProvisionStudentForbidden" });
      return;
    }
    if (result.code === "validation") {
      setServerError(t("membersProvisionValidationError"));
      return;
    }
    if (result.code === "rate-limited") {
      setServerError(t("membersRateLimitText"));
      return;
    }
    if (result.code === "offline") {
      setServerError(t("membersOfflineText"));
      return;
    }
    setServerError(t("membersProvisionError"));
  };

  return (
    <dialog
      ref={dialogRef}
      className={dialogClass}
      aria-labelledby="provision-member-title"
      aria-describedby="provision-member-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!submitting) handleClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) handleClose();
      }}
    >
      <CloseButton onClick={() => !submitting && handleClose()} />
      <h2 id="provision-member-title" className="text-xl font-bold">
        {t("membersProvisionTitle")}
      </h2>
      <p id="provision-member-description" className="text-sm">
        {t("membersProvisionDescription")}
      </p>

      <form noValidate onSubmit={(event) => void handleSubmit(onSubmit)(event)}>
        {serverError && (
          <div className={`${noticeErrorFlat} mt-4`} role="alert">
            {serverError}
          </div>
        )}

        <div className={field}>
          <label htmlFor="provision-email" className={fieldLabel}>
            {t("membersProvisionEmailLabel")}
          </label>
          <input
            id="provision-email"
            type="email"
            autoComplete="off"
            className={fieldInput}
            aria-invalid={errors.email ? "true" : undefined}
            aria-describedby={
              errors.email ? "provision-email-error" : undefined
            }
            {...register("email")}
          />
          {errors.email?.message && (
            <span
              id="provision-email-error"
              className={fieldError}
              role="alert"
            >
              {t(errors.email.message)}
            </span>
          )}
        </div>

        <div className={field}>
          <label htmlFor="provision-full-name" className={fieldLabel}>
            {t("membersProvisionFullNameLabel")}
          </label>
          <input
            id="provision-full-name"
            type="text"
            className={fieldInput}
            aria-invalid={errors.fullName ? "true" : undefined}
            aria-describedby={
              errors.fullName ? "provision-full-name-error" : undefined
            }
            {...register("fullName")}
          />
          {errors.fullName?.message && (
            <span
              id="provision-full-name-error"
              className={fieldError}
              role="alert"
            >
              {t(errors.fullName.message)}
            </span>
          )}
        </div>

        <div className={field}>
          <label htmlFor="provision-phone" className={fieldLabel}>
            {t("membersProvisionPhoneLabel")}
          </label>
          <input
            id="provision-phone"
            type="tel"
            placeholder="+84901234567"
            className={fieldInput}
            aria-invalid={errors.phoneNumber ? "true" : undefined}
            aria-describedby={
              errors.phoneNumber
                ? "provision-phone-error"
                : "provision-phone-hint"
            }
            {...register("phoneNumber")}
          />
          <span
            id="provision-phone-hint"
            className="mt-1 block text-xs text-muted"
          >
            {t("membersProvisionPhoneHint")}
          </span>
          {errors.phoneNumber?.message && (
            <span
              id="provision-phone-error"
              className={fieldError}
              role="alert"
            >
              {t(errors.phoneNumber.message)}
            </span>
          )}
        </div>

        <div className={field}>
          <label htmlFor="provision-role" className={fieldLabel}>
            {t("membersProvisionRoleLabel")}
          </label>
          <CustomSelect
            id="provision-role"
            label={t("membersProvisionRoleLabel")}
            value={selectedRole}
            ariaInvalid={Boolean(errors.role)}
            ariaDescribedBy={errors.role ? "provision-role-error" : undefined}
            options={[
              { value: "STAFF", label: t("roleStaff") },
              { value: "ORGANIZER", label: t("roleOrganizer") },
            ]}
            onChange={(role) =>
              setValue("role", role as ProvisionableRole, {
                shouldValidate: true,
              })
            }
          />
          {errors.role?.message && (
            <span id="provision-role-error" className={fieldError} role="alert">
              {t(errors.role.message)}
            </span>
          )}
        </div>

        <div className={dialogActions}>
          <button
            type="button"
            className={btnSecondary}
            disabled={submitting}
            onClick={handleClose}
          >
            {t("cancel")}
          </button>
          <button type="submit" className={btn} disabled={submitting}>
            {t(
              submitting
                ? "membersProvisionSubmitting"
                : "membersProvisionSubmit",
            )}
          </button>
        </div>
      </form>
    </dialog>
  );
}
