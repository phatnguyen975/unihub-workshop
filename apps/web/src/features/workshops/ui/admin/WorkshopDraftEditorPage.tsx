import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowLeft, RefreshCw, Save, Send, Trash2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { CustomSelect } from "@/shared/ui/CustomSelect";
import { useLocale } from "@/shared/ui/useLocale";
import {
  backLink,
  btn,
  btnDanger,
  btnSecondary,
  fieldError,
  fieldInput,
  fieldLabel,
  noticeErrorFlat,
} from "@/shared/ui/styles";
import {
  DEFAULT_TIMEZONE,
  SUPPORTED_CURRENCIES,
  fromDateTimeLocalValue,
  hasDraftErrors,
  toDateTimeLocalValue,
  validateDraftForm,
  type AdminWorkshopDetail,
  type DraftFormValues,
  type DraftValidationErrors,
} from "../../model/admin";
import type {
  AdminWorkshopErrorCode,
  AdminWorkshopService,
} from "../../services/adminContract";
import type { BrochureSummarySseOptions } from "../../data/http/brochureSse";
import { BrochureSummaryPanel } from "./BrochureSummaryPanel";
import { MediaUploadField } from "./MediaUploadField";
import { SpeakersEditor } from "./SpeakersEditor";
import {
  PublishWorkshopDialog,
  type PublishWorkshopTarget,
} from "./PublishWorkshopDialog";
import { PublishedWorkshopEditorPage } from "./PublishedWorkshopEditorPage";

const TIMEZONES = [
  "Asia/Ho_Chi_Minh",
  "UTC",
  "Asia/Singapore",
  "Asia/Tokyo",
  "America/New_York",
  "Europe/London",
];

const emptyForm = (): DraftFormValues => ({
  title: "",
  description: "",
  coverImageUrl: "",
  location: "",
  timezone: DEFAULT_TIMEZONE,
  startsAt: "",
  endsAt: "",
  capacity: "",
  price: "0",
  currency: "USD",
  speakers: [],
});

function toFormValues(detail: AdminWorkshopDetail): DraftFormValues {
  return {
    title: detail.title,
    description: detail.description ?? "",
    coverImageUrl: detail.coverImageUrl ?? "",
    location: detail.location ?? "",
    timezone: detail.timezone || DEFAULT_TIMEZONE,
    startsAt: toDateTimeLocalValue(detail.startsAt),
    endsAt: toDateTimeLocalValue(detail.endsAt),
    capacity: detail.capacity !== null ? String(detail.capacity) : "",
    price: String(detail.price ?? 0),
    currency: detail.currency || "USD",
    speakers: detail.speakers.map((s) => ({
      name: s.name,
      email: s.email,
      bio: s.bio ?? "",
      avatarUrl: s.avatarUrl ?? "",
      linkedinUrl: s.linkedinUrl ?? "",
    })),
  };
}

export interface WorkshopDraftEditorPageProps {
  service: AdminWorkshopService;
  organizationLabel: string;
  workshopId?: string;
  brochureSseOptions?: BrochureSummarySseOptions;
  onSessionExpired: () => void;
  onDeleteDraft?: (workshop: AdminWorkshopDetail) => void;
  onWorkshopCanceled?: (workshop: AdminWorkshopDetail) => void;
}

export function WorkshopDraftEditorPage({
  service,
  organizationLabel,
  workshopId,
  brochureSseOptions,
  onSessionExpired,
  onDeleteDraft,
  onWorkshopCanceled,
}: WorkshopDraftEditorPageProps) {
  const { t } = useLocale();
  const navigate = useNavigate();

  const [values, setValues] = useState<DraftFormValues>(emptyForm);
  const [loadedWorkshop, setLoadedWorkshop] =
    useState<AdminWorkshopDetail | null>(null);
  const [loading, setLoading] = useState(Boolean(workshopId));
  const [loadError, setLoadError] = useState<AdminWorkshopErrorCode | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<DraftValidationErrors>({});
  const [serverError, setServerError] = useState<{
    message: string;
    details?: string[];
    conflictReason?: "version" | "status" | "unknown";
  } | null>(null);
  const [publishTarget, setPublishTarget] =
    useState<PublishWorkshopTarget | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const errorText = (code: string | undefined): string | undefined => {
    switch (code) {
      case "required":
        return t("adminWorkshopErrorRequired");
      case "max-length":
        return t("adminWorkshopErrorMaxLength");
      case "invalid-url":
        return t("adminWorkshopErrorInvalidUrl");
      case "invalid-email":
        return t("adminWorkshopErrorInvalidEmail");
      case "duplicate-email":
        return t("adminWorkshopErrorDuplicateEmail");
      case "invalid-date":
        return t("adminWorkshopErrorInvalidDate");
      case "ends-before-starts":
        return t("adminWorkshopErrorEndsBeforeStarts");
      case "invalid-capacity":
        return t("adminWorkshopErrorInvalidCapacity");
      case "invalid-price":
        return t("adminWorkshopErrorInvalidPrice");
      case "invalid-price-decimals":
        return t("adminWorkshopErrorInvalidPriceDecimals");
      case "invalid-currency":
        return t("adminWorkshopErrorInvalidCurrency");
      case "schedule-required":
        return t("adminWorkshopErrorScheduleRequired");
      case "max-speakers":
        return t("adminWorkshopErrorMaxSpeakers");
      default:
        return code;
    }
  };

  const loadWorkshop = useCallback(async () => {
    if (!workshopId) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setLoadError(null);
    setServerError(null);

    const result = await service.get(workshopId, controller.signal);
    if (controller.signal.aborted) return;
    setLoading(false);

    if (!result.ok) {
      if (result.code === "unauthorized") {
        onSessionExpired();
        return;
      }
      setLoadError(result.code);
      setLoadedWorkshop(null);
      return;
    }

    setLoadedWorkshop(result.workshop);
    setValues(toFormValues(result.workshop));
  }, [service, workshopId, onSessionExpired]);

  useEffect(() => {
    if (!workshopId) return;
    const controller = new AbortController();
    abortRef.current = controller;
    void service.get(workshopId, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setLoading(false);
      if (!result.ok) {
        if (result.code === "unauthorized") {
          onSessionExpired();
          return;
        }
        setLoadError(result.code);
        setLoadedWorkshop(null);
        return;
      }
      setLoadError(null);
      setServerError(null);
      setLoadedWorkshop(result.workshop);
      setValues(toFormValues(result.workshop));
    });
    return () => controller.abort();
  }, [service, workshopId, onSessionExpired]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;

    setServerError(null);
    const validation = validateDraftForm(values);
    setErrors(validation);
    if (hasDraftErrors(validation)) return;

    setSaving(true);
    const result = await service.saveDraft({
      ...(loadedWorkshop
        ? { id: loadedWorkshop.id, version: loadedWorkshop.version }
        : {}),
      title: values.title.trim(),
      description: values.description.trim() || null,
      coverImageUrl: values.coverImageUrl.trim() || null,
      location: values.location.trim() || null,
      timezone: values.timezone.trim() || DEFAULT_TIMEZONE,
      startsAt: fromDateTimeLocalValue(values.startsAt),
      endsAt: fromDateTimeLocalValue(values.endsAt),
      capacity: values.capacity.trim() ? Number(values.capacity.trim()) : null,
      price: values.price.trim() ? Number(values.price.trim()) : 0,
      currency: values.currency.trim().toUpperCase() || "USD",
      speakers: values.speakers.map((speaker, index) => ({
        name: speaker.name.trim(),
        email: speaker.email.trim().toLowerCase(),
        bio: speaker.bio.trim() || null,
        avatarUrl: speaker.avatarUrl.trim() || null,
        linkedinUrl: speaker.linkedinUrl.trim() || null,
        sortOrder: index,
      })),
    });
    setSaving(false);

    if (!result.ok) {
      if (result.code === "unauthorized") {
        onSessionExpired();
        return;
      }
      if (result.code === "conflict") {
        setServerError({
          message:
            result.conflictReason === "status"
              ? t("adminWorkshopEditorConflictStatus")
              : t("adminWorkshopEditorConflictVersion"),
          conflictReason: result.conflictReason,
        });
        return;
      }
      if (result.code === "rate-limited") {
        setServerError({ message: t("adminWorkshopsRateLimited") });
        return;
      }
      if (result.code === "offline") {
        setServerError({ message: t("adminWorkshopsOffline") });
        return;
      }
      setServerError({
        message: result.detail || t("adminWorkshopsLoadError"),
        details: result.validationErrors,
      });
      return;
    }

    setLoadedWorkshop(result.workshop);
    setValues(toFormValues(result.workshop));
    toast.success(
      t(
        result.created
          ? "adminWorkshopEditorCreateSuccess"
          : "adminWorkshopEditorUpdateSuccess",
      ),
    );
    if (result.created) {
      navigate(`/organizer/workshops/${result.workshop.id}/edit`, {
        replace: true,
      });
    }
  };

  if (loading) {
    return (
      <div
        className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted"
        role="status"
        aria-live="polite"
      >
        {t("adminWorkshopsLoadingMore")}
      </div>
    );
  }

  if (
    loadError === "invalid-id" ||
    loadError === "not-found" ||
    loadError === "forbidden"
  ) {
    return (
      <section className="rounded-2xl border border-line bg-surface p-10 text-center">
        <h1 id="page-title" tabIndex={-1} className="text-xl font-bold">
          {t("adminWorkshopDetailNotFoundTitle")}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {t("adminWorkshopDetailNotFoundText")}
        </p>
        <Link className={backLink} to="/organizer/workshops">
          <ArrowLeft size={16} className="mr-1.5" aria-hidden="true" />
          {t("adminWorkshopsBackToList")}
        </Link>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="space-y-4">
        <div className={noticeErrorFlat} role="alert">
          <p>
            {loadError === "rate-limited"
              ? t("adminWorkshopsRateLimited")
              : loadError === "offline"
                ? t("adminWorkshopsOffline")
                : t("adminWorkshopsLoadError")}
          </p>
          <button
            type="button"
            className={btnSecondary}
            onClick={() => void loadWorkshop()}
          >
            {t("retry")}
          </button>
        </div>
        <Link className={backLink} to="/organizer/workshops">
          <ArrowLeft size={16} className="mr-1.5" aria-hidden="true" />
          {t("adminWorkshopsBackToList")}
        </Link>
      </section>
    );
  }

  if (loadedWorkshop && loadedWorkshop.status === "PUBLISHED") {
    return (
      <PublishedWorkshopEditorPage
        service={service}
        workshop={loadedWorkshop}
        organizationLabel={organizationLabel}
        brochureSseOptions={brochureSseOptions}
        onSessionExpired={onSessionExpired}
        onWorkshopUpdated={(updated) => setLoadedWorkshop(updated)}
        onWorkshopCanceled={onWorkshopCanceled}
      />
    );
  }

  if (loadedWorkshop && loadedWorkshop.status !== "DRAFT") {
    return (
      <section className="rounded-2xl border border-line bg-surface p-10 text-center">
        <h1 id="page-title" tabIndex={-1} className="text-xl font-bold">
          {t("adminWorkshopEditorNonDraftTitle")}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {t("adminWorkshopEditorNonDraftText")}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            className={btn}
            to={`/organizer/workshops/${loadedWorkshop.id}`}
          >
            {t("adminWorkshopEditorViewDetails")}
          </Link>
          <Link className={btnSecondary} to="/organizer/workshops">
            {t("adminWorkshopsBackToList")}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link className={`${backLink} mt-0`} to="/organizer/workshops">
            <ArrowLeft size={16} className="mr-1.5" aria-hidden="true" />
            {t("adminWorkshopsBackToList")}
          </Link>
          <h1
            id="page-title"
            tabIndex={-1}
            className="mt-2 text-[1.75rem] font-bold"
          >
            {t(
              loadedWorkshop
                ? "adminWorkshopEditorEditTitle"
                : "adminWorkshopEditorCreateTitle",
            )}
          </h1>
        </div>
        {loadedWorkshop && (
          <div className="flex flex-wrap gap-2">
            {loadedWorkshop.status === "DRAFT" && (
              <button
                type="button"
                className={`${btn} gap-2`}
                disabled={saving}
                onClick={() => {
                  setPublishTarget({
                    id: loadedWorkshop.id,
                    title: values.title.trim() || loadedWorkshop.title,
                    location: values.location.trim() || null,
                    timezone: values.timezone.trim() || loadedWorkshop.timezone,
                    startsAt: fromDateTimeLocalValue(values.startsAt),
                    endsAt: fromDateTimeLocalValue(values.endsAt),
                    capacity: values.capacity.trim()
                      ? Number(values.capacity.trim())
                      : null,
                    version: loadedWorkshop.version,
                    speakerCount: values.speakers.length,
                  });
                }}
              >
                <Send size={16} aria-hidden="true" />
                {t("adminWorkshopPublishAction")}
              </button>
            )}
            {onDeleteDraft && (
              <button
                type="button"
                className={`${btnDanger} gap-2`}
                onClick={() => onDeleteDraft(loadedWorkshop)}
              >
                <Trash2 size={16} aria-hidden="true" />
                {t("adminWorkshopDetailDeleteDraft")}
              </button>
            )}
          </div>
        )}
      </div>

      {serverError && (
        <div className={noticeErrorFlat} role="alert">
          <p>{serverError.message}</p>
          {serverError.details && serverError.details.length > 0 && (
            <ul className="mt-2 list-disc pl-5">
              {serverError.details.map((entry, idx) => (
                <li key={idx}>{entry}</li>
              ))}
            </ul>
          )}
          {serverError.conflictReason && loadedWorkshop && (
            <div className="mt-3 flex flex-wrap gap-2">
              {serverError.conflictReason === "status" ? (
                <Link
                  className={btnSecondary}
                  to={`/organizer/workshops/${loadedWorkshop.id}`}
                >
                  {t("adminWorkshopEditorViewDetails")}
                </Link>
              ) : (
                <button
                  type="button"
                  className={`${btnSecondary} gap-2`}
                  onClick={() => void loadWorkshop()}
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  {t("adminWorkshopEditorReloadLatest")}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <form className="space-y-6" onSubmit={(e) => void handleSubmit(e)}>
        <div className="space-y-5 rounded-2xl border border-line bg-surface p-5">
          <div>
            <label htmlFor="draft-org" className={fieldLabel}>
              {t("adminWorkshopEditorOrganization")}
            </label>
            <input
              id="draft-org"
              type="text"
              readOnly
              value={organizationLabel}
              className={`${fieldInput} bg-canvas text-muted`}
            />
          </div>

          <div>
            <label htmlFor="draft-title" className={fieldLabel}>
              {t("adminWorkshopEditorTitle")}{" "}
              <span className="text-danger" aria-hidden="true">
                *
              </span>
            </label>
            <input
              id="draft-title"
              type="text"
              maxLength={255}
              className={fieldInput}
              value={values.title}
              aria-invalid={errors.title ? "true" : undefined}
              onChange={(e) =>
                setValues((prev) => ({ ...prev, title: e.target.value }))
              }
            />
            {errors.title && (
              <span className={fieldError} role="alert">
                {errorText(errors.title)}
              </span>
            )}
          </div>

          <div>
            <label htmlFor="draft-description" className={fieldLabel}>
              {t("adminWorkshopEditorDescription")}
            </label>
            <textarea
              id="draft-description"
              maxLength={5000}
              className={`${fieldInput} min-h-28 text-sm focus:border-brand focus:outline-2 focus:outline-offset-1 focus:outline-brand`}
              value={values.description}
              aria-invalid={errors.description ? "true" : undefined}
              onChange={(e) =>
                setValues((prev) => ({ ...prev, description: e.target.value }))
              }
            />
            {errors.description && (
              <span className={fieldError} role="alert">
                {errorText(errors.description)}
              </span>
            )}
          </div>

          <BrochureSummaryPanel
            service={service}
            workshopId={loadedWorkshop?.id ?? workshopId}
            currentDescription={values.description}
            sseOptions={brochureSseOptions}
            onApplyDescription={(nextDescription) =>
              setValues((prev) => ({ ...prev, description: nextDescription }))
            }
            onSessionExpired={onSessionExpired}
          />

          <MediaUploadField
            label={t("adminWorkshopEditorCoverImage")}
            value={values.coverImageUrl}
            assetType="COVER_IMAGE"
            service={service}
            externalError={errorText(errors.coverImageUrl)}
            onSessionExpired={onSessionExpired}
            onChange={(url) =>
              setValues((prev) => ({ ...prev, coverImageUrl: url }))
            }
          />

          <div className="grid grid-cols-1 gap-4 min-[651px]:grid-cols-2">
            <div>
              <label htmlFor="draft-location" className={fieldLabel}>
                {t("adminWorkshopEditorLocation")}
              </label>
              <input
                id="draft-location"
                type="text"
                maxLength={255}
                className={fieldInput}
                value={values.location}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, location: e.target.value }))
                }
              />
            </div>
            <div>
              <label htmlFor="draft-timezone" className={fieldLabel}>
                {t("adminWorkshopEditorTimezone")}
              </label>
              <CustomSelect
                id="draft-timezone"
                label={t("adminWorkshopEditorTimezone")}
                value={values.timezone}
                options={TIMEZONES.map((tz) => ({ value: tz, label: tz }))}
                onChange={(tz) =>
                  setValues((prev) => ({ ...prev, timezone: tz }))
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 min-[651px]:grid-cols-2">
            <div>
              <label htmlFor="draft-starts-at" className={fieldLabel}>
                {t("adminWorkshopEditorStartsAt")}
              </label>
              <input
                id="draft-starts-at"
                type="datetime-local"
                className={fieldInput}
                value={values.startsAt}
                aria-invalid={errors.startsAt ? "true" : undefined}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, startsAt: e.target.value }))
                }
              />
              {errors.startsAt && (
                <span className={fieldError} role="alert">
                  {errorText(errors.startsAt)}
                </span>
              )}
            </div>
            <div>
              <label htmlFor="draft-ends-at" className={fieldLabel}>
                {t("adminWorkshopEditorEndsAt")}
              </label>
              <input
                id="draft-ends-at"
                type="datetime-local"
                className={fieldInput}
                value={values.endsAt}
                aria-invalid={errors.endsAt ? "true" : undefined}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, endsAt: e.target.value }))
                }
              />
              {errors.endsAt && (
                <span className={fieldError} role="alert">
                  {errorText(errors.endsAt)}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 min-[651px]:grid-cols-3">
            <div>
              <label htmlFor="draft-capacity" className={fieldLabel}>
                {t("adminWorkshopEditorCapacity")}
              </label>
              <input
                id="draft-capacity"
                type="number"
                min={1}
                max={1000000}
                step={1}
                className={fieldInput}
                value={values.capacity}
                aria-invalid={errors.capacity ? "true" : undefined}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, capacity: e.target.value }))
                }
              />
              {errors.capacity && (
                <span className={fieldError} role="alert">
                  {errorText(errors.capacity)}
                </span>
              )}
            </div>
            <div>
              <label htmlFor="draft-price" className={fieldLabel}>
                {t("adminWorkshopEditorPrice")}
              </label>
              <input
                id="draft-price"
                type="text"
                inputMode="decimal"
                className={fieldInput}
                value={values.price}
                aria-invalid={errors.price ? "true" : undefined}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, price: e.target.value }))
                }
              />
              {errors.price && (
                <span className={fieldError} role="alert">
                  {errorText(errors.price)}
                </span>
              )}
            </div>
            <div>
              <label htmlFor="draft-currency" className={fieldLabel}>
                {t("adminWorkshopEditorCurrency")}
              </label>
              <CustomSelect
                id="draft-currency"
                label={t("adminWorkshopEditorCurrency")}
                value={values.currency}
                options={SUPPORTED_CURRENCIES.map((cur) => ({
                  value: cur,
                  label: cur,
                }))}
                onChange={(cur) =>
                  setValues((prev) => ({ ...prev, currency: cur }))
                }
              />
            </div>
          </div>
        </div>

        <SpeakersEditor
          speakers={values.speakers}
          service={service}
          sectionError={errors.speakers}
          speakerErrors={errors.speakerFields}
          errorText={errorText}
          onSessionExpired={onSessionExpired}
          onChange={(speakers) => setValues((prev) => ({ ...prev, speakers }))}
        />

        <div className="flex flex-wrap justify-end gap-3">
          <Link className={btnSecondary} to="/organizer/workshops">
            {t("cancel")}
          </Link>
          <button type="submit" className={`${btn} gap-2`} disabled={saving}>
            <Save size={16} aria-hidden="true" />
            {saving
              ? t("adminWorkshopEditorSaving")
              : t("adminWorkshopEditorSaveDraft")}
          </button>
        </div>
      </form>
      <PublishWorkshopDialog
        target={publishTarget}
        service={service}
        showEditLink={false}
        onClose={() => setPublishTarget(null)}
        onSessionExpired={onSessionExpired}
        onReloaded={(latest) => {
          setLoadedWorkshop(latest);
          setValues(toFormValues(latest));
        }}
        onPublished={(published) => {
          toast.success(t("adminWorkshopPublishSuccess"));
          navigate(`/organizer/workshops/${published.id}`, { replace: true });
        }}
      />
    </section>
  );
}
