export type IngestionJobOutcome = "COMPLETED" | "FILE_REJECTED";

export type IngestionOutcomeCategory =
  | "COMPLETED_CLEAN"
  | "COMPLETED_WITH_REJECTS"
  | "FILE_REJECTED";

export type IngestionFilter = "all" | IngestionOutcomeCategory;

export type RejectArtifactType = "SOURCE_FILE" | "ROW_REPORT";

export interface IngestionJobReport {
  id: string;
  sourceFileKey: string;
  outcome: IngestionJobOutcome;
  processedRowCount: number;
  rejectedRowCount: number;
  completedAt: string;
  artifactAvailable: boolean;
}

export interface RejectArtifactUrl {
  jobId: string;
  artifactType: RejectArtifactType;
  downloadUrl: string;
  expiresAt: string;
}

export interface IngestionJobPage {
  items: IngestionJobReport[];
  nextCursor: string | null;
  hasMore: boolean;
}

export function extractSourceFileName(sourceFileKey: string): string {
  const normalized = sourceFileKey.trim().replaceAll("\\", "/");
  if (!normalized) return sourceFileKey;
  const parts = normalized.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? normalized;
}

export function classifyIngestionOutcome(
  report: Pick<IngestionJobReport, "outcome" | "rejectedRowCount">,
): IngestionOutcomeCategory {
  if (report.outcome === "FILE_REJECTED") return "FILE_REJECTED";
  return report.rejectedRowCount > 0
    ? "COMPLETED_WITH_REJECTS"
    : "COMPLETED_CLEAN";
}

export function matchesIngestionFilter(
  report: Pick<IngestionJobReport, "outcome" | "rejectedRowCount">,
  filter: IngestionFilter,
): boolean {
  if (filter === "all") return true;
  return classifyIngestionOutcome(report) === filter;
}

export function mergeIngestionPages(
  existing: readonly IngestionJobReport[],
  incoming: readonly IngestionJobReport[],
): IngestionJobReport[] {
  const seen = new Set(existing.map((item) => item.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export function isArtifactUrlExpired(
  expiresAt: string,
  nowMs: number = Date.now(),
): boolean {
  const expiresMs = Date.parse(expiresAt);
  if (Number.isNaN(expiresMs)) return true;
  return nowMs >= expiresMs;
}
