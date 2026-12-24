import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { LocaleProvider } from "@/shared/ui/locale";
import type { AdminWorkshopDetail } from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";
import { WorkshopDraftEditorPage } from "./WorkshopDraftEditorPage";

const ID = "550e8400-e29b-41d4-a716-446655440001";

const draftDetail = (
  overrides: Partial<AdminWorkshopDetail> = {},
): AdminWorkshopDetail => ({
  id: ID,
  organizationId: "11111111-2222-3333-4444-555555555555",
  title: "Existing Draft",
  slug: "existing-draft",
  description: null,
  coverImageUrl: null,
  location: "Room B",
  timezone: "Asia/Ho_Chi_Minh",
  startsAt: "2026-12-25T09:00:00Z",
  endsAt: "2026-12-25T11:00:00Z",
  capacity: 50,
  price: 0,
  currency: "USD",
  status: "DRAFT",
  version: 2,
  publishedAt: null,
  canceledAt: null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  speakers: [],
  ...overrides,
});

function renderEditor(service: AdminWorkshopService, workshopId?: string) {
  return render(
    <LocaleProvider>
      <MemoryRouter>
        <WorkshopDraftEditorPage
          service={service}
          organizationLabel="Tech Club"
          workshopId={workshopId}
          onSessionExpired={vi.fn()}
        />
      </MemoryRouter>
    </LocaleProvider>,
  );
}

describe("WorkshopDraftEditorPage", () => {
  it("shows inline error when submitting with blank title", async () => {
    const saveDraft = vi.fn();
    renderEditor({
      list: vi.fn(),
      get: vi.fn(),
      saveDraft,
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
      getBrochureSummaryJob: vi
        .fn()
        .mockResolvedValue({ ok: false, code: "not-found" }),
    });

    await userEvent.click(screen.getByRole("button", { name: "Save draft" }));
    expect(screen.getByText("This field is required.")).toBeInTheDocument();
    expect(saveDraft).not.toHaveBeenCalled();
  });

  it("shows non-editable notice for PUBLISHED workshops", async () => {
    renderEditor(
      {
        list: vi.fn(),
        get: vi.fn().mockResolvedValue({
          ok: true,
          workshop: draftDetail({ status: "PUBLISHED" }),
        }),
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
        getBrochureSummaryJob: vi
          .fn()
          .mockResolvedValue({ ok: false, code: "not-found" }),
      },
      ID,
    );

    expect(
      await screen.findByText("Edit published workshop"),
    ).toBeInTheDocument();
  });

  it("shows non-editable notice when workshop is COMPLETED", async () => {
    renderEditor(
      {
        list: vi.fn(),
        get: vi.fn().mockResolvedValue({
          ok: true,
          workshop: draftDetail({ status: "COMPLETED" }),
        }),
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
        getBrochureSummaryJob: vi
          .fn()
          .mockResolvedValue({ ok: false, code: "not-found" }),
      },
      ID,
    );

    expect(
      await screen.findByText("Draft editing unavailable"),
    ).toBeInTheDocument();
  });

  it("shows 409 conflict banner with Reload latest and preserves edits", async () => {
    const saveDraft = vi.fn().mockResolvedValueOnce({
      ok: false,
      code: "conflict",
      conflictReason: "version",
      detail: "Version mismatch",
    });

    renderEditor(
      {
        list: vi.fn(),
        get: vi.fn().mockResolvedValue({ ok: true, workshop: draftDetail() }),
        saveDraft,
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
        getBrochureSummaryJob: vi
          .fn()
          .mockResolvedValue({ ok: false, code: "not-found" }),
      },
      ID,
    );

    const titleInput = await screen.findByLabelText(/Title/);
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "My Local Edit");
    await userEvent.click(screen.getByRole("button", { name: "Save draft" }));

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Reload latest" }),
      ).toBeInTheDocument(),
    );
    expect(titleInput).toHaveValue("My Local Edit");
  });
});
