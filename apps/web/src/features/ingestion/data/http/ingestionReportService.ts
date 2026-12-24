import { isRecord } from "@/shared/lib/typeGuards";
import type {
  AuthorizedHttpClient,
  TransportResponse,
} from "@/shared/transport/http";
import type {
  IngestionJobOutcome,
  IngestionJobReport,
  RejectArtifactType,
  RejectArtifactUrl,
} from "../../model/ingestion";
import type {
  GetRejectArtifactUrlResult,
  IngestionFailure,
  IngestionReportService,
  ListIngestionJobsResult,
} from "../../services/contract";

function parseOutcome(raw: unknown): IngestionJobOutcome | null {
  if (raw === "COMPLETED" || raw === "FILE_REJECTED") return raw;
  return null;
}

function parseArtifactType(raw: unknown): RejectArtifactType | null {
  if (raw === "SOURCE_FILE" || raw === "ROW_REPORT") return raw;
  return null;
}

function parseReport(raw: unknown): IngestionJobReport | null {
  if (!isRecord(raw)) return null;
  const outcome = parseOutcome(raw.outcome);
  if (
    typeof raw.id !== "string" ||
    typeof raw.sourceFileKey !== "string" ||
    !outcome ||
    typeof raw.processedRowCount !== "number" ||
    typeof raw.rejectedRowCount !== "number" ||
    typeof raw.completedAt !== "string" ||
    typeof raw.artifactAvailable !== "boolean"
  ) {
    return null;
  }

  return {
    id: raw.id,
    sourceFileKey: raw.sourceFileKey,
    outcome,
    processedRowCount: raw.processedRowCount,
    rejectedRowCount: raw.rejectedRowCount,
    completedAt: raw.completedAt,
    artifactAvailable: raw.artifactAvailable,
  };
}

function parseArtifactUrl(raw: unknown): RejectArtifactUrl | null {
  if (!isRecord(raw)) return null;
  const artifactType = parseArtifactType(raw.artifactType);
  if (
    typeof raw.jobId !== "string" ||
    !artifactType ||
    typeof raw.downloadUrl !== "string" ||
    typeof raw.expiresAt !== "string"
  ) {
    return null;
  }

  return {
    jobId: raw.jobId,
    artifactType,
    downloadUrl: raw.downloadUrl,
    expiresAt: raw.expiresAt,
  };
}

function mapFailure(response: TransportResponse): IngestionFailure {
  const detail = response.problem?.detail ?? response.problem?.title;
  switch (response.status) {
    case 400:
      return { kind: "error", error: "bad_request", message: detail };
    case 401:
      return { kind: "error", error: "unauthorized", message: detail };
    case 403:
      return { kind: "error", error: "forbidden", message: detail };
    case 404:
      return { kind: "error", error: "not_found", message: detail };
    case 429:
      return { kind: "error", error: "rate_limited", message: detail };
    default:
      return { kind: "error", error: "unavailable", message: detail };
  }
}

export function createHttpIngestionReportService(
  client: AuthorizedHttpClient,
): IngestionReportService {
  return {
    async listIngestionJobs(
      params = {},
      signal?: AbortSignal,
    ): Promise<ListIngestionJobsResult> {
      const search = new URLSearchParams();
      if (params.cursor) search.set("cursor", params.cursor);
      search.set("size", String(params.size ?? 20));

      const res = await client.request(
        "GET",
        `/api/v1/admin/ingestion-jobs?${search.toString()}`,
        undefined,
        { signal, auth: true },
      );

      if (res.kind !== "response") {
        return { kind: "error", error: "offline" };
      }
      if (res.response.status < 200 || res.response.status >= 300) {
        return mapFailure(res.response);
      }

      const data = isRecord(res.response.body) ? res.response.body.data : null;
      if (!isRecord(data) || !Array.isArray(data.items)) {
        return { kind: "error", error: "invalid" };
      }

      const items: IngestionJobReport[] = [];
      for (const raw of data.items) {
        const parsed = parseReport(raw);
        if (!parsed) {
          return { kind: "error", error: "invalid" };
        }
        items.push(parsed);
      }

      const cursor = isRecord(data.cursor) ? data.cursor : null;
      const nextCursor =
        cursor && typeof cursor.nextCursor === "string"
          ? cursor.nextCursor
          : null;
      const hasMore = Boolean(cursor?.hasMore);

      return { kind: "ok", items, nextCursor, hasMore };
    },

    async getRejectArtifactUrl(
      jobId: string,
      signal?: AbortSignal,
    ): Promise<GetRejectArtifactUrlResult> {
      const res = await client.request(
        "GET",
        `/api/v1/admin/ingestion-jobs/${encodeURIComponent(jobId)}/reject-artifact`,
        undefined,
        { signal, auth: true },
      );

      if (res.kind !== "response") {
        return { kind: "error", error: "offline" };
      }
      if (res.response.status < 200 || res.response.status >= 300) {
        return mapFailure(res.response);
      }

      const data = isRecord(res.response.body) ? res.response.body.data : null;
      const artifact = parseArtifactUrl(data);
      if (!artifact) {
        return { kind: "error", error: "invalid" };
      }

      return { kind: "ok", artifact };
    },
  };
}
