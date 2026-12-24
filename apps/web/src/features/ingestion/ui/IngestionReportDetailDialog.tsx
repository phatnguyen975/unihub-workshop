import { useEffect, useRef } from "react";
import { Check, Copy, Download, ExternalLink } from "lucide-react";
import { useState } from "react";
import { toast } from "react-hot-toast";
import { CloseButton } from "@/shared/ui/CloseButton";
import { useLocale } from "@/shared/ui/useLocale";
import {
  btn,
  btnOutline,
  btnSecondary,
  dialog as dialogClass,
  dialogActions,
  noticeErrorFlat,
  statusTone,
} from "@/shared/ui/styles";
import {
  classifyIngestionOutcome,
  extractSourceFileName,
  isArtifactUrlExpired,
  type IngestionJobReport,
  type RejectArtifactUrl,
} from "../model/ingestion";

export interface IngestionReportDetailDialogProps {
  report: IngestionJobReport | null;
  artifact?: RejectArtifactUrl;
  downloading: boolean;
  errorKey?: string | null;
  onClose: () => void;
  onDownload: (report: IngestionJobReport) => void;
}

export function IngestionReportDetailDialog({
  report,
  artifact,
  downloading,
  errorKey = null,
  onClose,
  onDownload,
}: IngestionReportDetailDialogProps) {
  const { t, locale } = useLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (report && !el.open) {
      el.showModal();
    } else if (!report && el.open) {
      el.close();
    }
  }, [report]);

  if (!report) {
    return <dialog ref={dialogRef} className={dialogClass} />;
  }

  const localeTag = locale === "vi" ? "vi-VN" : "en-US";
  const category = classifyIngestionOutcome(report);
  const fileName = extractSourceFileName(report.sourceFileKey);
  const expired = artifact ? isArtifactUrlExpired(artifact.expiresAt) : false;

  const badgeClass =
    category === "COMPLETED_CLEAN"
      ? statusTone("CONFIRMED")
      : category === "COMPLETED_WITH_REJECTS"
        ? statusTone("PENDING")
        : statusTone("FAILED");

  const labelKey =
    category === "COMPLETED_CLEAN"
      ? "ingestionOutcomeCompletedClean"
      : category === "COMPLETED_WITH_REJECTS"
        ? "ingestionOutcomeCompletedRejects"
        : "ingestionOutcomeFileRejected";

  const descKey =
    category === "COMPLETED_CLEAN"
      ? "ingestionOutcomeCleanDesc"
      : category === "COMPLETED_WITH_REJECTS"
        ? "ingestionOutcomeRejectsDesc"
        : "ingestionOutcomeFileRejectedDesc";

  const formatDateTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat(localeTag, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(d);
  };

  const formatNumber = (value: number) =>
    new Intl.NumberFormat(localeTag).format(value);

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(report.id);
      setCopied(true);
      toast.success(t("ingestionCopiedId"));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className={`${dialogClass} max-w-[540px]`}
      aria-labelledby="ingestion-detail-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <CloseButton onClick={onClose} />
      <h2 id="ingestion-detail-title" className="m-0 text-xl font-bold">
        {t("ingestionDetailTitle")}
      </h2>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold wrap-anywhere text-ink">{fileName}</span>
        <span className={badgeClass}>{t(labelKey)}</span>
      </div>
      <p className="mt-2 mb-0 text-sm text-muted">{t(descKey)}</p>

      <dl className="mt-5 mb-0 space-y-3 rounded-xl border border-line bg-tint/40 p-4 text-sm">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <dt className="text-xs font-medium text-muted">
              {t("ingestionColProcessed")}
            </dt>
            <dd className="m-0 mt-0.5 text-lg font-bold text-ink">
              {formatNumber(report.processedRowCount)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted">
              {t("ingestionColRejected")}
            </dt>
            <dd className="m-0 mt-0.5 text-lg font-bold text-ink">
              {formatNumber(report.rejectedRowCount)}
            </dd>
          </div>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted">
            {t("ingestionColCompleted")}
          </dt>
          <dd className="m-0 mt-0.5 text-ink">
            {formatDateTime(report.completedAt)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted">
            {t("ingestionDetailFileKey")}
          </dt>
          <dd className="m-0 mt-0.5 font-mono text-xs wrap-anywhere text-ink">
            {report.sourceFileKey}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted">
            {t("ingestionDetailReportId")}
          </dt>
          <dd className="m-0 mt-0.5 flex items-center gap-2">
            <code className="font-mono text-xs wrap-anywhere text-ink">
              {report.id}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyId()}
              aria-label={t("ingestionCopyId")}
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-muted hover:text-ink"
            >
              {copied ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
            </button>
          </dd>
        </div>
      </dl>

      <div className="mt-5 rounded-xl border border-line p-4">
        <p className="m-0 text-xs font-semibold text-muted uppercase">
          {t("ingestionDetailArtifactSection")}
        </p>

        {errorKey && (
          <div className={`${noticeErrorFlat} mt-3 mb-0`} role="alert">
            {t(errorKey)}
          </div>
        )}

        {!report.artifactAvailable ? (
          <p className="mt-2 mb-0 text-sm text-muted">
            {t("ingestionNoArtifact")}
          </p>
        ) : (
          <div className="mt-3 space-y-2.5 text-sm">
            {artifact && (
              <div className="flex flex-col gap-1 text-xs text-muted">
                <span>
                  {artifact.artifactType === "SOURCE_FILE"
                    ? t("ingestionArtifactTypeSourceFile")
                    : t("ingestionArtifactTypeRowReport")}
                </span>
                {expired ? (
                  <span className="font-semibold text-danger">
                    {t("ingestionLinkExpired")}
                  </span>
                ) : (
                  <span>
                    {t("ingestionLinkExpires")}:{" "}
                    <strong className="text-ink">
                      {formatDateTime(artifact.expiresAt)}
                    </strong>
                  </span>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                className={btn}
                disabled={downloading}
                onClick={() => onDownload(report)}
              >
                <Download size={16} aria-hidden="true" />
                {downloading
                  ? t("ingestionGeneratingLink")
                  : artifact && expired
                    ? t("ingestionGetFreshLink")
                    : t("ingestionDownloadReport")}
              </button>

              {artifact && !expired && (
                <a
                  href={artifact.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${btnOutline} gap-1.5 text-xs no-underline hover:no-underline`}
                >
                  <ExternalLink size={14} aria-hidden="true" />
                  {t("ingestionDirectLinkFallback")}
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      <div className={dialogActions}>
        <button type="button" className={btnSecondary} onClick={onClose}>
          {t("ingestionClose")}
        </button>
      </div>
    </dialog>
  );
}
