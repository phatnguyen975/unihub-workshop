import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { AdminWorkshopService } from "../../services/adminContract";
import {
  PublishWorkshopDialog,
  type PublishWorkshopTarget,
} from "./PublishWorkshopDialog";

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
    getBrochureSummaryJob: vi.fn(),
    ...overrides,
  };
}

const readyTarget: PublishWorkshopTarget = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  title: "Spring Modulith",
  location: "Auditorium A",
  timezone: "Asia/Ho_Chi_Minh",
  startsAt: "2099-10-15T09:00:00Z",
  endsAt: "2099-10-15T12:00:00Z",
  capacity: 100,
  version: 0,
};

describe("PublishWorkshopDialog", () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
  });
  it("disables Confirm publish when readiness checks fail and offers Edit draft", async () => {
    const user = userEvent.setup();
    const onEditDraft = vi.fn();
    render(
      <LocaleProvider>
        <PublishWorkshopDialog
          target={{ ...readyTarget, location: null }}
          service={makeService()}
          onEditDraft={onEditDraft}
          onClose={vi.fn()}
          onSessionExpired={vi.fn()}
          onPublished={vi.fn()}
        />
      </LocaleProvider>,
    );

    const confirmBtn = screen.getByRole("button", { name: /confirm publish/i });
    expect(confirmBtn).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /edit draft/i }));
    expect(onEditDraft).toHaveBeenCalledWith(readyTarget.id);
  });

  it("publishes ready draft on confirm and calls onPublished", async () => {
    const user = userEvent.setup();
    const published = {
      id: readyTarget.id,
      organizationId: "org-1",
      title: readyTarget.title,
      slug: "spring-modulith",
      description: null,
      coverImageUrl: null,
      location: readyTarget.location,
      timezone: readyTarget.timezone,
      startsAt: readyTarget.startsAt,
      endsAt: readyTarget.endsAt,
      capacity: 100,
      price: 0,
      currency: "USD",
      status: "PUBLISHED" as const,
      version: 1,
      publishedAt: "2026-10-01T10:00:00Z",
      canceledAt: null,
      createdAt: "2026-09-25T10:00:00Z",
      updatedAt: "2026-10-01T10:00:00Z",
      speakers: [],
    };
    const service = makeService({
      publish: vi.fn().mockResolvedValue({ ok: true, workshop: published }),
    });
    const onPublished = vi.fn();

    render(
      <LocaleProvider>
        <PublishWorkshopDialog
          target={readyTarget}
          service={service}
          onClose={vi.fn()}
          onSessionExpired={vi.fn()}
          onPublished={onPublished}
        />
      </LocaleProvider>,
    );

    await user.click(screen.getByRole("button", { name: /confirm publish/i }));
    await waitFor(() => {
      expect(service.publish).toHaveBeenCalledWith(readyTarget.id, 0);
      expect(onPublished).toHaveBeenCalledWith(published);
    });
  });

  it("shows 409 conflict and reloads latest version on Reload latest", async () => {
    const user = userEvent.setup();
    const service = makeService({
      publish: vi.fn().mockResolvedValue({
        ok: false,
        code: "conflict",
        detail: "Version mismatch",
      }),
      get: vi.fn().mockResolvedValue({
        ok: true,
        workshop: {
          ...readyTarget,
          organizationId: "org-1",
          slug: "spring-modulith",
          description: null,
          coverImageUrl: null,
          price: 0,
          currency: "USD",
          status: "DRAFT",
          version: 2,
          publishedAt: null,
          canceledAt: null,
          createdAt: "2026-09-25T10:00:00Z",
          updatedAt: "2026-10-01T10:00:00Z",
          speakers: [],
        },
      }),
    });

    render(
      <LocaleProvider>
        <PublishWorkshopDialog
          target={readyTarget}
          service={service}
          onClose={vi.fn()}
          onSessionExpired={vi.fn()}
          onPublished={vi.fn()}
        />
      </LocaleProvider>,
    );

    await user.click(screen.getByRole("button", { name: /confirm publish/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /updated elsewhere/i,
    );

    await user.click(screen.getByRole("button", { name: /reload latest/i }));
    await waitFor(() => {
      expect(service.get).toHaveBeenCalledWith(readyTarget.id);
    });
  });
});
