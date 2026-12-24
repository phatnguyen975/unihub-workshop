import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { StaffAssignedWorkshopDetail } from "../../model/staff";
import type { StaffWorkshopService } from "../../services/staffContract";
import { StaffWorkshopDetailPage } from "./StaffWorkshopDetailPage";

const WORKSHOP_ID = "b2a3f0b8-22f9-4b6a-9a54-1a8d8d1f20f4";

const sampleDetail: StaffAssignedWorkshopDetail = {
  id: WORKSHOP_ID,
  title: "Completed Robotics Lab",
  slug: "completed-robotics-lab",
  description: "Prepare badges before doors open.",
  coverImageUrl: null,
  location: "Hall B",
  startsAt: "2026-10-15T09:00:00Z",
  endsAt: "2026-10-15T12:00:00Z",
  timezone: "Asia/Ho_Chi_Minh",
  status: "COMPLETED",
  capacity: 80,
  organizationName: "Engineering Faculty",
  assignedAt: "2026-10-01T08:00:00Z",
  speakers: [
    {
      id: "spk-1",
      name: "Dr. Nguyen An",
      bio: "Robotics lead",
      avatarUrl: null,
    },
  ],
};

function makeService(
  overrides: Partial<StaffWorkshopService> = {},
): StaffWorkshopService {
  return {
    listAssigned: vi.fn(),
    getAssignedDetail: vi
      .fn()
      .mockResolvedValue({ kind: "ok", workshop: sampleDetail }),
    getAttendanceSnapshot: vi.fn().mockResolvedValue({
      kind: "ok",
      snapshot: {
        workshopId: WORKSHOP_ID,
        capacity: 80,
        confirmedCount: 60,
        checkedInCount: 45,
        checkInPercentage: 75,
      },
    }),
    ...overrides,
  };
}

function renderDetail(
  service: StaffWorkshopService,
  onSessionExpired = vi.fn(),
) {
  return render(
    <LocaleProvider>
      <MemoryRouter initialEntries={[`/staff/workshops/${WORKSHOP_ID}`]}>
        <StaffWorkshopDetailPage
          service={service}
          workshopId={WORKSHOP_ID}
          onSessionExpired={onSessionExpired}
        />
      </MemoryRouter>
    </LocaleProvider>,
  );
}

describe("StaffWorkshopDetailPage", () => {
  it("renders completed workshop detail, speakers, mobile hand-off and progress bar", async () => {
    renderDetail(makeService());

    expect(
      await screen.findByText("Completed Robotics Lab"),
    ).toBeInTheDocument();
    expect(screen.getByText("Dr. Nguyen An")).toBeInTheDocument();
    expect(screen.getByText("Check-in on Mobile")).toBeInTheDocument();
    expect(await screen.findByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "75",
    );
  });

  it("keeps workshop detail visible when attendance summary fails", async () => {
    const service = makeService({
      getAttendanceSnapshot: vi
        .fn()
        .mockResolvedValue({ kind: "error", code: "unavailable" }),
    });
    renderDetail(service);

    expect(
      await screen.findByText("Completed Robotics Lab"),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Could not load live check-in counts right now."),
    ).toBeInTheDocument();
  });

  it("shows safe fallback on 404 not found", async () => {
    const service = makeService({
      getAssignedDetail: vi
        .fn()
        .mockResolvedValue({ kind: "error", code: "not-found" }),
    });
    renderDetail(service);

    expect(
      await screen.findByText("Workshop not available"),
    ).toBeInTheDocument();
  });

  it("calls onSessionExpired on 401", async () => {
    const onSessionExpired = vi.fn();
    const service = makeService({
      getAssignedDetail: vi
        .fn()
        .mockResolvedValue({ kind: "error", code: "unauthorized" }),
    });
    renderDetail(service, onSessionExpired);

    await waitFor(() => expect(onSessionExpired).toHaveBeenCalledTimes(1));
  });
});
