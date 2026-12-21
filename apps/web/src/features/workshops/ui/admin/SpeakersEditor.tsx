import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";
import {
  btnDanger,
  btnOutline,
  fieldError,
  fieldInput,
  fieldLabel,
} from "@/shared/ui/styles";
import { MAX_SPEAKERS, type DraftFormValues } from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";
import { MediaUploadField } from "./MediaUploadField";

export type SpeakerFormItem = DraftFormValues["speakers"][number];

export interface SpeakersEditorProps {
  speakers: SpeakerFormItem[];
  service: AdminWorkshopService;
  onChange: (next: SpeakerFormItem[]) => void;
  onSessionExpired: () => void;
  sectionError?: string;
  speakerErrors?: Record<number, Record<string, string>>;
  errorText: (code: string | undefined) => string | undefined;
}

export function SpeakersEditor({
  speakers,
  service,
  onChange,
  onSessionExpired,
  sectionError,
  speakerErrors,
  errorText,
}: SpeakersEditorProps) {
  const { t } = useLocale();

  const updateAt = (index: number, patch: Partial<SpeakerFormItem>) => {
    onChange(
      speakers.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  };

  const addSpeaker = () => {
    if (speakers.length >= MAX_SPEAKERS) return;
    onChange([
      ...speakers,
      { name: "", email: "", bio: "", avatarUrl: "", linkedinUrl: "" },
    ]);
  };

  const removeAt = (index: number) => {
    onChange(speakers.filter((_, i) => i !== index));
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= speakers.length) return;
    const next = [...speakers];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <fieldset className="space-y-4 rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <legend className="text-base font-semibold">
          {t("adminWorkshopEditorSpeakers")} ({speakers.length}/{MAX_SPEAKERS})
        </legend>
        <button
          type="button"
          className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-field-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-tint disabled:opacity-60"
          disabled={speakers.length >= MAX_SPEAKERS}
          onClick={addSpeaker}
        >
          <Plus size={14} aria-hidden="true" />
          {t("adminWorkshopEditorAddSpeaker")}
        </button>
      </div>

      {sectionError && (
        <p className={fieldError} role="alert">
          {errorText(sectionError)}
        </p>
      )}

      {speakers.length > 0 && (
        <div className="space-y-4">
          {speakers.map((speaker, index) => {
            const errs = speakerErrors?.[index] ?? {};
            return (
              <div
                key={index}
                className="space-y-4 rounded-xl border border-line bg-canvas/40 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold">
                    #{index + 1} {speaker.name.trim() || ""}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      className={`${btnOutline} min-h-8 px-2 py-1 text-xs transition-colors hover:bg-tint`}
                      aria-label={`${t("adminWorkshopEditorMoveUp")} #${index + 1}`}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={`${btnOutline} min-h-8 px-2 py-1 text-xs transition-colors hover:bg-tint`}
                      aria-label={`${t("adminWorkshopEditorMoveDown")} #${index + 1}`}
                      disabled={index === speakers.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={`${btnDanger} min-h-8 gap-1 px-2.5 py-1 text-xs transition-colors hover:bg-danger/10`}
                      aria-label={`${t("adminWorkshopEditorRemoveSpeaker")} #${index + 1}`}
                      onClick={() => removeAt(index)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      {t("adminWorkshopEditorRemoveSpeaker")}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-5 min-[651px]:flex-row min-[651px]:items-center">
                  <div className="shrink-0">
                    <MediaUploadField
                      label={t("adminWorkshopEditorSpeakerAvatar")}
                      value={speaker.avatarUrl}
                      assetType="SPEAKER_AVATAR"
                      service={service}
                      compact
                      externalError={errorText(errs.avatarUrl)}
                      onSessionExpired={onSessionExpired}
                      onChange={(url) => updateAt(index, { avatarUrl: url })}
                    />
                  </div>
                  <div className="grid flex-1 grid-cols-1 gap-4 min-[651px]:grid-cols-2">
                    <div>
                      <label
                        htmlFor={`speaker-name-${index}`}
                        className={fieldLabel}
                      >
                        {t("adminWorkshopEditorSpeakerName")}{" "}
                        <span className="text-danger" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <input
                        id={`speaker-name-${index}`}
                        type="text"
                        className={`${fieldInput} text-sm`}
                        maxLength={200}
                        value={speaker.name}
                        aria-invalid={errs.name ? "true" : undefined}
                        onChange={(e) =>
                          updateAt(index, { name: e.target.value })
                        }
                      />
                      {errs.name && (
                        <span className={fieldError} role="alert">
                          {errorText(errs.name)}
                        </span>
                      )}
                    </div>
                    <div>
                      <label
                        htmlFor={`speaker-email-${index}`}
                        className={fieldLabel}
                      >
                        {t("adminWorkshopEditorSpeakerEmail")}{" "}
                        <span className="text-danger" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <input
                        id={`speaker-email-${index}`}
                        type="email"
                        className={`${fieldInput} text-sm`}
                        maxLength={255}
                        value={speaker.email}
                        aria-invalid={errs.email ? "true" : undefined}
                        onChange={(e) =>
                          updateAt(index, { email: e.target.value })
                        }
                      />
                      {errs.email && (
                        <span className={fieldError} role="alert">
                          {errorText(errs.email)}
                        </span>
                      )}
                    </div>
                    <div className="min-[651px]:col-span-2">
                      <label
                        htmlFor={`speaker-linkedin-${index}`}
                        className={fieldLabel}
                      >
                        {t("adminWorkshopEditorSpeakerLinkedin")}
                      </label>
                      <input
                        id={`speaker-linkedin-${index}`}
                        type="url"
                        className={`${fieldInput} text-sm`}
                        maxLength={2048}
                        placeholder="https://linkedin.com/in/..."
                        value={speaker.linkedinUrl}
                        aria-invalid={errs.linkedinUrl ? "true" : undefined}
                        onChange={(e) =>
                          updateAt(index, { linkedinUrl: e.target.value })
                        }
                      />
                      {errs.linkedinUrl && (
                        <span className={fieldError} role="alert">
                          {errorText(errs.linkedinUrl)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`speaker-bio-${index}`}
                    className={fieldLabel}
                  >
                    {t("adminWorkshopEditorSpeakerBio")}
                  </label>
                  <textarea
                    id={`speaker-bio-${index}`}
                    className={`${fieldInput} min-h-20 text-sm focus:border-brand focus:outline-2 focus:outline-offset-1 focus:outline-brand`}
                    maxLength={2000}
                    value={speaker.bio}
                    onChange={(e) => updateAt(index, { bio: e.target.value })}
                  />
                  {errs.bio && (
                    <span className={fieldError} role="alert">
                      {errorText(errs.bio)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}
