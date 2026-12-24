import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  FileText,
  Loader2,
  RefreshCw,
  Sparkles,
  Upload,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { CloseButton } from "@/shared/ui/CloseButton";
import { useLocale } from "@/shared/ui/useLocale";
import { formatDateTime } from "@/shared/lib/format";
import {
  btn,
  btnSecondary,
  dialog as dialogClass,
  dialogActions,
  notice,
  noticeErrorFlat,
} from "@/shared/ui/styles";
import type { BrochureSummarySseOptions } from "../../data/http/brochureSse";
import {
  MAX_DESCRIPTION_CHARS,
  appendSummaryToDescription,
  formatBrochureSize,
  isNoExtractableTextError,
} from "../../model/brochure";
import type { AdminWorkshopService } from "../../services/adminContract";
import { BrochureSummaryEditor } from "./BrochureSummaryEditor";
import { useBrochureSummary } from "./useBrochureSummary";

export interface BrochureSummaryPanelProps {
  service: AdminWorkshopService;
  workshopId?: string;
  currentDescription: string;
  sseOptions?: BrochureSummarySseOptions;
  onApplyDescription: (nextDescription: string) => void;
  onSessionExpired: () => void;
}

export function BrochureSummaryPanel({
  service,
  workshopId,
  currentDescription,
  sseOptions,
  onApplyDescription,
  onSessionExpired,
}: BrochureSummaryPanelProps) {
  const { t, locale } = useLocale();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const confirmDialogRef = useRef<HTMLDialogElement | null>(null);
  const [edited, setEdited] = useState<{ jobId: string; text: string } | null>(
    null,
  );
  const [confirmOpen, setConfirmOpen] = useState(false);

  const {
    loadState,
    job,
    errorCode,
    uploading,
    uploadError,
    sseState,
    polling,
    refresh,
    upload,
    clearUploadError,
  } = useBrochureSummary({
    service,
    workshopId,
    sseOptions,
    onSessionExpired,
  });

  const draftSummary =
    job?.status === "COMPLETED"
      ? edited && edited.jobId === job.jobId
        ? edited.text
        : (job.resultText ?? "")
      : "";

  useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog) return;
    if (confirmOpen && !dialog.open) {
      dialog.showModal();
    } else if (!confirmOpen && dialog.open) {
      dialog.close();
    }
  }, [confirmOpen]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void upload(file);
  };

  const triggerFilePicker = () => {
    clearUploadError();
    fileInputRef.current?.click();
  };

  const uploadErrorMessage = (() => {
    if (!uploadError) return null;
    if (uploadError.kind === "client") {
      switch (uploadError.code) {
        case "empty-file":
          return t("brochureErrorEmptyFile");
        case "invalid-type":
          return t("brochureErrorInvalidType");
        case "file-too-large":
          return t("brochureErrorTooLarge");
      }
    }
    switch (uploadError.code) {
      case "conflict":
        return t("brochureErrorConflict");
      case "rate-limited":
        return t("brochureErrorRateLimited");
      case "offline":
        return t("brochureErrorOffline");
      default:
        return uploadError.detail ?? t("brochureErrorUpload");
    }
  })();

  const trimmedSummary = draftSummary.trim();
  const replaceOverLimit = trimmedSummary.length > MAX_DESCRIPTION_CHARS;
  const appendedText = appendSummaryToDescription(
    currentDescription,
    trimmedSummary,
  );
  const appendOverLimit = appendedText.length > MAX_DESCRIPTION_CHARS;

  const handleReplaceClick = () => {
    if (replaceOverLimit || !trimmedSummary) return;
    if (currentDescription.trim().length > 0) {
      setConfirmOpen(true);
      return;
    }
    onApplyDescription(trimmedSummary);
    toast.success(t("brochureAppliedReminder"));
  };

  const handleConfirmReplace = () => {
    setConfirmOpen(false);
    onApplyDescription(trimmedSummary);
    toast.success(t("brochureAppliedReminder"));
  };

  const handleAppendClick = () => {
    if (appendOverLimit || !trimmedSummary) return;
    onApplyDescription(appendedText);
    toast.success(t("brochureAppliedReminder"));
  };

  const handleCopy = async () => {
    if (!trimmedSummary) return;
    try {
      await navigator.clipboard.writeText(trimmedSummary);
      toast.success(t("brochureCopiedToast"));
    } catch {
      toast.error(t("brochureErrorUpload"));
    }
  };

  return (
    <section
      className="space-y-4 rounded-2xl border border-line bg-surface p-5 min-[651px]:p-6"
      aria-labelledby="brochure-summary-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2
            id="brochure-summary-heading"
            className="flex items-center gap-2 text-base font-bold text-ink"
          >
            <Sparkles size={18} className="text-brand" aria-hidden="true" />
            {t("brochureSectionTitle")}
          </h2>
          <p className="text-xs text-muted">{t("brochureSectionSubtitle")}</p>
        </div>
        {loadState === "ready" && job && (
          <div className="flex items-center gap-2">
            {job.status === "PROCESSING" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-2.5 py-1 text-xs font-semibold text-brand">
                <Loader2
                  size={12}
                  className="animate-spin"
                  aria-hidden="true"
                />
                {t("brochureStatusProcessing")}
              </span>
            )}
            {job.status === "COMPLETED" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 size={12} aria-hidden="true" />
                {t("brochureStatusCompleted")}
              </span>
            )}
            {job.status === "FAILED" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-danger/10 px-2.5 py-1 text-xs font-semibold text-danger">
                <AlertCircle size={12} aria-hidden="true" />
                {t("brochureStatusFailed")}
              </span>
            )}
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        aria-label={t("brochureUploadButton")}
        onChange={handleFileChange}
      />

      {uploadErrorMessage && (
        <div className={noticeErrorFlat} role="alert">
          <p>{uploadErrorMessage}</p>
        </div>
      )}

      {loadState === "unsaved" && (
        <div className={notice} role="status">
          <p>{t("brochureSaveDraftFirst")}</p>
        </div>
      )}

      {loadState === "loading" && (
        <div
          className="flex items-center gap-2 rounded-xl border border-line bg-canvas/50 p-4 text-sm text-muted"
          role="status"
          aria-live="polite"
        >
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          {t("adminWorkshopsLoadingMore")}
        </div>
      )}

      {loadState === "error" && (
        <div className={noticeErrorFlat} role="alert">
          <p>
            {errorCode === "rate-limited"
              ? t("brochureErrorRateLimited")
              : errorCode === "offline"
                ? t("brochureErrorOffline")
                : t("brochureErrorLoad")}
          </p>
          <button
            type="button"
            className={`${btnSecondary} mt-3 gap-2`}
            onClick={() => void refresh()}
          >
            <RefreshCw size={14} aria-hidden="true" />
            {t("retry")}
          </button>
        </div>
      )}

      {loadState === "empty" && (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-line bg-canvas/40 p-5 min-[651px]:flex-row min-[651px]:items-center min-[651px]:justify-between">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-ink">
              {t("brochureEmptyTitle")}
            </p>
            <p className="text-xs text-muted">{t("brochureEmptyHint")}</p>
          </div>
          <button
            type="button"
            className={`${btnSecondary} shrink-0 gap-2`}
            disabled={uploading}
            onClick={triggerFilePicker}
          >
            {uploading ? (
              <Loader2 size={15} className="animate-spin" aria-hidden="true" />
            ) : (
              <Upload size={15} aria-hidden="true" />
            )}
            {uploading ? t("brochureUploading") : t("brochureUploadButton")}
          </button>
        </div>
      )}

      {loadState === "ready" && job && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-canvas/40 px-4 py-3 text-xs">
            <div className="flex min-w-0 items-center gap-2.5">
              <FileText
                size={16}
                className="shrink-0 text-muted"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">
                  {job.fileName ?? "brochure.pdf"}
                </p>
                <p className="text-muted">
                  {formatBrochureSize(job.byteSize, locale)}
                  {job.uploadedAt && (
                    <>
                      {" · "}
                      {t("brochureMetaUploaded")}:{" "}
                      {formatDateTime(job.uploadedAt, locale)}
                    </>
                  )}
                </p>
              </div>
            </div>
            {job.status !== "PROCESSING" && (
              <button
                type="button"
                className={`${btnSecondary} gap-2`}
                disabled={uploading}
                onClick={triggerFilePicker}
              >
                {uploading ? (
                  <Loader2
                    size={14}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Upload size={14} aria-hidden="true" />
                )}
                {job.status === "FAILED"
                  ? t("brochureRetryUploadButton")
                  : t("brochureReplaceButton")}
              </button>
            )}
          </div>

          {job.status === "PROCESSING" && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand/20 bg-brand/5 p-4 text-sm text-ink"
              role="status"
              aria-live="polite"
            >
              <div className="flex items-center gap-2.5">
                <Loader2
                  size={16}
                  className="shrink-0 animate-spin text-brand"
                  aria-hidden="true"
                />
                <span>{t("brochureProcessingMessage")}</span>
              </div>
              <span className="text-xs font-medium text-muted">
                {sseState === "live"
                  ? t("brochureStreamLive")
                  : polling
                    ? t("brochureStreamPolling")
                    : null}
              </span>
            </div>
          )}

          {job.status === "FAILED" && (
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

          {job.status === "COMPLETED" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <p>{t("brochureEditorHint")}</p>
                <span>
                  {trimmedSummary.length.toLocaleString(
                    locale === "vi" ? "vi-VN" : "en-US",
                  )}{" "}
                  / 5,000 {t("brochureCharCount")}
                </span>
              </div>

              <BrochureSummaryEditor
                markdown={draftSummary}
                onChange={(next) => {
                  setEdited({ jobId: job.jobId, text: next });
                }}
              />

              {(replaceOverLimit || appendOverLimit) && (
                <p className="text-xs font-medium text-danger" role="alert">
                  {t("brochureCharLimitExceeded")}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={`${btn} gap-2`}
                  disabled={replaceOverLimit || !trimmedSummary}
                  onClick={handleReplaceClick}
                >
                  {t("brochureActionReplace")}
                </button>
                <button
                  type="button"
                  className={`${btnSecondary} gap-2`}
                  disabled={appendOverLimit || !trimmedSummary}
                  onClick={handleAppendClick}
                >
                  {t("brochureActionAppend")}
                </button>
                <button
                  type="button"
                  className={`${btnSecondary} gap-2`}
                  disabled={!trimmedSummary}
                  onClick={() => void handleCopy()}
                >
                  <Copy size={14} aria-hidden="true" />
                  {t("brochureActionCopy")}
                </button>
              </div>
              <p className="text-xs text-muted">{t("brochureReplaceHint")}</p>
            </div>
          )}
        </div>
      )}

      {confirmOpen && (
        <dialog
          ref={confirmDialogRef}
          className={dialogClass}
          aria-labelledby="replace-description-title"
          onCancel={(event) => {
            event.preventDefault();
            setConfirmOpen(false);
          }}
          onClick={(event) => {
            if (event.target === confirmDialogRef.current) {
              setConfirmOpen(false);
            }
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <h3 id="replace-description-title" className="text-lg font-bold">
              {t("brochureConfirmReplaceTitle")}
            </h3>
            <CloseButton onClick={() => setConfirmOpen(false)} />
          </div>
          <p className="mt-3 text-sm text-muted">
            {t("brochureConfirmReplaceBody")}
          </p>
          <div className={dialogActions}>
            <button
              type="button"
              className={btnSecondary}
              onClick={() => setConfirmOpen(false)}
            >
              {t("brochureConfirmReplaceCancel")}
            </button>
            <button
              type="button"
              className={btn}
              onClick={handleConfirmReplace}
            >
              {t("brochureConfirmReplaceAction")}
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
}
