import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate, useSearchParams } from "react-router";
import {
  studentRegistrationSchema,
  type StudentRegistration,
} from "../model/registration";
import { AccessError } from "../services/contract";
import { useAccess } from "../services/useAccess";
import { useLocale } from "../../../shared/ui/useLocale";
import { AuthLayout } from "../../../shared/ui/AuthLayout";
import { Field } from "../../../shared/ui/Field";
import { safeDestination } from "../model/access";
import {
  btnWide,
  formBackLink,
  formLinks,
  join,
  noticeError,
  subtitle,
} from "@/shared/ui/styles";

export function StudentRegistrationForm() {
  const { t } = useLocale();
  const { controller } = useAccess();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const intent = safeDestination(params.get("next") ?? "");
  const suffix = intent ? "?next=" + encodeURIComponent(intent) : "";
  const [feedback, setFeedback] = useState("");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useForm<StudentRegistration>({
    resolver: zodResolver(studentRegistrationSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  useEffect(() => {
    heading.current?.focus();
    return () => {
      controller.cancel();
    };
  }, [controller]);

  const submit = async (values: StudentRegistration) => {
    if (busy) return;
    setFeedback("");
    setRecoveryEmail("");
    setBusy(true);
    try {
      const current = await controller.registerStudent(
        values.name,
        values.email,
        values.password,
        () => true,
      );
      if (current) {
        form.reset({ name: values.name, email: values.email, password: "" });
        navigate("/verify-email" + suffix, { state: { email: values.email } });
      }
    } catch (error) {
      const kind = error instanceof AccessError ? error.kind : "unavailable";
      setFeedback(kind);
      if (kind === "duplicate" || kind === "unknownRegistration")
        setRecoveryEmail(values.email.trim());
      form.setValue("password", "");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <h1 id="page-title" tabIndex={-1} ref={heading}>
        {t("createTitle")}
      </h1>
      <p className={subtitle}>{t("createText")}</p>
      {feedback && (
        <div className={noticeError} role="alert">
          {t(feedback)}
        </div>
      )}
      {recoveryEmail && (
        <div className="mt-1 flex flex-wrap gap-x-4 text-sm font-semibold">
          <Link
            className="inline-flex min-h-9 items-center"
            to={"/verify-email" + suffix}
            state={{ email: recoveryEmail }}
          >
            {t("continueVerification")}
          </Link>
          <Link
            className="inline-flex min-h-9 items-center"
            to={"/login" + suffix}
          >
            {t("signIn")}
          </Link>
        </div>
      )}
      <form noValidate aria-busy={busy} onSubmit={form.handleSubmit(submit)}>
        <Field
          name="name"
          label="fullName"
          inputType="text"
          registration={form.register("name")}
          error={form.formState.errors.name?.message}
        />
        <Field
          name="email"
          label="email"
          registration={form.register("email")}
          error={form.formState.errors.email?.message}
        />
        <Field
          name="password"
          label="password"
          password
          registration={form.register("password")}
          error={form.formState.errors.password?.message}
          help="passwordHelp"
        />
        <div className={formLinks} />
        <button className={btnWide} disabled={busy}>
          {t(busy ? "creatingAccount" : "createAccount")}
        </button>
      </form>
      <p className={join}>
        {t("haveAccount")} <Link to={"/login" + suffix}>{t("signIn")}</Link>
      </p>
      <Link className={formBackLink} to={"/verify-email" + suffix}>
        {t("resume")}
      </Link>
    </AuthLayout>
  );
}
