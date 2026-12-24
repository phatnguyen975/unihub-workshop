import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { LocaleProvider } from "@/shared/ui/locale";
import type { AdminWorkshopDetail } from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";
import { AdminWorkshopDetailPage } from "./AdminWorkshopDetailPage";

const ID = "550e8400-e29b-41d4-a716-446655440001";

const detail = (
  overrides: Partial<AdminWorkshopDetail> = {},
): AdminWorkshopDetail => ({
  id: ID,
  organizationId: "11111111-2222-3333-4444-555555555555",
  title: "Workshop Detail",
  slug: "workshop-detail",
  description: "Full description",
  coverImageUrl: null,
  location: "Auditorium A",
  timezone: "Asia/Ho_Chi_Minh",
  startsAt: "2026-12-25T09:00:00Z",
  endsAt: "2026-12-25T11:00:00Z",
  capacity: 120,
  price: 10,
  currency: "USD",
  status: "DRAFT",
  version: 0,
  publishedAt: null,
  canceledAt: null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  speakers: [
    {
      id: "sp-1",
      name: "Dr. Alan Turing",
      email: "alan@uni.edu",
      bio: "AI Researcher",
      avatarUrl: null,
      linkedinUrl: "https://linkedin.com/in/alan",
      sortOrder: 0,
    },
  ],
  ...overrides,
});

function renderPage(service: AdminWorkshopService) {
  return render(
    <LocaleProvider>
      <MemoryRouter>
        <AdminWorkshopDetailPage
          service={service}
          workshopId={ID}
          onSessionExpired={vi.fn()}
          onDeleteDraft={vi.fn()}
        />
      </MemoryRouter>
    </LocaleProvider>,
  );
}

describe("AdminWorkshopDetailPage", () => {
  it("shows Edit draft and Delete draft actions for DRAFT workshops", async () => {
    renderPage({
      list: vi.fn(),
      get: vi.fn().mockResolvedValue({ ok: true, workshop: detail() }),
      saveDraft: vi.fn(),
      deleteDraft: vi.fn(),
      uploadMedia: vi.fn(),
      publish: vi.fn(),
      updatePublished: vi.fn(),
      reschedule: vi.fn(),
      cancel: vi.fn(),
      listAssignedStaff: vi.fn().mockResolvedValue({
        ok: true,
        items: [],
        nextCursor: null,
        hasMore: false,
      }),
      listAvailableStaff: vi.fn(),
      assignStaff: vi.fn(),
      revokeStaff: vi.fn(),
      uploadBrochure: vi.fn(),
      getBrochureSummaryJob: vi
        .fn()
        .mockResolvedValue({ ok: false, code: "not-found" }),
    });

    expect(await screen.findByText("Workshop Detail")).toBeInTheDocument();
    expect(screen.getByText("Dr. Alan Turing")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Edit draft" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Delete draft" }),
    ).toBeInTheDocument();
  });

  it("hides Edit/Delete and shows publishedAt for PUBLISHED workshops", async () => {
    renderPage({
      list: vi.fn(),
      get: vi.fn().mockResolvedValue({
        ok: true,
        workshop: detail({
          status: "PUBLISHED",
          publishedAt: "2026-12-02T00:00:00Z",
        }),
      }),
      saveDraft: vi.fn(),
      deleteDraft: vi.fn(),
      uploadMedia: vi.fn(),
      publish: vi.fn(),
      updatePublished: vi.fn(),
      reschedule: vi.fn(),
      cancel: vi.fn(),
      listAssignedStaff: vi.fn().mockResolvedValue({
        ok: true,
        items: [],
        nextCursor: null,
        hasMore: false,
      }),
      listAvailableStaff: vi.fn(),
      assignStaff: vi.fn(),
      revokeStaff: vi.fn(),
      uploadBrochure: vi.fn(),
      getBrochureSummaryJob: vi
        .fn()
        .mockResolvedValue({ ok: false, code: "not-found" }),
    });

    expect(await screen.findByText("Workshop Detail")).toBeInTheDocument();
    expect(screen.getByText("Published at")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Edit draft" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete draft" }),
    ).not.toBeInTheDocument();
  });

  it("shows safe not-found panel for invalid/unknown workshop", async () => {
    renderPage({
      list: vi.fn(),
      get: vi.fn().mockResolvedValue({ ok: false, code: "not-found" }),
      saveDraft: vi.fn(),
      deleteDraft: vi.fn(),
      uploadMedia: vi.fn(),
      publish: vi.fn(),
      updatePublished: vi.fn(),
      reschedule: vi.fn(),
      cancel: vi.fn(),
      listAssignedStaff: vi.fn().mockResolvedValue({
        ok: true,
        items: [],
        nextCursor: null,
        hasMore: false,
      }),
      listAvailableStaff: vi.fn(),
      assignStaff: vi.fn(),
      revokeStaff: vi.fn(),
      uploadBrochure: vi.fn(),
      getBrochureSummaryJob: vi
        .fn()
        .mockResolvedValue({ ok: false, code: "not-found" }),
    });

    expect(await screen.findByText("Workshop not found")).toBeInTheDocument();
  });
});
