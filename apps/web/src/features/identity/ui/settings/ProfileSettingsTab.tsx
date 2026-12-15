import type { ChangeEvent, FormEvent } from "react";
import { useLocale } from "@/shared/ui/useLocale";
import { Avatar } from "@/shared/ui/Avatar";
import {
  btnOutline,
  field,
  fieldError,
  fieldInput,
  fieldLabel,
} from "@/shared/ui/styles";
import type { UserProfile } from "../../model/settings";

export type ProfileSettingsTabProps = {
  profile: UserProfile;
  fullName: string;
  phoneNumber: string;
  onFullNameChange: (value: string) => void;
  onPhoneNumberChange: (value: string) => void;
  fullNameError?: string;
  phoneNumberError?: string;
  avatarError?: string;
  busy: boolean;
  onSubmit: (event: FormEvent) => void;
  onAvatarChange: (event: ChangeEvent<HTMLInputElement>) => void;
};

export function ProfileSettingsTab({
  profile,
  fullName,
  phoneNumber,
  onFullNameChange,
  onPhoneNumberChange,
  fullNameError,
  phoneNumberError,
  avatarError,
  busy,
  onSubmit,
  onAvatarChange,
}: ProfileSettingsTabProps) {
  const { t } = useLocale();
  return (
    <section
      className="settings-card rounded-xl border border-line bg-surface p-6"
      aria-labelledby="settings-profile-heading"
    >
      <div className="settings-panel-head mb-5 border-b border-line pb-4 [&_h1]:mb-1 [&_h1]:text-[1.4rem] [&_p]:text-[0.9375rem] [&_p]:text-muted">
        <h1 id="settings-profile-heading">{t("settingsTabProfile")}</h1>
        <p>{t("settingsProfileSubtitle")}</p>
      </div>

      <div className="settings-avatar-row mb-5 flex flex-wrap items-center gap-4">
        <Avatar
          name={profile.fullName}
          avatarUrl={profile.avatarUrl}
          className="settings-avatar-circle size-16 bg-brand text-xl font-bold text-white"
        />
        <div>
          <label htmlFor="settings-avatar-input" className={btnOutline}>
            {t("settingsChooseAvatar")}
          </label>
          <input
            id="settings-avatar-input"
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp"
            className="sr-only"
            onChange={onAvatarChange}
          />
          <p className="settings-hint mt-1 text-[0.8125rem] text-muted">
            {t("settingsAvatarHint")}
          </p>
          {avatarError && (
            <p className={fieldError} role="alert">
              {avatarError}
            </p>
          )}
        </div>
      </div>

      <form onSubmit={onSubmit} noValidate>
        <div className="settings-form-row grid grid-cols-1 gap-4 min-[640px]:grid-cols-2">
          <div className={field}>
            <label className={fieldLabel} htmlFor="settings-email">
              {t("email")}
            </label>
            <input
              className={`${fieldInput} cursor-not-allowed`}
              id="settings-email"
              type="email"
              value={profile.email}
              readOnly
              disabled
            />
          </div>
          <div className={field}>
            <label className={fieldLabel} htmlFor="settings-role">
              {t("settingsRoleLabel")}
            </label>
            <input
              className={`${fieldInput} cursor-not-allowed`}
              id="settings-role"
              type="text"
              value={profile.role}
              readOnly
              disabled
            />
          </div>
        </div>

        <div className="settings-form-row grid grid-cols-1 gap-4 min-[640px]:grid-cols-2">
          <div className={field}>
            <label className={fieldLabel} htmlFor="settings-fullname">
              {t("settingsFullNameLabel")}
            </label>
            <input
              className={fieldInput}
              id="settings-fullname"
              type="text"
              value={fullName}
              onChange={(e) => onFullNameChange(e.target.value)}
              required
            />
            {fullNameError && (
              <p className={fieldError} role="alert">
                {fullNameError}
              </p>
            )}
          </div>
          <div className={field}>
            <label className={fieldLabel} htmlFor="settings-phone">
              {t("settingsPhoneLabel")}
            </label>
            <input
              className={fieldInput}
              id="settings-phone"
              type="tel"
              value={phoneNumber}
              onChange={(e) => onPhoneNumberChange(e.target.value)}
              placeholder="+84901234567"
            />
            {phoneNumberError && (
              <p className={fieldError} role="alert">
                {phoneNumberError}
              </p>
            )}
          </div>
        </div>

        <button
          type="submit"
          className="primary-button settings-submit-btn mt-5 w-full rounded-lg border border-brand bg-brand px-4 py-[0.7rem] font-semibold text-white hover:bg-brand-hover"
          disabled={busy}
        >
          {t("settingsSaveProfile")}
        </button>
      </form>
    </section>
  );
}
