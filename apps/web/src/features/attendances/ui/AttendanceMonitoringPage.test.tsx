import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { AttendanceSummary } from "../model/attendance";
import type {
  AttendanceMonitoringService,
  AttendanceStreamHandlers,
} from "../services/attendanceContract";
import { AttendanceMonitoringPage } from "./AttendanceMonitoringPage";

const WORKSHOP_ID = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";

const baseSummary: AttendanceSummary = {
  workshopId: WORKSHOP_ID,
  capacity: 100,
  confirmedCount: 40,
  checkedInCount: 10,
  checkInPercentage: 25,
  recentScans: [
    {
      id: "scan-1",
      registrationId: "5adb6f71-8e23-4e63-8c46-c836f6c64881",
      checkedInAt: "2026-12-24T09:04:00Z",
      createdAt: "2026-12-24T09:05:00Z",
      student: {
        id: "stu-1",
        fullName: "Ada Lovelace",
        studentNumber: "SE123456",
        email: "ada@uni.edu",
      },
    },
    {
      id: "scan-2",
      registrationId: "7b86ced9-d9c6-4efc-a629-9583b439483d",
      checkedInAt: "2026-12-24T09:03:00Z",
      createdAt: "2026-12-24T09:05:00Z",
      student: null,
    },
  ],
};

function createService(overrides?: Partial<AttendanceMonitoringService>) {
  let handlers: AttendanceStreamHandlers | null = null;
  const service: AttendanceMonitoringService = {
    getSummary: vi.fn().mockResolvedValue({ ok: true, summary: baseSummary }),
    subscribeUpdates: vi.fn((_id, h) => {
      handlers = h;
      h.onStateChange("live");
    }),
    ...overrides,
  };
  return {
    service,
    getHandlers: () => handlers,
  };
}

function renderPage(
  service: AttendanceMonitoringService,
  props?: {
    workshop?: { title: string; status: string };
    onSessionExpired?: () => void;
  },
) {
  return render(
    <MemoryRouter>
      <LocaleProvider>
        <AttendanceMonitoringPage
          service={service}
          workshopId={WORKSHOP_ID}
          workshop={props?.workshop}
          onSessionExpired={props?.onSessionExpired ?? vi.fn()}
        />
      </LocaleProvider>
    </MemoryRouter>,
  );
}

describe("AttendanceMonitoringPage", () => {
  it("renders summary KPIs, enriched student info, and registrationId fallback", async () => {
    const { service } = createService();
    renderPage(service, {
      workshop: { title: "AI Workshop", status: "PUBLISHED" },
    });

    expect(await screen.findByText("AI Workshop")).toBeInTheDocument();
    expect(screen.getAllByText("Ada Lovelace").length).toBeGreaterThan(0);
    expect(
      screen.getAllByText("Registration 7b86ced9…483d").length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("25%")).toBeInTheDocument();
    expect(screen.getByText("Live")).toBeInTheDocument();
  });

  it("shows empty state and draft notice when workshop is DRAFT", async () => {
    const { service } = createService({
      getSummary: vi.fn().mockResolvedValue({
        ok: true,
        summary: {
          ...baseSummary,
          confirmedCount: 0,
          checkedInCount: 0,
          checkInPercentage: 0,
          recentScans: [],
        },
      }),
    });
    renderPage(service, {
      workshop: { title: "Draft Workshop", status: "DRAFT" },
    });

    expect(
      await screen.findByText(
        "This workshop is still a draft. Publish it to begin tracking attendance.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("No check-ins recorded yet")).toBeInTheDocument();
  });

  it("clamps progressbar to 100 and shows warning when check-ins exceed confirmed", async () => {
    const { service } = createService({
      getSummary: vi.fn().mockResolvedValue({
        ok: true,
        summary: {
          ...baseSummary,
          confirmedCount: 2,
          checkedInCount: 3,
          checkInPercentage: 150,
        },
      }),
    });
    renderPage(service);

    const progress = await screen.findByRole("progressbar");
    expect(progress).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByText("150%")).toBeInTheDocument();
    expect(
      screen.getByText(
        /Valid check-ins exceed currently confirmed registrations/i,
      ),
    ).toBeInTheDocument();
  });

  it("keeps higher live checkedInCount when replica summary lags and coalesces refreshes", async () => {
    let resolveSecond: ((value: unknown) => void) | null = null;
    const getSummary = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, summary: baseSummary })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecond = resolve;
          }),
      )
      .mockResolvedValue({
        ok: true,
        summary: { ...baseSummary, checkedInCount: 15 },
      });

    const { service, getHandlers } = createService({ getSummary });
    renderPage(service);
    await screen.findByText("10");

    act(() => {
      getHandlers()?.onEvent({
        workshopId: WORKSHOP_ID,
        checkedInCount: 14,
        capacity: 100,
        lastSyncedAt: "2026-12-24T09:10:00Z",
      });
      getHandlers()?.onEvent({
        workshopId: WORKSHOP_ID,
        checkedInCount: 15,
        capacity: 100,
        lastSyncedAt: "2026-12-24T09:10:05Z",
      });
    });

    expect(screen.getByText("15")).toBeInTheDocument();
    expect(screen.getByText("Syncing latest data…")).toBeInTheDocument();
    expect(getSummary).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolveSecond?.({ ok: true, summary: baseSummary });
    });

    await waitFor(() => {
      expect(getSummary).toHaveBeenCalledTimes(3);
    });
  });

  it("shows manual refresh error with Retry-After hint on 503", async () => {
    const user = userEvent.setup();
    const { service } = createService({
      getSummary: vi.fn().mockResolvedValue({
        ok: false,
        code: "unavailable",
        retryAfterSeconds: 15,
      }),
    });
    renderPage(service);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Try again in 15 seconds.");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(service.getSummary).toHaveBeenCalledTimes(2);
  });

  it("redirects to session expired handler on 401", async () => {
    const onSessionExpired = vi.fn();
    const { service } = createService({
      getSummary: vi.fn().mockResolvedValue({
        ok: false,
        code: "unauthorized",
      }),
    });
    renderPage(service, { onSessionExpired });

    await waitFor(() => {
      expect(onSessionExpired).toHaveBeenCalledTimes(1);
    });
  });
});
