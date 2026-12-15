import { useLocale } from "@/shared/ui/useLocale";
import { btnDanger, btnOutline } from "@/shared/ui/styles";
import type { ActiveSession } from "../../model/settings";

export type SessionsSettingsTabProps = {
  sessions: ActiveSession[];
  hasMore: boolean;
  busy: boolean;
  onLoadMore: () => void;
  onRevokeSingle: (session: ActiveSession) => void;
  onRevokeAll: () => void;
};

export function SessionsSettingsTab({
  sessions,
  hasMore,
  busy,
  onLoadMore,
  onRevokeSingle,
  onRevokeAll,
}: SessionsSettingsTabProps) {
  const { t } = useLocale();
  return (
    <section
      className="settings-card rounded-xl border border-line bg-surface p-6"
      aria-labelledby="settings-sessions-heading"
    >
      <div className="settings-sessions-head mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4 [&_h1]:mb-1 [&_h1]:text-[1.4rem] [&_p]:text-[0.9375rem] [&_p]:text-muted">
        <div>
          <h1 id="settings-sessions-heading">{t("settingsTabSessions")}</h1>
          <p>{t("settingsSessionsSubtitle")}</p>
        </div>
        <button
          type="button"
          className={btnDanger}
          disabled={
            busy || sessions.filter((s) => !s.isCurrentSession).length === 0
          }
          onClick={onRevokeAll}
        >
          {t("settingsRevokeAll")}
        </button>
      </div>

      <ul className="settings-session-list m-0 flex list-none flex-col gap-3 p-0">
        {sessions.map((s) => (
          <li
            key={s.id}
            className="settings-session-item flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line p-[0.875rem]"
          >
            <div>
              <div>
                <strong>{s.deviceInfo}</strong>
                {s.isCurrentSession && (
                  <span className="settings-current-badge ml-2 inline-block w-fit rounded-full bg-tint px-2 py-[0.1rem] text-xs font-bold text-brand">
                    {t("settingsCurrentSession")}
                  </span>
                )}
              </div>
              <div className="settings-session-meta text-sm text-muted">
                IP: {s.ipAddress} · {new Date(s.createdAt).toLocaleString()}
              </div>
            </div>
            <button
              type="button"
              className={btnDanger}
              disabled={busy}
              onClick={() => onRevokeSingle(s)}
            >
              {t("settingsRevoke")}
            </button>
          </li>
        ))}
      </ul>

      {sessions.length <= 1 && (
        <p className="settings-hint mt-1 text-[0.8125rem] text-muted">
          {t("settingsOnlyCurrentSession")}
        </p>
      )}

      {hasMore && (
        <div className="settings-load-more-wrap mt-5 flex justify-center">
          <button
            type="button"
            className={btnOutline}
            disabled={busy}
            onClick={() => void onLoadMore()}
          >
            {t("settingsLoadMore")}
          </button>
        </div>
      )}
    </section>
  );
}
