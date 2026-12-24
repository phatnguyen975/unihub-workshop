import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { AdminWorkshopService } from "../../services/adminContract";
import { RevokeStaffDialog } from "./RevokeStaffDialog";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});

const sampleStaff = {
  userId: "u1",
  fullName: "Alice Nguyen",
  email: "alice@example.com",
  avatarUrl: null,
  phoneNumber: null,
  assignedAt: "2026-10-01T10:00:00Z",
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
    revokeStaff: vi.fn().mockResolvedValue({ ok: true }),
    uploadBrochure: vi.fn(),
    getBrochureSummaryJob: vi.fn(),
    ...overrides,
  };
}

describe("RevokeStaffDialog", () => {
  it("confirms revoke and invokes onRevoked", async () => {
    const user = userEvent.setup();
    const service = makeService();
    const onRevoked = vi.fn();
    const onClose = vi.fn();

    render(
      <LocaleProvider>
        <RevokeStaffDialog
          staff={sampleStaff}
          workshopId="w1"
          workshopTitle="React Conf"
          service={service}
          onClose={onClose}
          onSessionExpired={vi.fn()}
          onRevoked={onRevoked}
        />
      </LocaleProvider>,
    );

    expect(screen.getByText("Alice Nguyen")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Confirm revoke/i }));

    await waitFor(() => {
      expect(service.revokeStaff).toHaveBeenCalledWith("w1", "u1");
      expect(onRevoked).toHaveBeenCalledWith(sampleStaff, false);
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it("shows server error on 409 conflict and calls onEligibilityChanged", async () => {
    const user = userEvent.setup();
    const service = makeService({
      revokeStaff: vi.fn().mockResolvedValue({
        ok: false,
        code: "conflict",
        detail: "Workshop is no longer published.",
      }),
    });
    const onEligibilityChanged = vi.fn();

    render(
      <LocaleProvider>
        <RevokeStaffDialog
          staff={sampleStaff}
          workshopId="w1"
          workshopTitle="React Conf"
          service={service}
          onClose={vi.fn()}
          onSessionExpired={vi.fn()}
          onRevoked={vi.fn()}
          onEligibilityChanged={onEligibilityChanged}
        />
      </LocaleProvider>,
    );

    await user.click(screen.getByRole("button", { name: /Confirm revoke/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Workshop is no longer published.",
      );
      expect(onEligibilityChanged).toHaveBeenCalledTimes(1);
    });
  });
});
