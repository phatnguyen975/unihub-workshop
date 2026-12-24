import { describe, expect, it, vi } from "vitest";
import type {
  AuthorizedHttpClient,
  TransportResponse,
} from "@/shared/transport/http";
import { createHttpIngestionReportService } from "./ingestionReportService";

function makeResponse(
  overrides: Partial<TransportResponse> & { status: number },
): TransportResponse {
  return {
    body: null,
    retryAfterSeconds: null,
    bodyReadable: true,
    envelope: null,
    problem: null,
    ...overrides,
  };
}

function makeClient(
  result: Awaited<ReturnType<AuthorizedHttpClient["request"]>>,
): AuthorizedHttpClient {
  return {
    request: vi.fn().mockResolvedValue(result),
    refresh: vi.fn().mockResolvedValue("ok"),
  } as unknown as AuthorizedHttpClient;
}

describe("createHttpIngestionReportService", () => {
  it("lists ingestion jobs and parses cursor metadata", async () => {
    const client = makeClient({
      kind: "response",
      response: makeResponse({
        status: 200,
        body: {
          success: true,
          data: {
            items: [
              {
                id: "11111111-1111-4111-8111-111111111111",
                sourceFileKey: "inbox/org-a/students_2026-08-31.csv",
                outcome: "COMPLETED",
                processedRowCount: 100,
                rejectedRowCount: 2,
                completedAt: "2026-08-31T02:15:30Z",
                artifactAvailable: true,
              },
            ],
            cursor: { nextCursor: "cur-2", hasMore: true },
          },
        },
      }),
    });

    const service = createHttpIngestionReportService(client);
    const result = await service.listIngestionJobs({
      cursor: "cur-1",
      size: 10,
    });

    expect(client.request).toHaveBeenCalledWith(
      "GET",
      "/api/v1/admin/ingestion-jobs?cursor=cur-1&size=10",
      undefined,
      { signal: undefined, auth: true },
    );
    expect(result).toEqual({
      kind: "ok",
      items: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          sourceFileKey: "inbox/org-a/students_2026-08-31.csv",
          outcome: "COMPLETED",
          processedRowCount: 100,
          rejectedRowCount: 2,
          completedAt: "2026-08-31T02:15:30Z",
          artifactAvailable: true,
        },
      ],
      nextCursor: "cur-2",
      hasMore: true,
    });
  });

  it("maps HTTP error statuses on listIngestionJobs", async () => {
    for (const [status, expected] of [
      [400, "bad_request"],
      [401, "unauthorized"],
      [403, "forbidden"],
      [429, "rate_limited"],
      [500, "unavailable"],
    ] as const) {
      const client = makeClient({
        kind: "response",
        response: makeResponse({ status, problem: { title: "Error" } }),
      });
      const result = await createHttpIngestionReportService(
        client,
      ).listIngestionJobs();
      expect(result.kind).toBe("error");
      if (result.kind === "error") {
        expect(result.error).toBe(expected);
      }
    }
  });

  it("maps offline errors", async () => {
    const client = makeClient({ kind: "network" });
    const result = await createHttpIngestionReportService(
      client,
    ).listIngestionJobs();
    expect(result).toEqual({ kind: "error", error: "offline" });
  });

  it("parses pre-signed reject artifact URL", async () => {
    const client = makeClient({
      kind: "response",
      response: makeResponse({
        status: 200,
        body: {
          success: true,
          data: {
            jobId: "11111111-1111-4111-8111-111111111111",
            artifactType: "ROW_REPORT",
            downloadUrl: "http://localhost:9000/unihub-csv-drops/report.csv",
            expiresAt: "2026-08-31T02:30:30Z",
          },
        },
      }),
    });

    const result = await createHttpIngestionReportService(
      client,
    ).getRejectArtifactUrl("11111111-1111-4111-8111-111111111111");

    expect(result).toEqual({
      kind: "ok",
      artifact: {
        jobId: "11111111-1111-4111-8111-111111111111",
        artifactType: "ROW_REPORT",
        downloadUrl: "http://localhost:9000/unihub-csv-drops/report.csv",
        expiresAt: "2026-08-31T02:30:30Z",
      },
    });
  });

  it("maps 404 on getRejectArtifactUrl", async () => {
    const client = makeClient({
      kind: "response",
      response: makeResponse({
        status: 404,
        problem: { detail: "Not found" },
      }),
    });

    const result = await createHttpIngestionReportService(
      client,
    ).getRejectArtifactUrl("missing");

    expect(result).toEqual({
      kind: "error",
      error: "not_found",
      message: "Not found",
    });
  });
});
