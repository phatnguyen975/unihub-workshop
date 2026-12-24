import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/Locale";
import type { AdminWorkshopDetail } from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";
import { BrochureSummaryCard } from "./BrochureSummaryCard";

const baseWorkshop: AdminWorkshopDetail = {
  id: "b2a3f0b8-22f9-4b6a-9a54-1a8d8d1f20f4",
  organizationId: "org-1",
  title: "Workshop A",
  slug: "workshop-a",
  description: null,
  coverImageUrl: null,
  location: "Room 101",
  timezone: "Asia/Ho_Chi_Minh",
  startsAt: null,
  endsAt: null,
  capacity: 50,
  price: 0,
  currency: "USD",
  status: "DRAFT",
  version: 1,
  publishedAt: null,
  canceledAt: null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  speakers: [],
};

function makeService(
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
    getBrochureSummaryJob: vi
      .fn()
      .mockResolvedValue({ ok: false, code: "not-found" }),
    ...overrides,
  };
}

describe("BrochureSummaryCard", () => {
  it("shows empty card with link to editor for DRAFT workshops", async () => {
    render(
      <MemoryRouter>
        <LocaleProvider>
          <BrochureSummaryCard
            workshop={baseWorkshop}
            service={makeService()}
            onSessionExpired={vi.fn()}
          />
        </LocaleProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("No brochure attached to this workshop yet."),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("link", { name: "Manage brochure in editor" }),
    ).toHaveAttribute("href", `/organizer/workshops/${baseWorkshop.id}/edit`);
  });

  it("hides card for COMPLETED workshops with no brochure", async () => {
    const { container } = render(
      <MemoryRouter>
        <LocaleProvider>
          <BrochureSummaryCard
            workshop={{ ...baseWorkshop, status: "COMPLETED" }}
            service={makeService()}
            onSessionExpired={vi.fn()}
          />
        </LocaleProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(container).toBeEmptyDOMElement();
    });
  });
});
