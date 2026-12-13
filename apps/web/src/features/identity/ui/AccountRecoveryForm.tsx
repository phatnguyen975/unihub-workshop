import { useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router";
import {
  recoveryRequestSchema,
  recoveryResetSchema,
  type RecoveryRequest,
  type RecoveryReset,
} from "../model/recovery";
import { safeDestination } from "../model/access";
import { AccessError } from "../services/contract";
import { useAccess } from "../services/useAccess";
import { AuthLayout } from "../../../shared/ui/AuthLayout";
import { Field } from "../../../shared/ui/Field";
import { useLocale } from "../../../shared/ui/useLocale";
import {
  btnWide,
  formBackLink,
  formLinks,
  notice,
  subtitle,
  textAction,
} from "@/shared/ui/styles";

type Step = "request" | "reset" | "success";
type BusyAction = "request" | "reset" | "resend" | null;

export function AccountRecoveryForm() {
  const { t } = useLocale();
  const { controller } = useAccess();
  const [params] = useSearchParams();
  const intent = safeDestination(params.get("next") ?? "");
  const suffix = intent ? "?next=" + encodeURIComponent(intent) : "";

  const [step, setStep] = useState<Step>("request");
  const [attemptEmail, setAttemptEmail] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const requestForm = useForm<RecoveryRequest>({
    resolver: zodResolver(recoveryRequestSchema),
    defaultValues: { email: "" },
  });
  const resetForm = useForm<RecoveryReset>({
    resolver: zodResolver(recoveryResetSchema),
    defaultValues: { code: "", newPassword: "" },
  });

  useEffect(() => {
    heading.current?.focus();
    return () => controller.cancel();
  }, [controller, step]);

  const submitRequest = async ({ email }: RecoveryRequest) => {
    if (busyAction) return;
    setBusyAction("request");
    setFeedback("");
    try {
      const current = await controller.requestPasswordReset(email, () => true);
      if (current) {
        setAttemptEmail(email);
        resetForm.reset({ code: "", newPassword: "" });
        setStep("reset");
      }
    } catch (error) {
      setFeedback(error instanceof AccessError ? error.kind : "unavailable");
    } finally {
      setBusyAction(null);
    }
  };

  const submitReset = async ({ code, newPassword }: RecoveryReset) => {
    if (busyAction || !attemptEmail) return;
    setBusyAction("reset");
    setFeedback("");
    try {
      const current = await controller.resetPassword(
        attemptEmail,
        code,
        newPassword,
        () => true,
      );
      if (current) {
        resetForm.reset({ code: "", newPassword: "" });
        setStep("success");
      }
    } catch (error) {
      setFeedback(error instanceof AccessError ? error.kind : "unavailable");
    } finally {
      setBusyAction(null);
    }
  };

  const resend = async () => {
    if (busyAction || !attemptEmail) return;
    setBusyAction("resend");
    setFeedback("");
    try {
      const current = await controller.resendPasswordReset(
        attemptEmail,
        () => true,
      );
      if (current) {
        resetForm.setValue("code", "");
        setFeedback("recoverySent");
      }
    } catch (error) {
      setFeedback(error instanceof AccessError ? error.kind : "unavailable");
    } finally {
      setBusyAction(null);
    }
  };

  const changeEmail = () => {
    controller.cancel();
    setFeedback("");
    resetForm.reset({ code: "", newPassword: "" });
    setStep("request");
  };

  if (step === "success") {
    return (
      <AuthLayout>
        <h1 ref={heading} id="page-title" tabIndex={-1}>
          {t("recoverySuccessTitle")}
        </h1>
        <p className={subtitle}>{t("recoverySuccessText")}</p>
        <Link className={btnWide} to={"/login" + suffix}>
          {t("continueSignIn")}
        </Link>
      </AuthLayout>
    );
  }

  if (step === "reset") {
    return (
      <AuthLayout>
        <h1 ref={heading} id="page-title" tabIndex={-1}>
          {t("recoveryResetTitle")}
        </h1>
        <p className={subtitle}>
          {t("recoveryResetText")} <strong>{attemptEmail}</strong>
          {t("recoveryResetTextSuffix")}
        </p>
        {feedback && (
          <p className={notice} role="status">
            {t(feedback)}
          </p>
        )}
        <form
          onSubmit={resetForm.handleSubmit(submitReset)}
          noValidate
          aria-busy={busyAction !== null}
        >
          <Field
            name="code"
            label={t("verificationCode")}
            error={resetForm.formState.errors.code?.message}
            registration={resetForm.register("code")}
          />
          <Field
            name="newPassword"
            label={t("newPassword")}
            password
            help={t("passwordHelp")}
            error={resetForm.formState.errors.newPassword?.message}
            registration={resetForm.register("newPassword")}
          />
          <button
            className={`${btnWide} mt-4!`}
            type="submit"
            disabled={busyAction !== null}
          >
            {busyAction === "reset" ? t("working") : t("resetPassword")}
          </button>
        </form>
        <div className="mt-3! flex items-center justify-center gap-4">
          <button
            type="button"
            className="cursor-pointer border-0 bg-transparent p-0 text-sm font-medium text-brand hover:underline"
            disabled={busyAction !== null}
            onClick={resend}
          >
            {busyAction === "resend" ? t("working") : t("resendCode")}
          </button>
          <button
            type="button"
            className="cursor-pointer border-0 bg-transparent p-0 text-sm font-medium text-brand hover:underline"
            disabled={busyAction !== null}
            onClick={changeEmail}
          >
            {t("changeEmail")}
          </button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h1 ref={heading} id="page-title" tabIndex={-1}>
        {t("recoveryTitle")}
      </h1>
      <p className={subtitle}>{t("recoveryRequestText")}</p>
      {feedback && (
        <p className={notice} role="status">
          {t(feedback)}
        </p>
      )}
      {controller.storageFailed() && (
        <p className={notice} role="status">
          {t("storage")}
        </p>
      )}
      <form
        onSubmit={requestForm.handleSubmit(submitRequest)}
        noValidate
        aria-busy={busyAction !== null}
      >
        <Field
          name="email"
          label={t("email")}
          inputType="email"
          error={requestForm.formState.errors.email?.message}
          registration={requestForm.register("email")}
        />
        <button
          className={`${btnWide} mt-4!`}
          type="submit"
          disabled={busyAction !== null}
        >
          {busyAction === "request" ? t("working") : t("sendResetCode")}
        </button>
      </form>
      {feedback === "unknownResetRequest" && (
        <div className={`${formLinks} mt-4!`}>
          <button
            type="button"
            className={textAction}
            onClick={() => {
              const email = requestForm.getValues("email").trim();
              if (email) {
                setAttemptEmail(email);
                setFeedback("");
                setStep("reset");
              }
            }}
          >
            {t("continueToReset")}
          </button>
        </div>
      )}
      <Link className={`${formBackLink} mt-6!`} to={"/login" + suffix}>
        {t("backLogin")}
      </Link>
    </AuthLayout>
  );
}
