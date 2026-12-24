import { render, screen, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { AdminWorkshopDetail } from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";
import { AssignedStaffSection } from "./AssignedStaffSection";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});

function makeWorkshop(
  overrides: Partial<AdminWorkshopDetail> = {},
): AdminWorkshopDetail {
  return {
    id: "w1",
    organizationId: "org1",
    title: "React Conf",
    slug: "react-conf",
    description: null,
    coverImageUrl: null,
    location: "Room A",
    timezone: "Asia/Ho_Chi_Minh",
    startsAt: "2099-10-01T10:00:00Z",
    endsAt: "2099-10-01T12:00:00Z",
    capacity: 100,
    price: 0,
    currency: "USD",
    status: "PUBLISHED",
    version: 1,
    publishedAt: "2026-10-01T00:00:00Z",
    canceledAt: null,
    createdAt: "2026-09-01T00:00:00Z",
    updatedAt: "2026-10-01T00:00:00Z",
    speakers: [],
    ...overrides,
  };
}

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
    listAssignedStaff: vi.fn().mockResolvedValue({
      ok: true,
      items: [
        {
          userId: "u1",
          fullName: "Alice Nguyen",
          email: "alice@example.com",
          avatarUrl: null,
          phoneNumber: "+84901234567",
          assignedAt: "2026-10-01T08:00:00Z",
        },
      ],
      nextCursor: null,
      hasMore: false,
    }),
    listAvailableStaff: vi.fn().mockResolvedValue({
      ok: true,
      items: [],
      nextCursor: null,
      hasMore: false,
    }),
    assignStaff: vi.fn(),
    revokeStaff: vi.fn(),
    uploadBrochure: vi.fn(),
    getBrochureSummaryJob: vi.fn(),
    ...overrides,
  };
}

describe("AssignedStaffSection", () => {
  it("shows Assign staff and Revoke for upcoming PUBLISHED workshop", async () => {
    render(
      <LocaleProvider>
        <AssignedStaffSection
          workshop={makeWorkshop()}
          service={makeService()}
          onSessionExpired={vi.fn()}
        />
      </LocaleProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Alice Nguyen")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /Assign staff/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Revoke/i })).toBeInTheDocument();
  });

  it("hides mutation controls and shows read-only notice for DRAFT and started PUBLISHED", async () => {
    const { rerender } = render(
      <LocaleProvider>
        <AssignedStaffSection
          workshop={makeWorkshop({ status: "DRAFT" })}
          service={makeService({
            listAssignedStaff: vi.fn().mockResolvedValue({
              ok: true,
              items: [],
              nextCursor: null,
              hasMore: false,
            }),
          })}
          onSessionExpired={vi.fn()}
        />
      </LocaleProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Publish this workshop before assigning/i),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("button", { name: /Assign staff/i }),
    ).not.toBeInTheDocument();

    rerender(
      <LocaleProvider>
        <AssignedStaffSection
          workshop={makeWorkshop({
            status: "PUBLISHED",
            startsAt: "2020-01-01T10:00:00Z",
          })}
          service={makeService()}
          onSessionExpired={vi.fn()}
        />
      </LocaleProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Roster locked — this workshop has already started/i),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("button", { name: /Revoke/i }),
    ).not.toBeInTheDocument();
  });
});
