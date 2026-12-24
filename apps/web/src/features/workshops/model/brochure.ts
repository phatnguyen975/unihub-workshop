export const BROCHURE_SUMMARY_STATUSES = [
  "PROCESSING",
  "COMPLETED",
  "FAILED",
] as const;

export type BrochureSummaryStatus = (typeof BROCHURE_SUMMARY_STATUSES)[number];

export const MAX_BROCHURE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_DESCRIPTION_CHARS = 5000;
export const BROCHURE_MIME_TYPE = "application/pdf";
export const NO_EXTRACTABLE_TEXT_ERROR =
  "No extractable text found in PDF brochure";

export interface BrochureUploadAccepted {
  jobId: string;
  brochureId: string;
  status: "PROCESSING";
  createdAt: string;
}

export interface BrochureSummaryJob {
  jobId: string;
  brochureId: string;
  workshopId: string;
  status: BrochureSummaryStatus;
  resultText: string | null;
  errorMessage: string | null;
  attempts: number;
  completedAt: string | null;
  createdAt: string;
  fileName: string | null;
  byteSize: number | null;
  uploadedAt: string | null;
}

export type BrochureSummaryEvent =
  | {
      type: "ai.summary.completed";
      jobId: string;
      workshopId: string;
      resultText: string;
    }
  | {
      type: "ai.summary.failed";
      jobId: string;
      workshopId: string;
      errorMessage: string;
    };

export type BrochureFileValidationError =
  | "empty-file"
  | "invalid-type"
  | "file-too-large";

export function validateBrochureFile(
  file: Pick<File, "size" | "type" | "name">,
): BrochureFileValidationError | null {
  if (file.size <= 0) {
    return "empty-file";
  }
  if (file.size > MAX_BROCHURE_BYTES) {
    return "file-too-large";
  }
  const normalizedType = file.type.trim().toLowerCase();
  if (normalizedType !== BROCHURE_MIME_TYPE) {
    return "invalid-type";
  }
  return null;
}

export function isNoExtractableTextError(
  errorMessage: string | null | undefined,
): boolean {
  if (!errorMessage) return false;
  return errorMessage
    .toLowerCase()
    .includes(NO_EXTRACTABLE_TEXT_ERROR.toLowerCase());
}

export function formatBrochureSize(
  bytes: number | null | undefined,
  locale: "en" | "vi",
): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) {
    return "—";
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const nf = new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
    maximumFractionDigits: 1,
  });
  if (bytes < 1024 * 1024) {
    return `${nf.format(bytes / 1024)} KB`;
  }
  return `${nf.format(bytes / (1024 * 1024))} MB`;
}

export function appendSummaryToDescription(
  current: string,
  summary: string,
): string {
  const trimmedCurrent = current.trimEnd();
  const trimmedSummary = summary.trim();
  if (!trimmedCurrent) return trimmedSummary;
  if (!trimmedSummary) return trimmedCurrent;
  return `${trimmedCurrent}\n\n${trimmedSummary}`;
}
