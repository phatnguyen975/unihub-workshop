import type { FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";
import { field, fieldError, fieldInput, fieldLabel } from "@/shared/ui/styles";

export type PasswordField = "current" | "next" | "confirm";

export type SecuritySettingsTabProps = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  onCurrentPasswordChange: (value: string) => void;
  onNewPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  showPassword: Record<PasswordField, boolean>;
  onTogglePasswordVisibility: (field: PasswordField) => void;
  currentPasswordError?: string;
  newPasswordError?: string;
  confirmPasswordError?: string;
  busy: boolean;
  onSubmit: (event: FormEvent) => void;
};

export function SecuritySettingsTab({
  currentPassword,
  newPassword,
  confirmPassword,
  onCurrentPasswordChange,
  onNewPasswordChange,
  onConfirmPasswordChange,
  showPassword,
  onTogglePasswordVisibility,
  currentPasswordError,
  newPasswordError,
  confirmPasswordError,
  busy,
  onSubmit,
}: SecuritySettingsTabProps) {
  const { t } = useLocale();
  return (
    <section
      className="settings-card rounded-xl border border-line bg-surface p-6"
      aria-labelledby="settings-security-heading"
    >
      <div className="settings-panel-head mb-5 border-b border-line pb-4 [&_h1]:mb-1 [&_h1]:text-[1.4rem] [&_p]:text-[0.9375rem] [&_p]:text-muted">
        <h1 id="settings-security-heading">{t("settingsTabSecurity")}</h1>
        <p>{t("settingsSecuritySubtitle")}</p>
      </div>

      <form onSubmit={onSubmit} noValidate>
        <div className={field}>
          <label className={fieldLabel} htmlFor="settings-current-pw">
            {t("settingsCurrentPwLabel")}
          </label>
          <div className="settings-password-wrap relative flex items-center [&_input]:pr-11">
            <input
              className={fieldInput}
              id="settings-current-pw"
              type={showPassword.current ? "text" : "password"}
              value={currentPassword}
              onChange={(e) => onCurrentPasswordChange(e.target.value)}
              autoComplete="current-password"
            />
            <button
              type="button"
              className="settings-eye-btn absolute right-2 inline-flex items-center justify-center border-0 bg-transparent p-[0.35rem] text-muted hover:text-ink"
              aria-label={showPassword.current ? t("hide") : t("show")}
              onClick={() => onTogglePasswordVisibility("current")}
            >
              {showPassword.current ? (
                <EyeOff size={18} aria-hidden="true" />
              ) : (
                <Eye size={18} aria-hidden="true" />
              )}
            </button>
          </div>
          {currentPasswordError && (
            <p className={fieldError} role="alert">
              {currentPasswordError}
            </p>
          )}
        </div>

        <div className={field}>
          <label className={fieldLabel} htmlFor="settings-new-pw">
            {t("settingsNewPwLabel")}
          </label>
          <div className="settings-password-wrap relative flex items-center [&_input]:pr-11">
            <input
              className={fieldInput}
              id="settings-new-pw"
              type={showPassword.next ? "text" : "password"}
              value={newPassword}
              onChange={(e) => onNewPasswordChange(e.target.value)}
              autoComplete="new-password"
            />
            <button
              type="button"
              className="settings-eye-btn absolute right-2 inline-flex items-center justify-center border-0 bg-transparent p-[0.35rem] text-muted hover:text-ink"
              aria-label={showPassword.next ? t("hide") : t("show")}
              onClick={() => onTogglePasswordVisibility("next")}
            >
              {showPassword.next ? (
                <EyeOff size={18} aria-hidden="true" />
              ) : (
                <Eye size={18} aria-hidden="true" />
              )}
            </button>
          </div>
          <p className="settings-hint mt-1 text-[0.8125rem] text-muted">
            {t("settingsPwHint")}
          </p>
          {newPasswordError && (
            <p className={fieldError} role="alert">
              {newPasswordError}
            </p>
          )}
        </div>

        <div className={field}>
          <label className={fieldLabel} htmlFor="settings-confirm-pw">
            {t("settingsConfirmPwLabel")}
          </label>
          <div className="settings-password-wrap relative flex items-center [&_input]:pr-11">
            <input
              className={fieldInput}
              id="settings-confirm-pw"
              type={showPassword.confirm ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => onConfirmPasswordChange(e.target.value)}
              autoComplete="new-password"
            />
            <button
              type="button"
              className="settings-eye-btn absolute right-2 inline-flex items-center justify-center border-0 bg-transparent p-[0.35rem] text-muted hover:text-ink"
              aria-label={showPassword.confirm ? t("hide") : t("show")}
              onClick={() => onTogglePasswordVisibility("confirm")}
            >
              {showPassword.confirm ? (
                <EyeOff size={18} aria-hidden="true" />
              ) : (
                <Eye size={18} aria-hidden="true" />
              )}
            </button>
          </div>
          {confirmPasswordError && (
            <p className={fieldError} role="alert">
              {confirmPasswordError}
            </p>
          )}
        </div>

        <button
          type="submit"
          className="primary-button settings-submit-btn mt-5 w-full rounded-lg border border-brand bg-brand px-4 py-[0.7rem] font-semibold text-white hover:bg-brand-hover"
          disabled={busy}
        >
          {t("settingsUpdatePassword")}
        </button>
      </form>
    </section>
  );
}
