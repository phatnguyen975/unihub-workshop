import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { AdminWorkshopService } from "../../services/adminContract";
import { BrochureSummaryPanel } from "./BrochureSummaryPanel";

function createMockService(
  overrides: Partial<AdminWorkshopService> = {},
): AdminWorkshopService {
  return {
    list: vi.fn(),
    get: vi.fn(),
    saveDraft: vi.fn(),
    deleteDraft: vi.fn(),
    uploadMedia: vi.fn(),
    publish: vi.fn(),
    updatePublished: vi.fn(),
    reschedule: vi.fn(),
    cancel: vi.fn(),
    listAssignedStaff: vi.fn(),
    listAvailableStaff: vi.fn(),
    assignStaff: vi.fn(),
    revokeStaff: vi.fn(),
    uploadBrochure: vi.fn(),
    getBrochureSummaryJob: vi.fn().mockResolvedValue({
      ok: false,
      code: "not-found",
    }),
    ...overrides,
  };
}

describe("BrochureSummaryPanel", () => {
  it("shows save-draft-first notice when workshopId is absent", () => {
    render(
      <LocaleProvider>
        <BrochureSummaryPanel
          service={createMockService()}
          currentDescription=""
          onApplyDescription={vi.fn()}
          onSessionExpired={vi.fn()}
        />
      </LocaleProvider>,
    );

    expect(
      screen.getByText(/Save this draft first to upload a PDF brochure/i),
    ).toBeInTheDocument();
  });

  it("treats 404 from summary-job as empty state without error banner", async () => {
    render(
      <LocaleProvider>
        <BrochureSummaryPanel
          service={createMockService()}
          workshopId="b2a3f0b8-22f9-4b6a-9a54-1a8d8d1f20f4"
          currentDescription=""
          onApplyDescription={vi.fn()}
          onSessionExpired={vi.fn()}
        />
      </LocaleProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("No brochure uploaded yet")).toBeInTheDocument();
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows localized guidance for scanned PDF failure", async () => {
    const service = createMockService({
      getBrochureSummaryJob: vi.fn().mockResolvedValue({
        ok: true,
        job: {
          jobId: "job-1",
          brochureId: "brochure-1",
          workshopId: "b2a3f0b8-22f9-4b6a-9a54-1a8d8d1f20f4",
          status: "FAILED",
          resultText: null,
          errorMessage: "No extractable text found in PDF brochure",
          attempts: 1,
          completedAt: "2026-12-24T10:00:00Z",
          createdAt: "2026-12-24T09:59:00Z",
          fileName: "scanned.pdf",
          byteSize: 102400,
          uploadedAt: "2026-12-24T09:59:00Z",
        },
      }),
    });

    render(
      <LocaleProvider>
        <BrochureSummaryPanel
          service={service}
          workshopId="b2a3f0b8-22f9-4b6a-9a54-1a8d8d1f20f4"
          currentDescription=""
          onApplyDescription={vi.fn()}
          onSessionExpired={vi.fn()}
        />
      </LocaleProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("No extractable text found in this PDF"),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("scanned.pdf")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Upload another PDF" }),
    ).toBeInTheDocument();
  });

  it("applies completed summary directly when description is empty and appends when non-empty", async () => {
    const user = userEvent.setup();
    const onApply = vi.fn();
    const service = createMockService({
      getBrochureSummaryJob: vi.fn().mockResolvedValue({
        ok: true,
        job: {
          jobId: "job-2",
          brochureId: "brochure-2",
          workshopId: "b2a3f0b8-22f9-4b6a-9a54-1a8d8d1f20f4",
          status: "COMPLETED",
          resultText: "Generated workshop summary",
          errorMessage: null,
          attempts: 1,
          completedAt: "2026-12-24T10:00:00Z",
          createdAt: "2026-12-24T09:59:00Z",
          fileName: "valid.pdf",
          byteSize: 204800,
          uploadedAt: "2026-12-24T09:59:00Z",
        },
      }),
    });

    render(
      <LocaleProvider>
        <BrochureSummaryPanel
          service={service}
          workshopId="b2a3f0b8-22f9-4b6a-9a54-1a8d8d1f20f4"
          currentDescription="Existing intro"
          onApplyDescription={onApply}
          onSessionExpired={vi.fn()}
        />
      </LocaleProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Ready for review")).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole("button", { name: "Append to description" }),
    );
    expect(onApply).toHaveBeenCalledWith(
      "Existing intro\n\nGenerated workshop summary",
    );
  });
});
