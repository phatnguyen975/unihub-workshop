import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { ArrowLeft, Lock, RefreshCw, Save } from "lucide-react";
import { toast } from "react-hot-toast";
import { useLocale } from "@/shared/ui/useLocale";
import { formatDateTime } from "@/shared/lib/format";
import {
  backLink,
  btn,
  btnSecondary,
  field,
  fieldError,
  fieldInput,
  fieldLabel,
  notice,
  noticeErrorFlat,
} from "@/shared/ui/styles";
import {
  validatePublishedWorkshopForm,
  type AdminWorkshopDetail,
  type PublishedWorkshopFieldErrorKey,
} from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";
import { MediaUploadField } from "./MediaUploadField";
import { WorkshopStatusBadge } from "./WorkshopStatusBadge";

export interface PublishedWorkshopEditorPageProps {
  service: AdminWorkshopService;
  workshop: AdminWorkshopDetail;
  organizationLabel: string;
  onSessionExpired: () => void;
  onWorkshopUpdated?: (workshop: AdminWorkshopDetail) => void;
}

export function PublishedWorkshopEditorPage({
  service,
  workshop: initialWorkshop,
  organizationLabel,
  onSessionExpired,
  onWorkshopUpdated,
}: PublishedWorkshopEditorPageProps) {
  const { t, locale } = useLocale();
  const [workshop, setWorkshop] = useState(initialWorkshop);
  const [title, setTitle] = useState(initialWorkshop.title);
  const [description, setDescription] = useState(
    initialWorkshop.description ?? "",
  );
  const [coverImageUrl, setCoverImageUrl] = useState(
    initialWorkshop.coverImageUrl ?? "",
  );
  const [capacity, setCapacity] = useState(
    initialWorkshop.capacity !== null ? String(initialWorkshop.capacity) : "",
  );
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<PublishedWorkshopFieldErrorKey, string>>
  >({});
  const [saving, setSaving] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [serverError, setServerError] = useState<{
    message: string;
    details?: string[];
    conflict?: boolean;
  } | null>(null);

  const handleReloadLatest = async () => {
    if (reloading) return;
    setReloading(true);
    const res = await service.get(workshop.id);
    setReloading(false);
    if (!res.ok) {
      if (res.code === "unauthorized") {
        onSessionExpired();
        return;
      }
      setServerError({ message: t("adminWorkshopPublishedSaveError") });
      return;
    }
    const latest = res.workshop;
    setWorkshop(latest);
    setTitle(latest.title);
    setDescription(latest.description ?? "");
    setCoverImageUrl(latest.coverImageUrl ?? "");
    setCapacity(latest.capacity !== null ? String(latest.capacity) : "");
    setFieldErrors({});
    setServerError(null);
    onWorkshopUpdated?.(latest);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;

    const validation = validatePublishedWorkshopForm({
      title,
      description,
      coverImageUrl,
      capacity,
    });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setServerError(null);
    setSaving(true);

    const result = await service.updatePublished({
      id: workshop.id,
      version: workshop.version,
      title: title.trim(),
      description: description.trim(),
      coverImageUrl: coverImageUrl.trim(),
      capacity: Number(capacity.trim()),
    });
    setSaving(false);

    if (!result.ok) {
      if (result.code === "unauthorized") {
        onSessionExpired();
        return;
      }
      if (result.code === "conflict") {
        setServerError({
          message: t("adminWorkshopPublishedConflict"),
          conflict: true,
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
        message: result.detail ?? t("adminWorkshopPublishedSaveError"),
        details: result.validationErrors,
      });
      return;
    }

    setWorkshop(result.workshop);
    setTitle(result.workshop.title);
    setDescription(result.workshop.description ?? "");
    setCoverImageUrl(result.workshop.coverImageUrl ?? "");
    setCapacity(
      result.workshop.capacity !== null ? String(result.workshop.capacity) : "",
    );
    onWorkshopUpdated?.(result.workshop);
    toast.success(t("adminWorkshopPublishedSaveSuccess"));
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link className={`${backLink} mt-0`} to="/organizer/workshops">
            <ArrowLeft size={16} className="mr-1.5" aria-hidden="true" />
            {t("adminWorkshopsBackToList")}
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1
              id="page-title"
              tabIndex={-1}
              className="text-[1.75rem] font-bold"
            >
              {t("adminWorkshopPublishedEditTitle")}
            </h1>
            <WorkshopStatusBadge status={workshop.status} />
          </div>
        </div>
      </div>

      <div className={notice} role="status">
        <p>{t("adminWorkshopPublishedEditInfo")}</p>
      </div>

      {serverError && (
        <div className={noticeErrorFlat} role="alert">
          <p>{serverError.message}</p>
          {serverError.details && serverError.details.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-xs">
              {serverError.details.map((entry) => (
                <li key={entry}>{entry}</li>
              ))}
            </ul>
          )}
          {serverError.conflict && (
            <button
              type="button"
              className={`${btnSecondary} mt-3 gap-2`}
              disabled={reloading}
              onClick={() => void handleReloadLatest()}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {t("adminWorkshopEditorReloadLatest")}
            </button>
          )}
        </div>
      )}

      <form
        className="space-y-6 rounded-2xl border border-line bg-surface p-6"
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
      >
        <div className="grid grid-cols-1 gap-4 min-[651px]:grid-cols-2">
          <div className="min-[651px]:col-span-2">
            <div className={field}>
              <label className={fieldLabel} htmlFor="published-title">
                {t("adminWorkshopFieldTitle")}
              </label>
              <input
                id="published-title"
                className={fieldInput}
                type="text"
                maxLength={255}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-invalid={Boolean(fieldErrors.title)}
              />
              {fieldErrors.title && (
                <p className={fieldError}>
                  {t("adminWorkshopErrorTitleRequired")}
                </p>
              )}
            </div>
          </div>

          <div className="min-[651px]:col-span-2">
            <div className={field}>
              <label className={fieldLabel} htmlFor="published-description">
                {t("adminWorkshopFieldDescription")}
              </label>
              <textarea
                id="published-description"
                className={`${fieldInput} min-h-[110px]`}
                maxLength={5000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                aria-invalid={Boolean(fieldErrors.description)}
              />
              {fieldErrors.description && (
                <p className={fieldError}>
                  {t("adminWorkshopErrorDescriptionMax")}
                </p>
              )}
            </div>
          </div>

          <div className="min-[651px]:col-span-2">
            <MediaUploadField
              label={t("adminWorkshopFieldCover")}
              assetType="COVER_IMAGE"
              value={coverImageUrl}
              service={service}
              onSessionExpired={onSessionExpired}
              onChange={(url) => setCoverImageUrl(url ?? "")}
            />
          </div>

          <div className={field}>
            <label className={fieldLabel} htmlFor="published-capacity">
              {t("adminWorkshopFieldCapacity")}
            </label>
            <input
              id="published-capacity"
              className={fieldInput}
              type="number"
              min={1}
              max={1000000}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              aria-invalid={Boolean(fieldErrors.capacity)}
            />
            {fieldErrors.capacity && (
              <p className={fieldError}>
                {t("adminWorkshopErrorCapacityRange")}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-line bg-canvas/50 p-4 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Lock size={15} aria-hidden="true" />
            {t("adminWorkshopPublishedLockedHeading")}
          </h2>
          <dl className="grid grid-cols-1 gap-3 text-sm min-[651px]:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold text-muted">
                {t("adminWorkshopFieldOrganization")}
              </dt>
              <dd className="mt-0.5 font-medium text-ink">
                {organizationLabel}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">
                {t("adminWorkshopFieldLocation")}
              </dt>
              <dd className="mt-0.5 font-medium text-ink">
                {workshop.location || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">
                {t("adminWorkshopsColSchedule")}
              </dt>
              <dd className="mt-0.5 font-medium text-ink">
                {workshop.startsAt
                  ? `${formatDateTime(workshop.startsAt, locale)} (${workshop.timezone})`
                  : t("adminWorkshopsNotScheduled")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">
                {t("adminWorkshopsColPrice")}
              </dt>
              <dd className="mt-0.5 font-medium text-ink">
                {workshop.price <= 0
                  ? t("free")
                  : `${workshop.price} ${workshop.currency}`}
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-wrap justify-end gap-3">
          <Link
            className={btnSecondary}
            to={`/organizer/workshops/${workshop.id}`}
          >
            {t("cancel")}
          </Link>
          <button type="submit" className={`${btn} gap-2`} disabled={saving}>
            <Save size={16} aria-hidden="true" />
            {saving
              ? t("adminWorkshopPublishedSaving")
              : t("adminWorkshopPublishedSave")}
          </button>
        </div>
      </form>
    </section>
  );
}
