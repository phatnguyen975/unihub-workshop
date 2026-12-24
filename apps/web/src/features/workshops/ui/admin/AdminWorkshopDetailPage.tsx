import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  ArrowLeft,
  Ban,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  ExternalLink,
  MapPin,
  Pencil,
  Send,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { Avatar } from "@/shared/ui/Avatar";
import { useLocale } from "@/shared/ui/useLocale";
import { formatDateTime } from "@/shared/lib/format";
import {
  backLink,
  btn,
  btnDanger,
  btnSecondary,
  noticeErrorFlat,
} from "@/shared/ui/styles";
import {
  canCancelWorkshop,
  isSafeHttpUrl,
  type AdminWorkshopDetail,
} from "../../model/admin";
import type {
  AdminWorkshopErrorCode,
  AdminWorkshopService,
} from "../../services/adminContract";
import type { BrochureSummarySseOptions } from "../../data/http/brochureSse";
import { AssignedStaffSection } from "./AssignedStaffSection";
import { BrochureSummaryCard } from "./BrochureSummaryCard";
import { BrochureSummaryEditor } from "./BrochureSummaryEditor";
import { WorkshopStatusBadge } from "./WorkshopStatusBadge";

export interface AdminWorkshopDetailPageProps {
  service: AdminWorkshopService;
  workshopId: string;
  brochureSseOptions?: BrochureSummarySseOptions;
  onSessionExpired: () => void;
  onDeleteDraft: (workshop: AdminWorkshopDetail) => void;
  onPublishDraft?: (workshop: AdminWorkshopDetail) => void;
  onReschedule?: (workshop: AdminWorkshopDetail) => void;
  onCancelWorkshop?: (workshop: AdminWorkshopDetail) => void;
  reloadToken?: number;
}

function formatPrice(
  price: number,
  currency: string,
  locale: "en" | "vi",
  freeLabel: string,
): string {
  if (price <= 0) return freeLabel;
  try {
    return new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: currency === "VND" ? 0 : 2,
    }).format(price);
  } catch {
    return `${price} ${currency}`;
  }
}

export function AdminWorkshopDetailPage({
  service,
  workshopId,
  brochureSseOptions,
  onSessionExpired,
  onDeleteDraft,
  onPublishDraft,
  onReschedule,
  onCancelWorkshop,
  reloadToken = 0,
}: AdminWorkshopDetailPageProps) {
  const { t, locale } = useLocale();
  const [workshop, setWorkshop] = useState<AdminWorkshopDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorCode, setErrorCode] = useState<AdminWorkshopErrorCode | null>(
    null,
  );
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setErrorCode(null);

    const result = await service.get(workshopId, controller.signal);
    if (controller.signal.aborted) return;
    setLoading(false);

    if (!result.ok) {
      if (result.code === "unauthorized") {
        onSessionExpired();
        return;
      }
      setErrorCode(result.code);
      setWorkshop(null);
      return;
    }
    setWorkshop(result.workshop);
  }, [service, workshopId, onSessionExpired]);

  useEffect(() => {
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
        setErrorCode(result.code);
        setWorkshop(null);
        return;
      }
      setErrorCode(null);
      setWorkshop(result.workshop);
    });
    return () => controller.abort();
  }, [service, workshopId, onSessionExpired, reloadToken]);

  useEffect(() => {
    if (workshop?.title) {
      document.title = `${workshop.title} · UniHub`;
    }
  }, [workshop?.title]);

  if (loading) {
    return (
      <section className="space-y-4">
        <div
          className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted"
          role="status"
          aria-live="polite"
        >
          {t("adminWorkshopsLoadingMore")}
        </div>
      </section>
    );
  }

  if (
    errorCode === "invalid-id" ||
    errorCode === "not-found" ||
    errorCode === "forbidden"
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

  if (errorCode || !workshop) {
    return (
      <section className="space-y-4">
        <div className={noticeErrorFlat} role="alert">
          <p>
            {errorCode === "rate-limited"
              ? t("adminWorkshopsRateLimited")
              : errorCode === "offline"
                ? t("adminWorkshopsOffline")
                : t("adminWorkshopsLoadError")}
          </p>
          <button
            type="button"
            className={btnSecondary}
            onClick={() => void load()}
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

  const hasCover =
    workshop.coverImageUrl && isSafeHttpUrl(workshop.coverImageUrl);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link className={`${backLink} mt-0`} to="/organizer/workshops">
          <ArrowLeft size={16} className="mr-1.5" aria-hidden="true" />
          {t("adminWorkshopsBackToList")}
        </Link>
        {workshop.status !== "DRAFT" && (
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/organizer/workshops/${workshop.id}/registrations`}
              className={`${btnSecondary} gap-2`}
            >
              <ClipboardList size={16} aria-hidden="true" />
              {t("adminWorkshopRegistrationsAction")}
            </Link>
            <Link
              to={`/organizer/workshops/${workshop.id}/attendance`}
              className={`${btnSecondary} gap-2`}
            >
              <UserCheck size={16} aria-hidden="true" />
              {t("adminWorkshopAttendanceAction")}
            </Link>
            {workshop.status === "PUBLISHED" && onReschedule && (
              <button
                type="button"
                className={`${btnSecondary} gap-2`}
                onClick={() => onReschedule(workshop)}
              >
                <CalendarClock size={16} aria-hidden="true" />
                {t("adminWorkshopRescheduleAction")}
              </button>
            )}
            {workshop.status === "PUBLISHED" && (
              <Link
                to={`/organizer/workshops/${workshop.id}/edit`}
                className={`${btnSecondary} gap-2`}
              >
                <Pencil size={16} aria-hidden="true" />
                {t("adminWorkshopEditAction")}
              </Link>
            )}
            {workshop.status === "PUBLISHED" &&
              onCancelWorkshop &&
              (() => {
                const cancelAllowed = canCancelWorkshop(workshop);
                return (
                  <button
                    type="button"
                    className={`${btnDanger} gap-2`}
                    disabled={!cancelAllowed}
                    title={
                      cancelAllowed
                        ? t("adminWorkshopCancelAction")
                        : t("adminWorkshopCancelConcluded")
                    }
                    onClick={() => onCancelWorkshop(workshop)}
                  >
                    <Ban size={16} aria-hidden="true" />
                    {t("adminWorkshopCancelAction")}
                  </button>
                );
              })()}
          </div>
        )}
        {workshop.status === "DRAFT" && (
          <div className="flex flex-wrap gap-2">
            {onPublishDraft && (
              <button
                type="button"
                className={`${btn} gap-2`}
                onClick={() => onPublishDraft(workshop)}
              >
                <Send size={16} aria-hidden="true" />
                {t("adminWorkshopPublishAction")}
              </button>
            )}
            <Link
              to={`/organizer/workshops/${workshop.id}/edit`}
              className={`${btnSecondary} gap-2`}
            >
              <Pencil size={16} aria-hidden="true" />
              {t("adminWorkshopDetailEditDraft")}
            </Link>
            <button
              type="button"
              className={`${btnDanger} gap-2`}
              onClick={() => onDeleteDraft(workshop)}
            >
              <Trash2 size={16} aria-hidden="true" />
              {t("adminWorkshopDetailDeleteDraft")}
            </button>
          </div>
        )}
      </div>

      <article className="overflow-hidden rounded-2xl border border-line bg-surface">
        {hasCover && (
          <img
            src={workshop.coverImageUrl!}
            alt=""
            className="max-h-[300px] w-full object-cover"
          />
        )}
        <div className="space-y-6 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h1
                id="page-title"
                tabIndex={-1}
                className="text-[1.75rem] font-bold"
              >
                {workshop.title}
              </h1>
              {workshop.slug && (
                <p className="text-xs text-muted">
                  {t("adminWorkshopDetailSlug")}: {workshop.slug}
                </p>
              )}
            </div>
            <WorkshopStatusBadge status={workshop.status} />
          </div>

          <dl className="grid grid-cols-1 gap-4 rounded-xl border border-line bg-canvas/50 p-4 text-sm min-[651px]:grid-cols-2 min-[1024px]:grid-cols-4">
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                <CalendarDays size={14} aria-hidden="true" />
                {t("adminWorkshopsColSchedule")}
              </dt>
              <dd className="mt-1 font-medium">
                {workshop.startsAt
                  ? formatDateTime(workshop.startsAt, locale)
                  : t("adminWorkshopsNotScheduled")}
                {workshop.endsAt && (
                  <span className="block text-xs text-muted">
                    → {formatDateTime(workshop.endsAt, locale)}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                <MapPin size={14} aria-hidden="true" />
                {t("adminWorkshopDetailLocation")}
              </dt>
              <dd className="mt-1 font-medium">
                {workshop.location || "—"}
                <span className="block text-xs text-muted">
                  {workshop.timezone}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">
                {t("adminWorkshopsColPrice")}
              </dt>
              <dd className="mt-1 font-medium">
                {formatPrice(
                  workshop.price,
                  workshop.currency,
                  locale,
                  t("adminWorkshopsPriceFree"),
                )}
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                <Users size={14} aria-hidden="true" />
                {t("adminWorkshopsColCapacity")}
              </dt>
              <dd className="mt-1 font-medium">{workshop.capacity ?? "—"}</dd>
            </div>
          </dl>

          {workshop.description && (
            <div>
              <h2 className="text-sm font-semibold text-muted">
                {t("adminWorkshopDetailDescription")}
              </h2>
              <div className="mt-2">
                <BrochureSummaryEditor
                  markdown={workshop.description}
                  readOnly
                  borderless
                />
              </div>
            </div>
          )}

          <div>
            <h2 className="text-sm font-semibold text-muted">
              {t("adminWorkshopDetailSpeakers")} ({workshop.speakers.length})
            </h2>
            {workshop.speakers.length === 0 ? (
              <p className="mt-2 text-sm text-muted">
                {t("adminWorkshopDetailNoSpeakers")}
              </p>
            ) : (
              <ul className="mt-3 grid grid-cols-1 gap-3 min-[651px]:grid-cols-2">
                {workshop.speakers.map((speaker, idx) => (
                  <li
                    key={speaker.id ?? `${speaker.email}-${idx}`}
                    className="flex gap-3 rounded-xl border border-line p-4"
                  >
                    <Avatar
                      name={speaker.name}
                      avatarUrl={
                        speaker.avatarUrl && isSafeHttpUrl(speaker.avatarUrl)
                          ? speaker.avatarUrl
                          : null
                      }
                      className="size-12 shrink-0 rounded-full border border-line"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{speaker.name}</p>
                      <p className="truncate text-xs text-muted">
                        {speaker.email}
                      </p>
                      {speaker.bio && (
                        <p className="mt-1.5 text-xs text-muted">
                          {speaker.bio}
                        </p>
                      )}
                      {speaker.linkedinUrl &&
                        isSafeHttpUrl(speaker.linkedinUrl) && (
                          <a
                            href={speaker.linkedinUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
                          >
                            LinkedIn
                            <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <dl className="grid grid-cols-1 gap-3 border-t border-line pt-4 text-xs text-muted min-[651px]:grid-cols-2 min-[1024px]:grid-cols-4">
            <div>
              <dt className="font-semibold">
                {t("adminWorkshopDetailCreatedAt")}
              </dt>
              <dd className="mt-0.5">
                {formatDateTime(workshop.createdAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="font-semibold">
                {t("adminWorkshopDetailUpdatedAt")}
              </dt>
              <dd className="mt-0.5">
                {formatDateTime(workshop.updatedAt, locale)}
              </dd>
            </div>
            {workshop.publishedAt && (
              <div>
                <dt className="font-semibold">
                  {t("adminWorkshopDetailPublishedAt")}
                </dt>
                <dd className="mt-0.5">
                  {formatDateTime(workshop.publishedAt, locale)}
                </dd>
              </div>
            )}
            {workshop.canceledAt && (
              <div>
                <dt className="font-semibold">
                  {t("adminWorkshopDetailCanceledAt")}
                </dt>
                <dd className="mt-0.5">
                  {formatDateTime(workshop.canceledAt, locale)}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </article>

      <BrochureSummaryCard
        workshop={workshop}
        service={service}
        sseOptions={brochureSseOptions}
        onSessionExpired={onSessionExpired}
      />

      <AssignedStaffSection
        workshop={workshop}
        service={service}
        onSessionExpired={onSessionExpired}
        onWorkshopChanged={() => void load()}
      />
    </section>
  );
}
