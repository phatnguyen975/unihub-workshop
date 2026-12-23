import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type {
  RegistrationRosterService,
  RosterStreamHandlers,
} from "../../services/rosterContract";
import { RegistrationRosterPage } from "./RegistrationRosterPage";

const WORKSHOP_ID = "3fa85f64-5717-4562-b3fc-2c963f66afa6";

const SUMMARY = {
  workshopId: WORKSHOP_ID,
  capacity: 100,
  confirmedCount: 72,
  pendingCount: 5,
  availableSeats: 23,
  occupancyPercentage: 72,
  lastUpdatedAt: "2026-10-28T14:00:00Z",
};

const ITEM_1 = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  student: {
    id: "2c624232-cfe8-4b93-9f74-95e1f3f24df9",
    fullName: "Nguyen Van A",
    studentNumber: "23123456",
    email: "23123456@student.hcmus.edu.vn",
  },
  status: "CONFIRMED" as const,
  price: 0,
  currency: "USD",
  registeredAt: "2026-10-15T09:00:00Z",
};

const ITEM_2 = {
  id: "8d9e6679-7425-40de-944b-e07fc1f90ae8",
  student: {
    id: "3d624232-cfe8-4b93-9f74-95e1f3f24df0",
    fullName: "Tran Thi B",
    studentNumber: "23123457",
    email: "23123457@student.hcmus.edu.vn",
  },
  status: "PENDING" as const,
  price: 15,
  currency: "USD",
  registeredAt: "2026-10-16T10:00:00Z",
};

function createService(
  overrides?: Partial<RegistrationRosterService>,
): RegistrationRosterService {
  return {
    getSummary: vi.fn().mockResolvedValue({ ok: true, summary: SUMMARY }),
    getRoster: vi.fn().mockResolvedValue({
      ok: true,
      items: [ITEM_1],
      nextCursor: null,
      hasMore: false,
    }),
    subscribeUpdates: vi.fn((_id, handlers) => {
      handlers.onStateChange("live");
    }),
    ...overrides,
  };
}

function renderPage(
  service: RegistrationRosterService,
  options?: { status?: string; onSessionExpired?: () => void },
) {
  return render(
    <MemoryRouter>
      <LocaleProvider>
        <RegistrationRosterPage
          service={service}
          workshopId={WORKSHOP_ID}
          workshop={{
            title: "React Architecture Workshop",
            status: options?.status ?? "PUBLISHED",
            startsAt: "2026-11-01T09:00:00Z",
          }}
          onSessionExpired={options?.onSessionExpired ?? vi.fn()}
        />
      </LocaleProvider>
    </MemoryRouter>,
  );
}

describe("RegistrationRosterPage", () => {
  it("renders summary KPIs and attendee roster on load", async () => {
    const service = createService();
    renderPage(service);

    await waitFor(() => {
      expect(screen.getAllByText("Nguyen Van A").length).toBeGreaterThan(0);
    });
    expect(screen.getByText("72")).toBeInTheDocument();
    expect(screen.getByText("23")).toBeInTheDocument();
    expect(screen.getByText("72%")).toBeInTheDocument();
    expect(screen.getByText("Live")).toBeInTheDocument();
  });

  it("resets cursor and filters by status when selecting a filter chip", async () => {
    const user = userEvent.setup();
    const getRoster = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        items: [ITEM_1],
        nextCursor: "c1",
        hasMore: true,
      })
      .mockResolvedValueOnce({
        ok: true,
        items: [ITEM_2],
        nextCursor: null,
        hasMore: false,
      });

    renderPage(createService({ getRoster }));
    await waitFor(() =>
      expect(screen.getAllByText("Nguyen Van A").length).toBeGreaterThan(0),
    );

    await user.click(screen.getByRole("button", { name: "Pending" }));
    await waitFor(() =>
      expect(screen.getAllByText("Tran Thi B").length).toBeGreaterThan(0),
    );

    expect(getRoster).toHaveBeenLastCalledWith(
      WORKSHOP_ID,
      { size: 20, status: "PENDING" },
      expect.any(AbortSignal),
    );
  });

  it("appends deduplicated rows on Load more", async () => {
    const user = userEvent.setup();
    const getRoster = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        items: [ITEM_1],
        nextCursor: "cursor-1",
        hasMore: true,
      })
      .mockResolvedValueOnce({
        ok: true,
        items: [ITEM_1, ITEM_2],
        nextCursor: null,
        hasMore: false,
      });

    renderPage(createService({ getRoster }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Load more" })).toBeVisible(),
    );

    await user.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() =>
      expect(screen.getAllByText("Tran Thi B").length).toBeGreaterThan(0),
    );
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("updates KPI summary in place and shows refresh banner on SSE event", async () => {
    let capturedHandlers: RosterStreamHandlers | null = null;
    const service = createService({
      subscribeUpdates: vi.fn((_id, handlers) => {
        capturedHandlers = handlers;
        handlers.onStateChange("live");
      }),
    });

    renderPage(service);
    await waitFor(() => expect(screen.getByText("72")).toBeInTheDocument());

    capturedHandlers!.onEvent({
      workshopId: WORKSHOP_ID,
      capacity: 100,
      confirmedCount: 80,
      pendingCount: 2,
      availableSeats: 18,
      lastUpdatedAt: "2026-10-28T15:00:00Z",
    });

    await waitFor(() => expect(screen.getByText("80")).toBeInTheDocument());
    expect(
      screen.getByText("New registration updates are available."),
    ).toBeInTheDocument();
  });

  it("shows DRAFT read-only note when workshop status is DRAFT", async () => {
    renderPage(
      createService({
        getRoster: vi.fn().mockResolvedValue({
          ok: true,
          items: [],
          nextCursor: null,
          hasMore: false,
        }),
      }),
      { status: "DRAFT" },
    );

    await waitFor(() =>
      expect(
        screen.getByText(/This workshop is still a draft/i),
      ).toBeInTheDocument(),
    );
    expect(screen.getByText("No registrations yet")).toBeInTheDocument();
  });

  it("calls onSessionExpired on 401 unauthorized", async () => {
    const onSessionExpired = vi.fn();
    renderPage(
      createService({
        getSummary: vi
          .fn()
          .mockResolvedValue({ ok: false, code: "unauthorized" }),
      }),
      { onSessionExpired },
    );

    await waitFor(() => expect(onSessionExpired).toHaveBeenCalledTimes(1));
  });
});
