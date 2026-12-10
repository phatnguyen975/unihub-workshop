import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Eye, EyeOff } from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";
import { useAccess } from "../services/useAccess";
import {
  SettingsServiceError,
  validateAvatarFile,
  validatePasswordChange,
  validateProfileInput,
  type ActiveSession,
  type UserProfile,
} from "../model/settings";

type TabId = "profile" | "security" | "sessions";

const SESSIONS_PAGE_SIZE = 2;

export function AccountSettingsPanel() {
  const { t } = useLocale();
  const navigate = useNavigate();
  const { state, controller } = useAccess();
  const settings = controller.settings;
  const identity = state.kind === "authenticated" ? state.identity : null;

  const [tab, setTab] = useState<TabId>("profile");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [profileErrors, setProfileErrors] = useState<{
    fullName?: string;
    phoneNumber?: string;
    avatar?: string;
  }>({});

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [pwErrors, setPwErrors] = useState<{
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  }>({});

  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [hasMoreSessions, setHasMoreSessions] = useState(false);
  const [sessionCursor, setSessionCursor] = useState<string | null>(null);
  const [loadVersion, setLoadVersion] = useState(0);
  const [pendingRevoke, setPendingRevoke] = useState<
    { type: "single"; session: ActiveSession } | { type: "all" } | null
  >(null);
  const confirmDialog = useRef<HTMLDialogElement>(null);

  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSettingsError = (err: unknown) => {
    if (err instanceof SettingsServiceError && err.code === "SESSION_EXPIRED") {
      controller.expireSession();
      return;
    }
    setBanner({ type: "error", text: t("settingsGenericError") });
  };

  useEffect(() => {
    if (!identity || !settings) return;
    let active = true;
    void (async () => {
      const [profileResult, sessionsResult] = await Promise.allSettled([
        settings.getProfile(identity),
        settings.listSessions(identity, SESSIONS_PAGE_SIZE),
      ]);
      if (!active) return;

      let failed = false;
      if (profileResult.status === "fulfilled") {
        const p = profileResult.value;
        setProfile(p);
        setFullName(p.fullName);
        setPhoneNumber(p.phoneNumber ?? "");
      } else if (isSessionExpired(profileResult.reason)) {
        controller.expireSession();
        return;
      } else {
        failed = true;
      }

      if (sessionsResult.status === "fulfilled") {
        const page = sessionsResult.value;
        setSessions(page.items);
        setHasMoreSessions(page.hasMore);
        setSessionCursor(page.nextCursor);
      } else if (isSessionExpired(sessionsResult.reason)) {
        controller.expireSession();
        return;
      } else {
        failed = true;
      }

      if (failed) setBanner({ type: "error", text: t("settingsGenericError") });
    })();
    return () => {
      active = false;
    };
  }, [identity, settings, loadVersion, t, controller]);

  if (!identity || !settings) {
    return null;
  }

  if (!profile) {
    return (
      <div className="account-settings-page">
        {banner && (
          <div
            className={`settings-banner ${banner.type === "success" ? "is-success" : "is-error"}`}
            role="status"
            aria-live="polite"
          >
            <span>{banner.text}</span>{" "}
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setBanner(null);
                setLoadVersion((value) => value + 1);
              }}
            >
              {t("retry")}
            </button>
          </div>
        )}
      </div>
    );
  }

  const initials = (profile.fullName || "U")
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0].toUpperCase())
    .join("");

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBanner(null);
    const check = validateProfileInput(fullName, phoneNumber);
    if (!check.valid) {
      setProfileErrors({
        fullName: check.errors.fullName ? t(check.errors.fullName) : undefined,
        phoneNumber: check.errors.phoneNumber
          ? t(check.errors.phoneNumber)
          : undefined,
      });
      return;
    }
    setProfileErrors({});
    setBusy(true);
    try {
      const updated = await settings.updateProfile(identity, {
        fullName: check.fullName,
        phoneNumber: check.phoneNumber,
      });
      setProfile(updated);
      controller.updateIdentityName(updated.fullName);
      setBanner({ type: "success", text: t("settingsProfileSaved") });
    } catch (err) {
      handleSettingsError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || busy) return;
    setBanner(null);
    const errKey = validateAvatarFile(file);
    if (errKey) {
      setProfileErrors((prev) => ({ ...prev, avatar: t(errKey) }));
      return;
    }
    setProfileErrors((prev) => ({ ...prev, avatar: undefined }));
    setBusy(true);
    try {
      const updated = await settings.uploadAvatar(identity, file);
      setProfile(updated);
      setBanner({ type: "success", text: t("settingsAvatarSaved") });
    } catch (err) {
      handleSettingsError(err);
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBanner(null);
    const check = validatePasswordChange(
      currentPassword,
      newPassword,
      confirmPassword,
    );
    if (!check.valid) {
      setPwErrors({
        currentPassword: check.errors.currentPassword
          ? t(check.errors.currentPassword)
          : undefined,
        newPassword: check.errors.newPassword
          ? t(check.errors.newPassword)
          : undefined,
        confirmPassword: check.errors.confirmPassword
          ? t(check.errors.confirmPassword)
          : undefined,
      });
      return;
    }
    setPwErrors({});
    setBusy(true);
    try {
      await settings.changePassword(identity, currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      await refreshSessions();
      setBanner({ type: "success", text: t("settingsPasswordSaved") });
    } catch (err) {
      if (
        err instanceof SettingsServiceError &&
        err.code === "WRONG_CURRENT_PASSWORD"
      ) {
        setPwErrors({ currentPassword: t("settingsWrongCurrentPassword") });
      } else {
        handleSettingsError(err);
      }
    } finally {
      setBusy(false);
    }
  };

  const refreshSessions = async () => {
    const page = await settings.listSessions(identity, SESSIONS_PAGE_SIZE);
    setSessions(page.items);
    setHasMoreSessions(page.hasMore);
    setSessionCursor(page.nextCursor);
  };

  const loadMoreSessions = async () => {
    if (busy || !sessionCursor) return;
    setBusy(true);
    setBanner(null);
    try {
      const page = await settings.listSessions(
        identity,
        SESSIONS_PAGE_SIZE,
        sessionCursor,
      );
      setSessions((previous) => {
        const seen = new Set(previous.map((session) => session.id));
        return [
          ...previous,
          ...page.items.filter((session) => !seen.has(session.id)),
        ];
      });
      setHasMoreSessions(page.hasMore);
      setSessionCursor(page.nextCursor);
    } catch (err) {
      handleSettingsError(err);
    } finally {
      setBusy(false);
    }
  };

  const openRevokeDialog = (
    action: { type: "single"; session: ActiveSession } | { type: "all" },
  ) => {
    setPendingRevoke(action);
    confirmDialog.current?.showModal();
  };

  const confirmRevoke = async () => {
    confirmDialog.current?.close();
    if (!pendingRevoke || busy) return;
    setBusy(true);
    setBanner(null);
    try {
      if (pendingRevoke.type === "single") {
        const res = await settings.revokeSession(
          identity,
          pendingRevoke.session.id,
        );
        if (res.revokedCurrent) {
          await controller.logout();
          navigate("/login", { replace: true });
          return;
        }
        setBanner({ type: "success", text: t("settingsSessionRevoked") });
      } else {
        await settings.revokeAllOtherSessions(identity);
        setBanner({ type: "success", text: t("settingsAllOtherRevoked") });
      }
      await refreshSessions();
    } catch (err) {
      handleSettingsError(err);
    } finally {
      setPendingRevoke(null);
      setBusy(false);
    }
  };

  return (
    <div className="account-settings-page">
      {banner && (
        <div
          className={`settings-banner ${banner.type === "success" ? "is-success" : "is-error"}`}
          role="status"
          aria-live="polite"
        >
          {banner.text}
        </div>
      )}

      <div className="account-layout">
        <aside className="account-sidebar" aria-label={t("settingsNavLabel")}>
          <div className="sidebar-profile">
            <div className="settings-avatar-circle" aria-hidden="true">
              {profile.avatarUrl ? (
                <img src={profile.avatarUrl} alt="" />
              ) : (
                initials
              )}
            </div>
            <div className="sidebar-profile-info">
              <strong>{profile.fullName}</strong>
              <span className="settings-role-badge">{profile.role}</span>
            </div>
          </div>

          <nav className="sidebar-nav" aria-label={t("settingsNavLabel")}>
            <button
              type="button"
              className={`sidebar-tab${tab === "profile" ? " active" : ""}`}
              onClick={() => setTab("profile")}
            >
              {t("settingsTabProfile")}
            </button>
            <button
              type="button"
              className={`sidebar-tab${tab === "security" ? " active" : ""}`}
              onClick={() => setTab("security")}
            >
              {t("settingsTabSecurity")}
            </button>
            <button
              type="button"
              className={`sidebar-tab${tab === "sessions" ? " active" : ""}`}
              onClick={() => setTab("sessions")}
            >
              {t("settingsTabSessions")}
            </button>
          </nav>
        </aside>

        <div className="account-content">
          {tab === "profile" && (
            <section
              className="settings-card"
              aria-labelledby="settings-profile-heading"
            >
              <div className="settings-panel-head">
                <h1 id="settings-profile-heading">{t("settingsTabProfile")}</h1>
                <p>{t("settingsProfileSubtitle")}</p>
              </div>

              <div className="settings-avatar-row">
                <div className="settings-avatar-circle lg" aria-hidden="true">
                  {profile.avatarUrl ? (
                    <img src={profile.avatarUrl} alt="" />
                  ) : (
                    initials
                  )}
                </div>
                <div>
                  <label
                    htmlFor="settings-avatar-input"
                    className="btn-outline"
                  >
                    {t("settingsChooseAvatar")}
                  </label>
                  <input
                    id="settings-avatar-input"
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    className="sr-only"
                    onChange={handleAvatarChange}
                  />
                  <p className="settings-hint">{t("settingsAvatarHint")}</p>
                  {profileErrors.avatar && (
                    <p className="field-error" role="alert">
                      {profileErrors.avatar}
                    </p>
                  )}
                </div>
              </div>

              <form onSubmit={handleProfileSubmit} noValidate>
                <div className="settings-form-row">
                  <div className="field">
                    <label htmlFor="settings-email">{t("email")}</label>
                    <input
                      id="settings-email"
                      type="email"
                      value={profile.email}
                      readOnly
                      disabled
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="settings-role">
                      {t("settingsRoleLabel")}
                    </label>
                    <input
                      id="settings-role"
                      type="text"
                      value={profile.role}
                      readOnly
                      disabled
                    />
                  </div>
                </div>

                <div className="settings-form-row">
                  <div className="field">
                    <label htmlFor="settings-fullname">
                      {t("settingsFullNameLabel")}
                    </label>
                    <input
                      id="settings-fullname"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                    {profileErrors.fullName && (
                      <p className="field-error" role="alert">
                        {profileErrors.fullName}
                      </p>
                    )}
                  </div>
                  <div className="field">
                    <label htmlFor="settings-phone">
                      {t("settingsPhoneLabel")}
                    </label>
                    <input
                      id="settings-phone"
                      type="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+84901234567"
                    />
                    {profileErrors.phoneNumber && (
                      <p className="field-error" role="alert">
                        {profileErrors.phoneNumber}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  className="primary-button settings-submit-btn"
                  disabled={busy}
                >
                  {t("settingsSaveProfile")}
                </button>
              </form>
            </section>
          )}

          {tab === "security" && (
            <section
              className="settings-card"
              aria-labelledby="settings-security-heading"
            >
              <div className="settings-panel-head">
                <h1 id="settings-security-heading">
                  {t("settingsTabSecurity")}
                </h1>
                <p>{t("settingsSecuritySubtitle")}</p>
              </div>

              <form onSubmit={handlePasswordSubmit} noValidate>
                <div className="field">
                  <label htmlFor="settings-current-pw">
                    {t("settingsCurrentPwLabel")}
                  </label>
                  <div className="settings-password-wrap">
                    <input
                      id="settings-current-pw"
                      type={showPw.current ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      className="settings-eye-btn"
                      aria-label={showPw.current ? t("hide") : t("show")}
                      onClick={() =>
                        setShowPw((p) => ({ ...p, current: !p.current }))
                      }
                    >
                      {showPw.current ? (
                        <EyeOff size={18} aria-hidden="true" />
                      ) : (
                        <Eye size={18} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {pwErrors.currentPassword && (
                    <p className="field-error" role="alert">
                      {pwErrors.currentPassword}
                    </p>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="settings-new-pw">
                    {t("settingsNewPwLabel")}
                  </label>
                  <div className="settings-password-wrap">
                    <input
                      id="settings-new-pw"
                      type={showPw.next ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="settings-eye-btn"
                      aria-label={showPw.next ? t("hide") : t("show")}
                      onClick={() =>
                        setShowPw((p) => ({ ...p, next: !p.next }))
                      }
                    >
                      {showPw.next ? (
                        <EyeOff size={18} aria-hidden="true" />
                      ) : (
                        <Eye size={18} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <p className="settings-hint">{t("settingsPwHint")}</p>
                  {pwErrors.newPassword && (
                    <p className="field-error" role="alert">
                      {pwErrors.newPassword}
                    </p>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="settings-confirm-pw">
                    {t("settingsConfirmPwLabel")}
                  </label>
                  <div className="settings-password-wrap">
                    <input
                      id="settings-confirm-pw"
                      type={showPw.confirm ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="settings-eye-btn"
                      aria-label={showPw.confirm ? t("hide") : t("show")}
                      onClick={() =>
                        setShowPw((p) => ({ ...p, confirm: !p.confirm }))
                      }
                    >
                      {showPw.confirm ? (
                        <EyeOff size={18} aria-hidden="true" />
                      ) : (
                        <Eye size={18} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {pwErrors.confirmPassword && (
                    <p className="field-error" role="alert">
                      {pwErrors.confirmPassword}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="primary-button settings-submit-btn"
                  disabled={busy}
                >
                  {t("settingsUpdatePassword")}
                </button>
              </form>
            </section>
          )}

          {tab === "sessions" && (
            <section
              className="settings-card"
              aria-labelledby="settings-sessions-heading"
            >
              <div className="settings-sessions-head">
                <div>
                  <h1 id="settings-sessions-heading">
                    {t("settingsTabSessions")}
                  </h1>
                  <p>{t("settingsSessionsSubtitle")}</p>
                </div>
                <button
                  type="button"
                  className="btn-danger"
                  disabled={
                    busy ||
                    sessions.filter((s) => !s.isCurrentSession).length === 0
                  }
                  onClick={() => openRevokeDialog({ type: "all" })}
                >
                  {t("settingsRevokeAll")}
                </button>
              </div>

              <ul className="settings-session-list">
                {sessions.map((s) => (
                  <li key={s.id} className="settings-session-item">
                    <div>
                      <div>
                        <strong>{s.deviceInfo}</strong>
                        {s.isCurrentSession && (
                          <span className="settings-current-badge">
                            {t("settingsCurrentSession")}
                          </span>
                        )}
                      </div>
                      <div className="settings-session-meta">
                        IP: {s.ipAddress} ·{" "}
                        {new Date(s.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-danger"
                      disabled={busy}
                      onClick={() =>
                        openRevokeDialog({ type: "single", session: s })
                      }
                    >
                      {t("settingsRevoke")}
                    </button>
                  </li>
                ))}
              </ul>

              {sessions.length <= 1 && (
                <p className="settings-hint">
                  {t("settingsOnlyCurrentSession")}
                </p>
              )}

              {hasMoreSessions && (
                <div className="settings-load-more-wrap">
                  <button
                    type="button"
                    className="btn-outline"
                    disabled={busy}
                    onClick={() => void loadMoreSessions()}
                  >
                    {t("settingsLoadMore")}
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      <dialog ref={confirmDialog} aria-labelledby="settings-confirm-title">
        <h2 id="settings-confirm-title">{t("settingsConfirmTitle")}</h2>
        <p>
          {pendingRevoke?.type === "all"
            ? t("settingsConfirmRevokeAll")
            : pendingRevoke?.session.isCurrentSession
              ? t("settingsConfirmRevokeCurrent")
              : t("settingsConfirmRevokeSingle")}
        </p>
        <div className="settings-dialog-actions">
          <button
            type="button"
            className="btn-outline"
            onClick={() => confirmDialog.current?.close()}
          >
            {t("cancel")}
          </button>
          <button type="button" className="btn-danger" onClick={confirmRevoke}>
            {t("settingsRevoke")}
          </button>
        </div>
      </dialog>
    </div>
  );
}

function isSessionExpired(error: unknown) {
  return (
    error instanceof SettingsServiceError && error.code === "SESSION_EXPIRED"
  );
}
