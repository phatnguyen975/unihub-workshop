import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { ApiError } from "@/shared/transport";
import type { PublicKeysLocalStore } from "../data/local/publicKeysLocalStore";
import type { SyncQueueLocalStore } from "../data/local/syncQueueLocalStore";
import type { SyncQueueRecord } from "../model/ticketCaptureTypes";
import { AttendanceProvider } from "./AttendanceProvider";
import type { AttendanceSyncService } from "./attendanceSyncService";
import { useAttendanceSync } from "./useAttendanceSync";

jest.mock("expo-crypto", () => ({
  randomUUID: jest.fn(() => "9a1f2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d"),
}));

jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(async () => undefined),
  NotificationFeedbackType: {
    Success: "success",
    Warning: "warning",
    Error: "error",
  },
}));

function makeRecord(
  id: string,
  syncStatus: SyncQueueRecord["syncStatus"] = "PENDING",
): SyncQueueRecord {
  return {
    syncId: id,
    ownerUserId: "staff-1",
    workshopId: "ws-1",
    registrationId: `reg-${id}`,
    scannedAt: "2026-12-26T09:00:00Z",
    syncStatus,
  };
}

function createMockStore(initial: SyncQueueRecord[]): SyncQueueLocalStore {
  const rows = initial.map((item) => ({ ...item }));
  return {
    recordCapture: jest.fn(),
    countPendingForUser: jest.fn(
      async (ownerUserId: string) =>
        rows.filter(
          (r) =>
            r.ownerUserId === ownerUserId &&
            (r.syncStatus === "PENDING" || r.syncStatus === "FAILED"),
        ).length,
    ),
    getWorkshopCounts: jest.fn(async () => ({
      locallyRecorded: rows.length,
      pendingSync: rows.filter(
        (r) => r.syncStatus === "PENDING" || r.syncStatus === "FAILED",
      ).length,
    })),
    getWorkshopSummaryCounts: jest.fn(async () => {
      const pending = rows.filter((r) => r.syncStatus === "PENDING").length;
      const synced = rows.filter((r) => r.syncStatus === "SUCCESS").length;
      const failed = rows.filter((r) => r.syncStatus === "FAILED").length;
      const issues = rows.filter(
        (r) =>
          r.syncStatus === "ALREADY_USED" ||
          r.syncStatus === "INVALID_TICKET" ||
          r.syncStatus === "FAILED",
      ).length;
      return {
        locallyRecorded: rows.length,
        pendingSync: pending + failed,
        pending,
        synced,
        issues,
        failed,
      };
    }),
    listQueueEntries: jest.fn(async () => rows.map((r) => ({ ...r }))),
    listSyncCandidates: jest.fn(async () =>
      rows.filter(
        (r) => r.syncStatus === "PENDING" || r.syncStatus === "FAILED",
      ),
    ),
    applySyncOutcomes: jest.fn(async (_owner, _workshop, outcomes) => {
      for (const outcome of outcomes) {
        const match = rows.find((r) => r.syncId === outcome.syncId);
        if (match) {
          match.syncStatus = outcome.status;
        }
      }
    }),
    markEntriesFailed: jest.fn(async (_owner, _workshop, syncIds) => {
      for (const syncId of syncIds) {
        const match = rows.find((r) => r.syncId === syncId);
        if (
          match &&
          (match.syncStatus === "PENDING" || match.syncStatus === "FAILED")
        ) {
          match.syncStatus = "FAILED";
        }
      }
    }),
  };
}

function createWrapper(
  store: SyncQueueLocalStore,
  syncService: AttendanceSyncService,
) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <AttendanceProvider
        publicKeyService={{ fetchActivePublicKey: jest.fn() }}
        publicKeysLocalStore={{} as PublicKeysLocalStore}
        syncQueueLocalStore={store}
        attendanceSyncService={syncService}
        attendanceSummaryService={{ getSummary: jest.fn() }}
        attendanceSummaryLocalStore={{
          getSummary: jest.fn(async () => null),
          saveSummary: jest.fn(async () => undefined),
        }}
        attendanceStreamService={{
          subscribe: () => () => undefined,
        }}
        getDeviceId={async () => "mobile-device-1"}
      >
        {children}
      </AttendanceProvider>
    );
  };
}

describe("useAttendanceSync", () => {
  it("loads local queue without auto-syncing on mount (OQ-01)", async () => {
    const store = createMockStore([makeRecord("s-1")]);
    const syncService: AttendanceSyncService = {
      syncBatch: jest.fn(async () => []),
    };

    const { result } = await renderHook(
      () =>
        useAttendanceSync({
          ownerUserId: "staff-1",
          workshopId: "ws-1",
        }),
      { wrapper: createWrapper(store, syncService) },
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.entries).toHaveLength(1);
    expect(syncService.syncBatch).not.toHaveBeenCalled();
  });

  it("applies mixed 207 outcomes and refreshes counts/onCountsChanged", async () => {
    const store = createMockStore([makeRecord("s-1"), makeRecord("s-2")]);
    const onCountsChanged = jest.fn();
    const syncService: AttendanceSyncService = {
      syncBatch: jest.fn(async () => [
        { syncId: "s-1", status: "SUCCESS" as const },
        { syncId: "s-2", status: "ALREADY_USED" as const },
      ]),
    };

    const { result } = await renderHook(
      () =>
        useAttendanceSync({
          ownerUserId: "staff-1",
          workshopId: "ws-1",
          onCountsChanged,
        }),
      { wrapper: createWrapper(store, syncService) },
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.syncNow();
    });

    expect(result.current.counts).toEqual({
      locallyRecorded: 2,
      pendingSync: 0,
      pending: 0,
      synced: 1,
      issues: 1,
      failed: 0,
    });
    expect(result.current.lastResult).toEqual({
      totalSent: 2,
      succeeded: 1,
      alreadyUsed: 1,
      invalidTicket: 0,
      failed: 0,
    });
    expect(onCountsChanged).toHaveBeenCalled();
  });

  it("marks chunk FAILED on transient network error and keeps syncId for retry", async () => {
    const store = createMockStore([makeRecord("s-1")]);
    const syncService: AttendanceSyncService = {
      syncBatch: jest.fn().mockRejectedValueOnce(
        new ApiError({
          status: 0,
          type: "urn:unihub:error:network",
          title: "Network Error",
          detail: "Offline",
          isNetworkError: true,
        }),
      ),
    };

    const { result } = await renderHook(
      () =>
        useAttendanceSync({
          ownerUserId: "staff-1",
          workshopId: "ws-1",
        }),
      { wrapper: createWrapper(store, syncService) },
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.syncNow();
    });

    expect(result.current.syncError?.kind).toBe("network");
    expect(result.current.counts.failed).toBe(1);
    expect(result.current.counts.pendingSync).toBe(1);
  });
});
