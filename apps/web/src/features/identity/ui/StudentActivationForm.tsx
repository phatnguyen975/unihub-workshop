import { useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  Link,
  useLocation,
  useNavigate,
  useNavigationType,
  useSearchParams,
} from "react-router";
import { z } from "zod";
import { activationCodeSchema } from "../model/registration";
import { safeDestination } from "../model/access";
import { AccessError } from "../services/contract";
import { useAccess } from "../services/useAccess";
import { AuthLayout } from "../../../shared/ui/AuthLayout";
import { Field } from "../../../shared/ui/Field";
import { useLocale } from "../../../shared/ui/useLocale";
import {
  btnWide,
  field as fieldClass,
  fieldError,
  fieldInput,
  fieldLabel,
  formBackLink,
  formLinks,
  noticeError,
  noticeSuccess,
  subtitle,
  textAction,
} from "@/shared/ui/styles";

type ActivationForm = { code: string };
type ResumeForm = { email: string };
type BusyAction = "verify" | "resend" | null;
const formSchema = z.object({ code: activationCodeSchema });
const resumeSchema = z.object({
  email: z.string().trim().email("emailInvalid").max(254, "emailInvalid"),
});

export function StudentActivationForm() {
  const { t } = useLocale();
  const { controller } = useAccess();
  const location = useLocation();
  const navigationType = useNavigationType();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const email =
    navigationType === "PUSH"
      ? ((location.state as { email?: string } | null)?.email?.trim() ?? "")
      : "";
  const intent = safeDestination(params.get("next") ?? "");
  const suffix = intent ? "?next=" + encodeURIComponent(intent) : "";
  const [feedback, setFeedback] = useState("");
  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const [activated, setActivated] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useForm<ActivationForm>({
    resolver: zodResolver(formSchema),
    defaultValues: { code: "" },
  });
  const resume = useForm<ResumeForm>({
    resolver: zodResolver(resumeSchema),
    defaultValues: { email: "" },
  });

  useEffect(() => {
    heading.current?.focus();
    return () => controller.cancel();
  }, [controller]);

  useEffect(() => {
    if (activated) heading.current?.focus();
  }, [activated]);

  const verify = async ({ code }: ActivationForm) => {
    if (busyAction || !email) return;
    setBusyAction("verify");
    setFeedback("");
    try {
      const current = await controller.activateStudent(email, code, () => true);
      if (current) {
        form.reset({ code: "" });
        setActivated(true);
      }
    } catch (error) {
      const kind = error instanceof AccessError ? error.kind : "unavailable";
      setFeedback(kind);
      if (kind === "active") setActivated(true);
    } finally {
      setBusyAction(null);
    }
  };

  const resend = async () => {
    if (busyAction || !email) return;
    setBusyAction("resend");
    setFeedback("");
    try {
      const current = await controller.resendStudentActivation(
        email,
        () => true,
      );
      if (current) {
        form.reset({ code: "" });
        setFeedback("sent");
      }
    } catch (error) {
      const kind = error instanceof AccessError ? error.kind : "unavailable";
      setFeedback(kind);
      if (kind === "active") setActivated(true);
      if (kind === "unknownResend") form.reset({ code: "" });
    } finally {
      setBusyAction(null);
    }
  };

  const continueWithEmail = ({ email: nextEmail }: ResumeForm) => {
    navigate("/verify-email" + suffix, {
      state: { email: nextEmail.trim() },
    });
  };

  if (activated)
    return (
      <AuthLayout>
        <div className="flex flex-col items-center px-0 pt-2 pb-1 text-center">
          <div
            className="mb-[18px] grid size-16 place-items-center rounded-full bg-tint text-[30px] font-bold text-success"
            aria-hidden="true"
          >
            ✓
          </div>
          <h1 id="page-title" tabIndex={-1} ref={heading} className="sr-only">
            {t("activationSuccessTitle")}
          </h1>
          <p className="mb-6 max-w-[34ch] text-[1.05rem] text-muted">
            {t(
              feedback === "active"
                ? "activationAlreadyActive"
                : "activationSuccessText",
            )}
          </p>
          <Link className={`${btnWide} max-w-[320px]`} to={"/login" + suffix}>
            {t("continueToSignIn")}
          </Link>
        </div>
      </AuthLayout>
    );

  if (!email)
    return (
      <AuthLayout>
        <h1 id="page-title" tabIndex={-1} ref={heading}>
          {t("resumeTitle")}
        </h1>
        <p className={subtitle}>{t("resumeText")}</p>
        <form noValidate onSubmit={resume.handleSubmit(continueWithEmail)}>
          <Field
            name="email"
            label="email"
            registration={resume.register("email")}
            error={resume.formState.errors.email?.message}
          />
          <div className={formLinks} />
          <button className={btnWide}>{t("continue")}</button>
        </form>
        <Link className={formBackLink} to={"/login" + suffix}>
          {t("backLogin")}
        </Link>
      </AuthLayout>
    );

  const isInfo = feedback === "sent";
  const recoverable = [
    "missingAccount",
    "unknownRegistration",
    "unknownActivation",
  ].includes(feedback);

  return (
    <AuthLayout>
      <h1 id="page-title" tabIndex={-1} ref={heading}>
        {t("verifyTitle")}
      </h1>
      <p className={subtitle}>
        {t("activationPrompt")}{" "}
        <span className="font-[650] break-words text-ink">{email}</span>.
      </p>
      {feedback && (
        <div
          className={isInfo ? noticeSuccess : noticeError}
          role={isInfo ? "status" : "alert"}
        >
          {t(feedback)}
        </div>
      )}
      <form
        noValidate
        aria-busy={!!busyAction}
        onSubmit={form.handleSubmit(verify)}
      >
        <div className={fieldClass}>
          <label className={fieldLabel} htmlFor="activation-code">
            {t("activationCode")}
          </label>
          <input
            id="activation-code"
            className={fieldInput}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={32}
            disabled={!!busyAction}
            aria-invalid={!!form.formState.errors.code}
            aria-describedby="activation-code-error"
            {...form.register("code")}
          />
          <span className={fieldError} id="activation-code-error">
            {form.formState.errors.code
              ? t(form.formState.errors.code.message ?? "invalidCode")
              : ""}
          </span>
        </div>
        <button className={`${btnWide} mt-5`} disabled={!!busyAction}>
          {t(busyAction === "verify" ? "verifyingCode" : "verifyEmail")}
        </button>
      </form>
      <div className="mt-5 border-t border-line pt-4 text-center text-sm text-muted">
        <p className="m-0 border-0 p-0 text-center">
          {t("noCode")}{" "}
          <button
            type="button"
            className={`${textAction} mt-0 min-h-9`}
            disabled={!!busyAction}
            onClick={() => void resend()}
          >
            {t(busyAction === "resend" ? "requestingCode" : "resendCode")}
          </button>
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-[18px] gap-y-2 text-sm">
          {recoverable && feedback === "unknownActivation" && (
            <Link
              className="inline-flex min-h-9 items-center font-semibold"
              to={"/login" + suffix}
            >
              {t("signIn")}
            </Link>
          )}
          {recoverable && (
            <Link
              className="inline-flex min-h-9 items-center font-semibold"
              to={"/verify-email" + suffix}
              state={null}
            >
              {t("startNewVerification")}
            </Link>
          )}
          {recoverable && feedback === "missingAccount" && (
            <Link
              className="inline-flex min-h-9 items-center font-semibold"
              to={"/register" + suffix}
            >
              {t("createAccount")}
            </Link>
          )}
          <Link
            className="inline-flex min-h-9 items-center"
            to={"/verify-email" + suffix}
            state={null}
          >
            {t("changeEmail")}
          </Link>
          <Link
            className="inline-flex min-h-9 items-center"
            to={"/login" + suffix}
          >
            {t("backLogin")}
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
