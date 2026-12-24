import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { IngestionJobReport } from "../model/ingestion";
import { IngestionReportDetailDialog } from "./IngestionReportDetailDialog";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});

const reportWithArtifact: IngestionJobReport = {
  id: "11111111-1111-4111-8111-111111111111",
  sourceFileKey: "inbox/org-a/students_2026-08-31.csv",
  outcome: "COMPLETED",
  processedRowCount: 850,
  rejectedRowCount: 12,
  completedAt: "2026-08-31T02:15:30Z",
  artifactAvailable: true,
};

describe("IngestionReportDetailDialog", () => {
  it("renders report details and triggers download", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onDownload = vi.fn();

    render(
      <LocaleProvider>
        <IngestionReportDetailDialog
          report={reportWithArtifact}
          downloading={false}
          onClose={onClose}
          onDownload={onDownload}
        />
      </LocaleProvider>,
    );

    expect(
      screen.getByText("inbox/org-a/students_2026-08-31.csv"),
    ).toBeTruthy();
    expect(
      screen.getByText("11111111-1111-4111-8111-111111111111"),
    ).toBeTruthy();

    await user.click(
      screen.getByRole("button", { name: "Download reject report" }),
    );
    expect(onDownload).toHaveBeenCalledWith(reportWithArtifact);
  });

  it("shows expired notice and Get fresh link when URL is expired", () => {
    render(
      <LocaleProvider>
        <IngestionReportDetailDialog
          report={reportWithArtifact}
          artifact={{
            jobId: reportWithArtifact.id,
            artifactType: "ROW_REPORT",
            downloadUrl: "http://localhost:9000/unihub-csv-drops/report.csv",
            expiresAt: "2020-01-01T00:00:00Z",
          }}
          downloading={false}
          onClose={vi.fn()}
          onDownload={vi.fn()}
        />
      </LocaleProvider>,
    );

    expect(screen.getByText("Download link expired")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Get fresh link" })).toBeTruthy();
  });

  it("hides download button when artifactAvailable is false", () => {
    render(
      <LocaleProvider>
        <IngestionReportDetailDialog
          report={{
            ...reportWithArtifact,
            rejectedRowCount: 0,
            artifactAvailable: false,
          }}
          downloading={false}
          onClose={vi.fn()}
          onDownload={vi.fn()}
        />
      </LocaleProvider>,
    );

    expect(screen.getByText("No reject artifact")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Download reject report" }),
    ).toBeNull();
  });
});
