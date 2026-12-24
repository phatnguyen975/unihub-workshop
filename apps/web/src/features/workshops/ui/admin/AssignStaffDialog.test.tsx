import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { AdminWorkshopService } from "../../services/adminContract";
import { AssignStaffDialog } from "./AssignStaffDialog";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});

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
    listAvailableStaff: vi.fn().mockResolvedValue({
      ok: true,
      items: [
        {
          userId: "u1",
          fullName: "Alice Nguyen",
          email: "alice@example.com",
          avatarUrl: null,
          phoneNumber: null,
          activeAssignmentsCount: 1,
        },
        {
          userId: "u2",
          fullName: "Bob Tran",
          email: "bob@example.com",
          avatarUrl: null,
          phoneNumber: null,
          activeAssignmentsCount: 3,
        },
      ],
      nextCursor: null,
      hasMore: false,
    }),
    assignStaff: vi.fn().mockResolvedValue({
      ok: true,
      workshopId: "w1",
      assignedStaffs: [
        {
          userId: "u1",
          fullName: "Alice Nguyen",
          email: "alice@example.com",
          avatarUrl: null,
          phoneNumber: null,
          assignedAt: "2026-10-01T10:00:00Z",
        },
      ],
    }),
    revokeStaff: vi.fn(),
    uploadBrochure: vi.fn(),
    getBrochureSummaryJob: vi.fn(),
    ...overrides,
  };
}

describe("AssignStaffDialog", () => {
  it("loads available staff, selects multiple, and submits batch assign", async () => {
    const user = userEvent.setup();
    const service = makeService();
    const onAssigned = vi.fn();
    const onClose = vi.fn();

    render(
      <LocaleProvider>
        <AssignStaffDialog
          open={true}
          workshopId="w1"
          workshopTitle="React Conf"
          service={service}
          onClose={onClose}
          onSessionExpired={vi.fn()}
          onAssigned={onAssigned}
        />
      </LocaleProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Alice Nguyen")).toBeInTheDocument();
    });
    expect(screen.getByText("1 active workshop")).toBeInTheDocument();
    expect(screen.getByText("3 active workshops")).toBeInTheDocument();

    await user.click(screen.getByLabelText(/Alice Nguyen/i));
    expect(screen.getByText("1 / 50 selected")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Confirm assign/i }));

    await waitFor(() => {
      expect(service.assignStaff).toHaveBeenCalledWith("w1", ["u1"]);
      expect(onAssigned).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it("keeps dialog open with selection on 409 conflict and offers Refresh list", async () => {
    const user = userEvent.setup();
    const service = makeService({
      assignStaff: vi.fn().mockResolvedValue({
        ok: false,
        code: "conflict",
        detail: "Schedule conflict detected.",
      }),
    });
    const onClose = vi.fn();

    render(
      <LocaleProvider>
        <AssignStaffDialog
          open={true}
          workshopId="w1"
          workshopTitle="React Conf"
          service={service}
          onClose={onClose}
          onSessionExpired={vi.fn()}
          onAssigned={vi.fn()}
        />
      </LocaleProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Alice Nguyen")).toBeInTheDocument();
    });
    await user.click(screen.getByLabelText(/Alice Nguyen/i));
    await user.click(screen.getByRole("button", { name: /Confirm assign/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Schedule conflict detected.",
      );
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: /Refresh list/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 / 50 selected")).toBeInTheDocument();
  });
});
