import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { AdminWorkshopDetail } from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";
import { PublishedWorkshopEditorPage } from "./PublishedWorkshopEditorPage";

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

const publishedWorkshop: AdminWorkshopDetail = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  organizationId: "org-1",
  title: "Published Workshop",
  slug: "published-workshop",
  description: "Original description",
  coverImageUrl: "https://cdn.example.com/cover.jpg",
  location: "Auditorium A",
  timezone: "Asia/Ho_Chi_Minh",
  startsAt: "2099-10-15T09:00:00Z",
  endsAt: "2099-10-15T12:00:00Z",
  capacity: 100,
  price: 0,
  currency: "USD",
  status: "PUBLISHED",
  version: 1,
  publishedAt: "2026-10-01T10:00:00Z",
  canceledAt: null,
  createdAt: "2026-09-25T10:00:00Z",
  updatedAt: "2026-10-01T10:00:00Z",
  speakers: [],
};

describe("PublishedWorkshopEditorPage", () => {
  it("renders editable fields and locked workshop details", () => {
    render(
      <MemoryRouter>
        <LocaleProvider>
          <PublishedWorkshopEditorPage
            service={makeService()}
            workshop={publishedWorkshop}
            organizationLabel="Engineering Club"
            onSessionExpired={vi.fn()}
          />
        </LocaleProvider>
      </MemoryRouter>,
    );

    expect(screen.getByLabelText(/title/i)).toHaveValue("Published Workshop");
    expect(screen.getByLabelText(/capacity/i)).toHaveValue(100);
    expect(screen.getByText("Engineering Club")).toBeInTheDocument();
    expect(screen.getByText("Auditorium A")).toBeInTheDocument();
  });

  it("submits allowed fields and sends empty string when description is cleared", async () => {
    const user = userEvent.setup();
    const updated = {
      ...publishedWorkshop,
      title: "Updated Title",
      description: null,
      version: 2,
    };
    const service = makeService({
      updatePublished: vi
        .fn()
        .mockResolvedValue({ ok: true, workshop: updated }),
    });
    const onUpdated = vi.fn();

    render(
      <MemoryRouter>
        <LocaleProvider>
          <PublishedWorkshopEditorPage
            service={service}
            workshop={publishedWorkshop}
            organizationLabel="Engineering Club"
            onSessionExpired={vi.fn()}
            onWorkshopUpdated={onUpdated}
          />
        </LocaleProvider>
      </MemoryRouter>,
    );

    const titleInput = screen.getByLabelText(/title/i);
    await user.clear(titleInput);
    await user.type(titleInput, "Updated Title");

    const descInput = screen.getByLabelText(/description/i);
    await user.clear(descInput);

    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      expect(service.updatePublished).toHaveBeenCalledWith({
        id: publishedWorkshop.id,
        version: 1,
        title: "Updated Title",
        description: "",
        coverImageUrl: "https://cdn.example.com/cover.jpg",
        capacity: 100,
      });
      expect(onUpdated).toHaveBeenCalledWith(updated);
    });
  });

  it("preserves edits and shows Reload latest on 409 conflict", async () => {
    const user = userEvent.setup();
    const service = makeService({
      updatePublished: vi.fn().mockResolvedValue({
        ok: false,
        code: "conflict",
        detail: "Version conflict",
      }),
      get: vi.fn().mockResolvedValue({
        ok: true,
        workshop: { ...publishedWorkshop, version: 3 },
      }),
    });

    render(
      <MemoryRouter>
        <LocaleProvider>
          <PublishedWorkshopEditorPage
            service={service}
            workshop={publishedWorkshop}
            organizationLabel="Engineering Club"
            onSessionExpired={vi.fn()}
          />
        </LocaleProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: /save changes/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /updated elsewhere/i,
    );

    await user.click(screen.getByRole("button", { name: /reload latest/i }));
    await waitFor(() => {
      expect(service.get).toHaveBeenCalledWith(publishedWorkshop.id);
    });
  });
});
