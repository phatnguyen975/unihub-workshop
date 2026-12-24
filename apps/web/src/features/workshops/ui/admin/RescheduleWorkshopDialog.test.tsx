import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { AdminWorkshopDetail } from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";
import {
  RescheduleWorkshopDialog,
  type RescheduleWorkshopTarget,
} from "./RescheduleWorkshopDialog";

beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.open = true;
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function close() {
      this.open = false;
    };
  }
});

const publishedDetail: AdminWorkshopDetail = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  organizationId: "11111111-2222-3333-4444-555555555555",
  title: "Spring Modulith",
  slug: "spring-modulith",
  description: null,
  coverImageUrl: null,
  location: "Room A",
  timezone: "Asia/Ho_Chi_Minh",
  startsAt: "2028-12-01T10:00:00Z",
  endsAt: "2028-12-01T12:00:00Z",
  capacity: 100,
  price: 0,
  currency: "USD",
  status: "PUBLISHED",
  version: 3,
  publishedAt: "2026-10-01T00:00:00Z",
  canceledAt: null,
  createdAt: "2026-09-25T00:00:00Z",
  updatedAt: "2026-10-01T15:00:00Z",
  speakers: [],
};

const target: RescheduleWorkshopTarget = {
  id: publishedDetail.id,
  title: publishedDetail.title,
  location: publishedDetail.location,
  timezone: publishedDetail.timezone,
  startsAt: "2028-11-01T10:00:00Z",
  endsAt: "2028-11-01T12:00:00Z",
  version: 2,
  speakerCount: 1,
};

function makeService(
  overrides: Partial<AdminWorkshopService> = {},
): AdminWorkshopService {
  return {
    list: vi.fn(),
    get: vi.fn().mockResolvedValue({ ok: true, workshop: publishedDetail }),
    saveDraft: vi.fn(),
    deleteDraft: vi.fn(),
    uploadMedia: vi.fn(),
    publish: vi.fn(),
    updatePublished: vi.fn(),
    reschedule: vi
      .fn()
      .mockResolvedValue({ ok: true, workshop: publishedDetail }),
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

describe("RescheduleWorkshopDialog", () => {
  it("blocks unchanged schedule submission with inline alert", async () => {
    const service = makeService();
    render(
      <LocaleProvider>
        <RescheduleWorkshopDialog
          target={target}
          service={service}
          onClose={vi.fn()}
          onSessionExpired={vi.fn()}
          onRescheduled={vi.fn()}
        />
      </LocaleProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Confirm reschedule" }));
    expect(
      await screen.findByText(
        "Choose a schedule different from the current start and end times.",
      ),
    ).toBeInTheDocument();
    expect(service.reschedule).not.toHaveBeenCalled();
  });

  it("submits new future schedule and notifies parent on 200 OK", async () => {
    const service = makeService();
    const onRescheduled = vi.fn();
    const onClose = vi.fn();

    render(
      <LocaleProvider>
        <RescheduleWorkshopDialog
          target={target}
          service={service}
          onClose={onClose}
          onSessionExpired={vi.fn()}
          onRescheduled={onRescheduled}
        />
      </LocaleProvider>,
    );

    fireEvent.change(screen.getByLabelText("New start time"), {
      target: { value: "2028-12-01T10:00" },
    });
    fireEvent.change(screen.getByLabelText("New end time"), {
      target: { value: "2028-12-01T12:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm reschedule" }));

    await waitFor(() => expect(onRescheduled).toHaveBeenCalledTimes(1));
    expect(service.reschedule).toHaveBeenCalledWith(
      expect.objectContaining({
        id: target.id,
        version: 2,
      }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows 422 collision details while keeping dialog inputs intact", async () => {
    const service = makeService({
      reschedule: vi.fn().mockResolvedValue({
        ok: false,
        code: "validation",
        detail: "Speaker schedule collision detected.",
        validationErrors: ["speakers: jane@speaker.com overlaps"],
      }),
    });

    render(
      <LocaleProvider>
        <RescheduleWorkshopDialog
          target={target}
          service={service}
          onClose={vi.fn()}
          onSessionExpired={vi.fn()}
          onRescheduled={vi.fn()}
        />
      </LocaleProvider>,
    );

    fireEvent.change(screen.getByLabelText("New start time"), {
      target: { value: "2028-12-05T10:00" },
    });
    fireEvent.change(screen.getByLabelText("New end time"), {
      target: { value: "2028-12-05T12:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm reschedule" }));

    expect(
      await screen.findByText("Speaker schedule collision detected."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("speakers: jane@speaker.com overlaps"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("New start time")).toHaveValue(
      "2028-12-05T10:00",
    );
  });

  it("offers Reload latest on 409 conflict and refreshes target version", async () => {
    const service = makeService({
      reschedule: vi.fn().mockResolvedValue({ ok: false, code: "conflict" }),
    });
    const onReloaded = vi.fn();

    render(
      <LocaleProvider>
        <RescheduleWorkshopDialog
          target={target}
          service={service}
          onClose={vi.fn()}
          onSessionExpired={vi.fn()}
          onRescheduled={vi.fn()}
          onReloaded={onReloaded}
        />
      </LocaleProvider>,
    );

    fireEvent.change(screen.getByLabelText("New start time"), {
      target: { value: "2028-12-05T10:00" },
    });
    fireEvent.change(screen.getByLabelText("New end time"), {
      target: { value: "2028-12-05T12:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm reschedule" }));

    const reloadBtn = await screen.findByRole("button", {
      name: "Reload latest",
    });
    fireEvent.click(reloadBtn);

    await waitFor(() => expect(service.get).toHaveBeenCalledWith(target.id));
    expect(onReloaded).toHaveBeenCalledWith(publishedDetail);
  });
});
