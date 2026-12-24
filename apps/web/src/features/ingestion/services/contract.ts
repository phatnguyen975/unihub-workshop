import type { IngestionJobPage, RejectArtifactUrl } from "../model/ingestion";

export type IngestionErrorKind =
  | "bad_request"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "unavailable"
  | "offline"
  | "invalid";

export interface IngestionFailure {
  kind: "error";
  error: IngestionErrorKind;
  message?: string;
}

export type ListIngestionJobsResult =
  | ({ kind: "ok" } & IngestionJobPage)
  | IngestionFailure;

export type GetRejectArtifactUrlResult =
  | { kind: "ok"; artifact: RejectArtifactUrl }
  | IngestionFailure;

export interface IngestionReportService {
  listIngestionJobs(
    params?: { cursor?: string | null; size?: number },
    signal?: AbortSignal,
  ): Promise<ListIngestionJobsResult>;
  getRejectArtifactUrl(
    jobId: string,
    signal?: AbortSignal,
  ): Promise<GetRejectArtifactUrlResult>;
}
