import { Link } from "react-router";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Pencil,
  Sparkles,
} from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";
import { formatDateTime } from "@/shared/lib/format";
import { btnSecondary, noticeErrorFlat } from "@/shared/ui/styles";
import type { BrochureSummarySseOptions } from "../../data/http/brochureSse";
import type { AdminWorkshopDetail } from "../../model/admin";
import {
  formatBrochureSize,
  isNoExtractableTextError,
} from "../../model/brochure";
import type { AdminWorkshopService } from "../../services/adminContract";
import { BrochureSummaryEditor } from "./BrochureSummaryEditor";
import { useBrochureSummary } from "./useBrochureSummary";

export interface BrochureSummaryCardProps {
  workshop: AdminWorkshopDetail;
  service: AdminWorkshopService;
  sseOptions?: BrochureSummarySseOptions;
  onSessionExpired: () => void;
}

export function BrochureSummaryCard({
  workshop,
  service,
  sseOptions,
  onSessionExpired,
}: BrochureSummaryCardProps) {
  const { t, locale } = useLocale();
  const isEditableStatus =
    workshop.status === "DRAFT" || workshop.status === "PUBLISHED";

  const { loadState, job, sseState, polling } = useBrochureSummary({
    service,
    workshopId: workshop.id,
    sseOptions,
    onSessionExpired,
  });

  if (loadState === "loading") {
    return null;
  }

  if (loadState === "empty" && !isEditableStatus) {
    return null;
  }

  return (
    <section
      className="space-y-4 rounded-2xl border border-line bg-surface p-6"
      aria-labelledby="brochure-card-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2
            id="brochure-card-heading"
            className="flex items-center gap-2 text-base font-bold text-ink"
          >
            <Sparkles size={18} className="text-brand" aria-hidden="true" />
            {t("brochureSectionTitle")}
          </h2>
          {loadState === "ready" && job && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <FileText size={14} aria-hidden="true" />
              <span className="font-medium text-ink">
                {job.fileName ?? "brochure.pdf"}
              </span>
              <span>· {formatBrochureSize(job.byteSize, locale)}</span>
              {job.uploadedAt && (
                <span>· {formatDateTime(job.uploadedAt, locale)}</span>
              )}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {loadState === "ready" && job?.status === "PROCESSING" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-2.5 py-1 text-xs font-semibold text-brand">
              <Loader2 size={12} className="animate-spin" aria-hidden="true" />
              {t("brochureStatusProcessing")}
            </span>
          )}
          {loadState === "ready" && job?.status === "COMPLETED" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 size={12} aria-hidden="true" />
              {t("brochureStatusCompleted")}
            </span>
          )}
          {loadState === "ready" && job?.status === "FAILED" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-danger/10 px-2.5 py-1 text-xs font-semibold text-danger">
              <AlertCircle size={12} aria-hidden="true" />
              {t("brochureStatusFailed")}
            </span>
          )}
          {isEditableStatus && (
            <Link
              to={`/organizer/workshops/${workshop.id}/edit`}
              className={`${btnSecondary} gap-2`}
            >
              <Pencil size={14} aria-hidden="true" />
              {t("brochureDetailManageLink")}
            </Link>
          )}
        </div>
      </div>

      {loadState === "empty" && (
        <p className="text-sm text-muted">{t("brochureDetailEmpty")}</p>
      )}

      {loadState === "ready" && job?.status === "PROCESSING" && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand/20 bg-brand/5 p-4 text-sm text-ink"
          role="status"
          aria-live="polite"
        >
          <span>{t("brochureProcessingMessage")}</span>
          <span className="text-xs font-medium text-muted">
            {sseState === "live"
              ? t("brochureStreamLive")
              : polling
                ? t("brochureStreamPolling")
                : null}
          </span>
        </div>
      )}

      {loadState === "ready" && job?.status === "FAILED" && (
        <div className={noticeErrorFlat} role="alert">
          <p className="font-semibold">
            {isNoExtractableTextError(job.errorMessage)
              ? t("brochureFailedNoTextTitle")
              : t("brochureFailedGenericTitle")}
          </p>
          <p className="mt-1 text-xs">
            {isNoExtractableTextError(job.errorMessage)
              ? t("brochureFailedNoTextHint")
              : (job.errorMessage ?? t("brochureFailedGenericHint"))}
          </p>
        </div>
      )}

      {loadState === "ready" && job?.status === "COMPLETED" && (
        <BrochureSummaryEditor markdown={job.resultText ?? ""} readOnly />
      )}
    </section>
  );
}
