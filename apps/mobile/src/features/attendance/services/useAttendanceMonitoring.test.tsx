import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { ApiError } from "@/shared/transport";
import type { AttendanceSummaryLocalStore } from "../data/local/attendanceSummaryLocalStore";
import type { PublicKeysLocalStore } from "../data/local/publicKeysLocalStore";
import type { SyncQueueLocalStore } from "../data/local/syncQueueLocalStore";
import type { AttendanceSummary } from "../model/attendanceMonitoringTypes";
import { AttendanceProvider } from "./AttendanceProvider";
import type {
  AttendanceStreamHandlers,
  AttendanceStreamService,
} from "./attendanceStreamService";
import type { AttendanceSummaryService } from "./attendanceSummaryService";
import { useAttendanceMonitoring } from "./useAttendanceMonitoring";

const workshopId = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";
const otherWorkshopId = "11111111-1111-4111-8111-111111111111";

const makeSummary = (checkedInCount: number): AttendanceSummary => ({
  workshopId,
  capacity: 100,
  confirmedCount: 32,
  checkedInCount,
  checkInPercentage: Number(((checkedInCount * 100) / 32).toFixed(2)),
  recentScans: [],
});

function createWrapper(deps: {
  summaryService: AttendanceSummaryService;
  summaryLocalStore: AttendanceSummaryLocalStore;
  streamService: AttendanceStreamService;
}) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <AttendanceProvider
        publicKeyService={{ fetchActivePublicKey: jest.fn() }}
        publicKeysLocalStore={{} as PublicKeysLocalStore}
        syncQueueLocalStore={{} as SyncQueueLocalStore}
        attendanceSyncService={{ syncBatch: jest.fn(async () => []) }}
        attendanceSummaryService={deps.summaryService}
        attendanceSummaryLocalStore={deps.summaryLocalStore}
        attendanceStreamService={deps.streamService}
        getDeviceId={async () => "mobile-device-1"}
      >
        {children}
      </AttendanceProvider>
    );
  };
}

describe("useAttendanceMonitoring", () => {
  it("hydrates cached summary before REST resolves and saves fresh result", async () => {
    const cached = makeSummary(5);
    const fresh = makeSummary(8);

    let resolveFetch!: (value: AttendanceSummary) => void;
    const summaryService: AttendanceSummaryService = {
      getSummary: jest.fn(
        () =>
          new Promise<AttendanceSummary>((resolve) => {
            resolveFetch = resolve;
          }),
      ),
    };
    const saveSummary = jest.fn(async () => undefined);
    const summaryLocalStore: AttendanceSummaryLocalStore = {
      getSummary: jest.fn(async () => ({
        summary: cached,
        fetchedAt: "2026-12-26T08:00:00Z",
      })),
      saveSummary,
    };
    const streamService: AttendanceStreamService = {
      subscribe: jest.fn(() => () => undefined),
    };

    const { result } = await renderHook(
      () =>
        useAttendanceMonitoring({
          ownerUserId: "staff-1",
          workshopId,
          isOnline: true,
          active: true,
        }),
      {
        wrapper: createWrapper({
          summaryService,
          summaryLocalStore,
          streamService,
        }),
      },
    );

    await waitFor(() => expect(result.current.metrics?.checkedInCount).toBe(5));

    await act(async () => {
      resolveFetch(fresh);
    });

    await waitFor(() => expect(result.current.metrics?.checkedInCount).toBe(8));
    expect(saveSummary).toHaveBeenCalledWith(
      "staff-1",
      fresh,
      expect.any(String),
    );
  });

  it("coalesces burst attendance.updated events into a single follow-up fetch and keeps higher live count", async () => {
    let streamHandlers: AttendanceStreamHandlers | null = null;
    const resolvers: ((value: AttendanceSummary) => void)[] = [];

    const summaryService: AttendanceSummaryService = {
      getSummary: jest.fn(
        () =>
          new Promise<AttendanceSummary>((resolve) => {
            resolvers.push(resolve);
          }),
      ),
    };
    const summaryLocalStore: AttendanceSummaryLocalStore = {
      getSummary: jest.fn(async () => null),
      saveSummary: jest.fn(async () => undefined),
    };
    const streamService: AttendanceStreamService = {
      subscribe: jest.fn((handlers) => {
        streamHandlers = handlers;
        return () => undefined;
      }),
    };

    const { result } = await renderHook(
      () =>
        useAttendanceMonitoring({
          ownerUserId: "staff-1",
          workshopId,
          isOnline: true,
          active: true,
        }),
      {
        wrapper: createWrapper({
          summaryService,
          summaryLocalStore,
          streamService,
        }),
      },
    );

    await waitFor(() =>
      expect(summaryService.getSummary).toHaveBeenCalledTimes(1),
    );

    // Burst events while first summary request is in flight
    await act(async () => {
      streamHandlers?.onConnectionStateChange("connected");
      streamHandlers?.onAttendanceUpdated({
        workshopId: otherWorkshopId,
        checkedInCount: 99,
        capacity: 100,
        lastSyncedAt: "2026-12-26T08:05:00Z",
      });
      streamHandlers?.onAttendanceUpdated({
        workshopId,
        checkedInCount: 14,
        capacity: 100,
        lastSyncedAt: "2026-12-26T08:05:01Z",
      });
      streamHandlers?.onAttendanceUpdated({
        workshopId,
        checkedInCount: 15,
        capacity: 100,
        lastSyncedAt: "2026-12-26T08:05:02Z",
      });
    });

    // Still only 1 in-flight request
    expect(summaryService.getSummary).toHaveBeenCalledTimes(1);
    expect(result.current.metrics?.checkedInCount).toBe(15);
    expect(result.current.metrics?.isLiveOverride).toBe(true);

    // Resolve first (lagging replica) response
    await act(async () => {
      resolvers[0]?.(makeSummary(10));
    });

    // Exactly 1 coalesced follow-up fetch fires
    await waitFor(() =>
      expect(summaryService.getSummary).toHaveBeenCalledTimes(2),
    );
    // Live override still protected against lagging replica count
    expect(result.current.metrics?.checkedInCount).toBe(15);
    expect(result.current.metrics?.isLiveOverride).toBe(true);

    await act(async () => {
      resolvers[1]?.(makeSummary(15));
    });

    await waitFor(() =>
      expect(result.current.metrics?.isLiveOverride).toBe(false),
    );
    expect(result.current.metrics?.checkedInCount).toBe(15);
  });

  it("closes stream and stops polling on 403 forbidden without faking zero counts", async () => {
    const unsubscribe = jest.fn();
    const summaryService: AttendanceSummaryService = {
      getSummary: jest.fn().mockRejectedValue(
        new ApiError({
          status: 403,
          type: "urn:unihub:error:forbidden",
          title: "Forbidden",
          detail: "Not assigned",
        }),
      ),
    };
    const summaryLocalStore: AttendanceSummaryLocalStore = {
      getSummary: jest.fn(async () => null),
      saveSummary: jest.fn(async () => undefined),
    };
    const streamService: AttendanceStreamService = {
      subscribe: jest.fn(() => unsubscribe),
    };

    const { result } = await renderHook(
      () =>
        useAttendanceMonitoring({
          ownerUserId: "staff-1",
          workshopId,
          isOnline: true,
          active: true,
        }),
      {
        wrapper: createWrapper({
          summaryService,
          summaryLocalStore,
          streamService,
        }),
      },
    );

    await waitFor(() => expect(result.current.error?.kind).toBe("forbidden"));
    expect(result.current.metrics).toBeNull();
    expect(unsubscribe).toHaveBeenCalled();
  });

  it("does not open SSE when offline and surfaces offline connection state", async () => {
    const summaryService: AttendanceSummaryService = {
      getSummary: jest.fn(),
    };
    const summaryLocalStore: AttendanceSummaryLocalStore = {
      getSummary: jest.fn(async () => ({
        summary: makeSummary(7),
        fetchedAt: "2026-12-26T07:55:00Z",
      })),
      saveSummary: jest.fn(async () => undefined),
    };
    const streamService: AttendanceStreamService = {
      subscribe: jest.fn(() => () => undefined),
    };

    const { result } = await renderHook(
      () =>
        useAttendanceMonitoring({
          ownerUserId: "staff-1",
          workshopId,
          isOnline: false,
          active: true,
        }),
      {
        wrapper: createWrapper({
          summaryService,
          summaryLocalStore,
          streamService,
        }),
      },
    );

    await waitFor(() => expect(result.current.metrics?.checkedInCount).toBe(7));
    expect(streamService.subscribe).not.toHaveBeenCalled();
    expect(summaryService.getSummary).not.toHaveBeenCalled();
    expect(result.current.connectionState).toBe("offline");
  });
});
