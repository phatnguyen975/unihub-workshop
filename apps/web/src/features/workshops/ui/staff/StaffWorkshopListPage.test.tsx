import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { StaffAssignedWorkshopItem } from "../../model/staff";
import type { StaffWorkshopService } from "../../services/staffContract";
import { StaffWorkshopListPage } from "./StaffWorkshopListPage";

const sampleWorkshop: StaffAssignedWorkshopItem = {
  id: "b2a3f0b8-22f9-4b6a-9a54-1a8d8d1f20f4",
  title: "Python for Data Science",
  slug: "python-for-data-science",
  description: "Hands-on intro",
  coverImageUrl: null,
  location: "Building A, Room 301",
  startsAt: "2026-12-15T09:00:00Z",
  endsAt: "2026-12-15T12:00:00Z",
  timezone: "Asia/Ho_Chi_Minh",
  status: "PUBLISHED",
  organizationName: "CS Faculty",
  assignedAt: "2026-12-01T08:00:00Z",
};

function makeService(
  overrides: Partial<StaffWorkshopService> = {},
): StaffWorkshopService {
  return {
    listAssigned: vi.fn().mockResolvedValue({
      kind: "ok",
      items: [sampleWorkshop],
      nextCursor: null,
      hasMore: false,
    }),
    getAssignedDetail: vi.fn(),
    getAttendanceSnapshot: vi.fn(),
    ...overrides,
  };
}

function renderList(
  service: StaffWorkshopService,
  initialEntry = "/staff/workshops",
  onSessionExpired = vi.fn(),
) {
  return render(
    <LocaleProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <StaffWorkshopListPage
          service={service}
          onSessionExpired={onSessionExpired}
        />
      </MemoryRouter>
    </LocaleProvider>,
  );
}

describe("StaffWorkshopListPage", () => {
  it("renders assigned workshops on initial load", async () => {
    const service = makeService();
    renderList(service);

    expect(
      await screen.findByText("Python for Data Science"),
    ).toBeInTheDocument();
    expect(screen.getByText("Building A, Room 301")).toBeInTheDocument();
    expect(screen.getByText("CS Faculty")).toBeInTheDocument();
  });

  it("shows empty state when no workshops are assigned", async () => {
    const service = makeService({
      listAssigned: vi.fn().mockResolvedValue({
        kind: "ok",
        items: [],
        nextCursor: null,
        hasMore: false,
      }),
    });
    renderList(service);

    expect(
      await screen.findByText("No workshops assigned yet"),
    ).toBeInTheDocument();
  });

  it("appends next page on Load more without duplicating IDs", async () => {
    const second: StaffAssignedWorkshopItem = {
      ...sampleWorkshop,
      id: "c3b4f0b8-22f9-4b6a-9a54-1a8d8d1f20f5",
      title: "Cloud Architecture Lab",
    };
    const listAssigned = vi
      .fn()
      .mockResolvedValueOnce({
        kind: "ok",
        items: [sampleWorkshop],
        nextCursor: "cursor-1",
        hasMore: true,
      })
      .mockResolvedValueOnce({
        kind: "ok",
        items: [sampleWorkshop, second],
        nextCursor: null,
        hasMore: false,
      });

    renderList(makeService({ listAssigned }));

    const loadMore = await screen.findByRole("button", { name: "Load more" });
    await userEvent.click(loadMore);

    expect(
      await screen.findByText("Cloud Architecture Lab"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Python for Data Science")).toHaveLength(1);
    expect(
      screen.queryByRole("button", { name: "Load more" }),
    ).not.toBeInTheDocument();
  });

  it("redirects on 401 unauthorized response", async () => {
    const onSessionExpired = vi.fn();
    const service = makeService({
      listAssigned: vi
        .fn()
        .mockResolvedValue({ kind: "error", code: "unauthorized" }),
    });
    renderList(service, "/staff/workshops", onSessionExpired);

    await waitFor(() => expect(onSessionExpired).toHaveBeenCalledTimes(1));
  });
});
