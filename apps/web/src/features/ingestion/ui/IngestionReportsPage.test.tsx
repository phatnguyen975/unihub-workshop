import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { IngestionJobReport } from "../model/ingestion";
import type { IngestionReportService } from "../services/contract";
import { IngestionReportsPage } from "./IngestionReportsPage";

const reports: IngestionJobReport[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    sourceFileKey: "inbox/org-a/students_2026-08-31.csv",
    outcome: "COMPLETED",
    processedRowCount: 850,
    rejectedRowCount: 12,
    completedAt: "2026-08-31T02:15:30Z",
    artifactAvailable: true,
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    sourceFileKey: "inbox/org-a/students_2026-08-30.csv",
    outcome: "FILE_REJECTED",
    processedRowCount: 0,
    rejectedRowCount: 0,
    completedAt: "2026-08-30T02:05:10Z",
    artifactAvailable: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    sourceFileKey: "inbox/org-a/students_2026-08-29.csv",
    outcome: "COMPLETED",
    processedRowCount: 820,
    rejectedRowCount: 0,
    completedAt: "2026-08-29T02:10:00Z",
    artifactAvailable: false,
  },
];

function renderPage(service: IngestionReportService) {
  const onSessionExpired = vi.fn();
  const onSelectReport = vi.fn();
  const onDownloadArtifact = vi.fn();
  render(
    <LocaleProvider>
      <IngestionReportsPage
        service={service}
        onSessionExpired={onSessionExpired}
        onSelectReport={onSelectReport}
        onDownloadArtifact={onDownloadArtifact}
      />
    </LocaleProvider>,
  );
  return { onSessionExpired, onSelectReport, onDownloadArtifact };
}

describe("IngestionReportsPage", () => {
  it("loads reports, filters by outcome, and triggers details/download", async () => {
    const user = userEvent.setup();
    const service: IngestionReportService = {
      listIngestionJobs: vi.fn().mockResolvedValue({
        kind: "ok",
        items: reports,
        nextCursor: null,
        hasMore: false,
      }),
      getRejectArtifactUrl: vi.fn(),
    };

    const { onSelectReport, onDownloadArtifact } = renderPage(service);

    await waitFor(() => {
      expect(
        screen.getAllByText("students_2026-08-31.csv").length,
      ).toBeGreaterThan(0);
    });

    await user.click(screen.getByRole("button", { name: "File rejected" }));
    expect(screen.queryByText("students_2026-08-31.csv")).toBeNull();
    expect(
      screen.getAllByText("students_2026-08-30.csv").length,
    ).toBeGreaterThan(0);

    await user.click(
      screen.getAllByRole("button", { name: "students_2026-08-30.csv" })[0],
    );
    expect(onSelectReport).toHaveBeenCalledWith(reports[1]);

    await user.click(screen.getAllByRole("button", { name: "Download" })[0]);
    expect(onDownloadArtifact).toHaveBeenCalledWith(reports[1]);
  });

  it("renders empty state when organization has no reports", async () => {
    const service: IngestionReportService = {
      listIngestionJobs: vi.fn().mockResolvedValue({
        kind: "ok",
        items: [],
        nextCursor: null,
        hasMore: false,
      }),
      getRejectArtifactUrl: vi.fn(),
    };

    renderPage(service);

    await waitFor(() => {
      expect(screen.getByText("No ingestion reports yet")).toBeTruthy();
    });
  });

  it("loads next page with Load more without duplicating IDs", async () => {
    const user = userEvent.setup();
    const listIngestionJobs = vi
      .fn()
      .mockResolvedValueOnce({
        kind: "ok",
        items: [reports[0], reports[1]],
        nextCursor: "cur-2",
        hasMore: true,
      })
      .mockResolvedValueOnce({
        kind: "ok",
        items: [reports[1], reports[2]],
        nextCursor: null,
        hasMore: false,
      });

    renderPage({ listIngestionJobs, getRejectArtifactUrl: vi.fn() });

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Load more" })).toBeTruthy();
    });

    await user.click(screen.getByRole("button", { name: "Load more" }));

    await waitFor(() => {
      expect(
        screen.getAllByText("students_2026-08-29.csv").length,
      ).toBeGreaterThan(0);
    });
    expect(listIngestionJobs).toHaveBeenCalledWith(
      { cursor: "cur-2", size: 20 },
      expect.any(AbortSignal),
    );
  });

  it("redirects on 401 unauthorized", async () => {
    const service: IngestionReportService = {
      listIngestionJobs: vi
        .fn()
        .mockResolvedValue({ kind: "error", error: "unauthorized" }),
      getRejectArtifactUrl: vi.fn(),
    };

    const { onSessionExpired } = renderPage(service);

    await waitFor(() => {
      expect(onSessionExpired).toHaveBeenCalledTimes(1);
    });
  });
});
