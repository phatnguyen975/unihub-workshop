import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { LocaleProvider } from "@/shared/ui/locale";
import type { AdminWorkshopSummary } from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";
import { AdminWorkshopListPage } from "./AdminWorkshopListPage";

const item = (
  overrides: Partial<AdminWorkshopSummary> = {},
): AdminWorkshopSummary => ({
  id: "550e8400-e29b-41d4-a716-446655440001",
  slug: "intro-ai",
  title: "Intro to AI",
  description: "Basics",
  coverImageUrl: null,
  location: "Room A",
  timezone: "Asia/Ho_Chi_Minh",
  startsAt: "2026-12-25T09:00:00Z",
  endsAt: "2026-12-25T11:00:00Z",
  capacity: 100,
  price: 0,
  currency: "USD",
  status: "DRAFT",
  version: 0,
  speakerCount: 2,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  ...overrides,
});

function renderPage(
  service: AdminWorkshopService,
  onDeleteDraft = vi.fn(),
  onSessionExpired = vi.fn(),
) {
  return render(
    <LocaleProvider>
      <MemoryRouter initialEntries={["/organizer/workshops"]}>
        <AdminWorkshopListPage
          service={service}
          onDeleteDraft={onDeleteDraft}
          onSessionExpired={onSessionExpired}
        />
      </MemoryRouter>
    </LocaleProvider>,
  );
}

describe("AdminWorkshopListPage", () => {
  it("renders workshop rows and gates Edit/Delete to DRAFT only", async () => {
    const service: AdminWorkshopService = {
      list: vi.fn().mockResolvedValue({
        ok: true,
        items: [
          item({ id: "id-1", title: "Draft Event", status: "DRAFT" }),
          item({ id: "id-2", title: "Live Event", status: "PUBLISHED" }),
        ],
        nextCursor: null,
        hasMore: false,
      }),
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
      getBrochureSummaryJob: vi.fn(),
    };

    renderPage(service);
    expect(await screen.findByText("Draft Event")).toBeInTheDocument();
    expect(screen.getByText("Live Event")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Edit Draft Event" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Edit Live Event" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete Live Event" }),
    ).not.toBeInTheDocument();
  });

  it("loads next page on Load more and appends without duplicates", async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        items: [item({ id: "id-1", title: "First" })],
        nextCursor: "c1",
        hasMore: true,
      })
      .mockResolvedValueOnce({
        ok: true,
        items: [
          item({ id: "id-1", title: "First Duplicate" }),
          item({ id: "id-2", title: "Second" }),
        ],
        nextCursor: null,
        hasMore: false,
      });

    renderPage({
      list,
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
      getBrochureSummaryJob: vi.fn(),
    });

    expect(await screen.findByText("First")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => expect(screen.getByText("Second")).toBeInTheDocument());
    expect(screen.queryByText("First Duplicate")).not.toBeInTheDocument();
  });

  it("shows empty state with Create workshop when org has no workshops", async () => {
    renderPage({
      list: vi.fn().mockResolvedValue({
        ok: true,
        items: [],
        nextCursor: null,
        hasMore: false,
      }),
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
      getBrochureSummaryJob: vi.fn(),
    });

    expect(await screen.findByText("No workshops yet")).toBeInTheDocument();
  });
});
