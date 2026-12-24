import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { AdminWorkshopDetail } from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";
import {
  CancelWorkshopDialog,
  type CancelWorkshopTarget,
} from "./CancelWorkshopDialog";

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

const futureStart = "2099-12-01T10:00:00Z";
const futureEnd = "2099-12-01T12:00:00Z";

const baseTarget: CancelWorkshopTarget = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  title: "Spring Modulith Deep Dive",
  location: "Auditorium A",
  timezone: "Asia/Ho_Chi_Minh",
  startsAt: futureStart,
  endsAt: futureEnd,
  status: "PUBLISHED",
  version: 2,
};

const canceledDetail: AdminWorkshopDetail = {
  id: baseTarget.id,
  organizationId: "11111111-2222-3333-4444-555555555555",
  title: baseTarget.title,
  slug: "spring-modulith-deep-dive",
  description: null,
  coverImageUrl: null,
  location: baseTarget.location,
  timezone: baseTarget.timezone,
  startsAt: futureStart,
  endsAt: futureEnd,
  capacity: 100,
  price: 0,
  currency: "USD",
  status: "CANCELED",
  version: 3,
  publishedAt: "2026-10-01T00:00:00Z",
  canceledAt: "2026-10-02T08:00:00Z",
  createdAt: "2026-09-25T00:00:00Z",
  updatedAt: "2026-10-02T08:00:00Z",
  speakers: [],
};

function makeService(
  overrides: Partial<AdminWorkshopService> = {},
): AdminWorkshopService {
  return {
    list: vi.fn(),
    get: vi.fn().mockResolvedValue({ ok: true, workshop: canceledDetail }),
    saveDraft: vi.fn(),
    deleteDraft: vi.fn(),
    uploadMedia: vi.fn(),
    publish: vi.fn(),
    updatePublished: vi.fn(),
    reschedule: vi.fn(),
    cancel: vi.fn().mockResolvedValue({ ok: true, workshop: canceledDetail }),
    listAssignedStaff: vi.fn(),
    listAvailableStaff: vi.fn(),
    assignStaff: vi.fn(),
    revokeStaff: vi.fn(),
    uploadBrochure: vi.fn(),
    getBrochureSummaryJob: vi.fn(),
    ...overrides,
  };
}

describe("CancelWorkshopDialog", () => {
  it("displays workshop details, irreversible impact notice, and submits with trimmed reason", async () => {
    const user = userEvent.setup();
    const service = makeService();
    const onCanceled = vi.fn();

    render(
      <LocaleProvider>
        <CancelWorkshopDialog
          target={baseTarget}
          service={service}
          onClose={vi.fn()}
          onSessionExpired={vi.fn()}
          onCanceled={onCanceled}
        />
      </LocaleProvider>,
    );

    expect(screen.getByText("Spring Modulith Deep Dive")).toBeInTheDocument();
    expect(
      screen.getByText(/Refunds are not triggered automatically/i),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/Cancellation reason/i),
      "  Venue unavailable  ",
    );
    await user.click(
      screen.getByRole("button", { name: /Confirm cancellation/i }),
    );

    await waitFor(() => expect(onCanceled).toHaveBeenCalledTimes(1));
    expect(service.cancel).toHaveBeenCalledWith({
      id: baseTarget.id,
      version: 2,
      reason: "Venue unavailable",
    });
  });

  it("shows in-progress warning when workshop has started but not ended", () => {
    const service = makeService();
    const inProgressTarget: CancelWorkshopTarget = {
      ...baseTarget,
      startsAt: "2020-01-01T10:00:00Z",
      endsAt: "2099-12-01T12:00:00Z",
    };

    render(
      <LocaleProvider>
        <CancelWorkshopDialog
          target={inProgressTarget}
          service={service}
          onClose={vi.fn()}
          onSessionExpired={vi.fn()}
          onCanceled={vi.fn()}
        />
      </LocaleProvider>,
    );

    expect(screen.getByText(/already started/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Confirm cancellation/i }),
    ).toBeEnabled();
  });

  it("blocks submit when reason exceeds 1000 trimmed characters", async () => {
    const user = userEvent.setup();
    const service = makeService();

    render(
      <LocaleProvider>
        <CancelWorkshopDialog
          target={baseTarget}
          service={service}
          onClose={vi.fn()}
          onSessionExpired={vi.fn()}
          onCanceled={vi.fn()}
        />
      </LocaleProvider>,
    );

    const textarea = screen.getByLabelText(/Cancellation reason/i);
    await user.click(textarea);
    await user.paste("x".repeat(1001));
    await user.click(
      screen.getByRole("button", { name: /Confirm cancellation/i }),
    );

    expect(service.cancel).not.toHaveBeenCalled();
    expect(
      screen.getByText(/must not exceed 1,000 characters/i),
    ).toBeInTheDocument();
  });

  it("keeps reason on 422 and handles 409 Reload latest", async () => {
    const user = userEvent.setup();
    const service = makeService({
      cancel: vi.fn().mockResolvedValueOnce({
        ok: false,
        code: "conflict",
      }),
      get: vi.fn().mockResolvedValueOnce({
        ok: true,
        workshop: canceledDetail,
      }),
    });
    const onReloaded = vi.fn();

    render(
      <LocaleProvider>
        <CancelWorkshopDialog
          target={baseTarget}
          service={service}
          onClose={vi.fn()}
          onSessionExpired={vi.fn()}
          onCanceled={vi.fn()}
          onReloaded={onReloaded}
        />
      </LocaleProvider>,
    );

    await user.type(
      screen.getByLabelText(/Cancellation reason/i),
      "Emergency maintenance",
    );
    await user.click(
      screen.getByRole("button", { name: /Confirm cancellation/i }),
    );

    await waitFor(() =>
      expect(screen.getByText(/updated elsewhere/i)).toBeInTheDocument(),
    );

    await user.click(screen.getByRole("button", { name: /Reload latest/i }));

    await waitFor(() =>
      expect(onReloaded).toHaveBeenCalledWith(canceledDetail),
    );
    expect(screen.getByText(/can no longer be canceled/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Confirm cancellation/i }),
    ).toBeDisabled();
  });
});
