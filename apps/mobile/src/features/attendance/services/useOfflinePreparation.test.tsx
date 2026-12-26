import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { ApiError } from "@/shared/transport";
import type { PublicKeysLocalStore } from "../data/local/publicKeysLocalStore";
import type { SyncQueueLocalStore } from "../data/local/syncQueueLocalStore";
import type { PublicKeyRecord } from "../model/publicKeyTypes";
import { AttendanceProvider } from "./AttendanceProvider";
import type { PublicKeyService } from "./publicKeyService";
import { useOfflinePreparation } from "./useOfflinePreparation";

function createWrapper(
  publicKeyService: PublicKeyService,
  publicKeysLocalStore: PublicKeysLocalStore,
) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <AttendanceProvider
        publicKeyService={publicKeyService}
        publicKeysLocalStore={publicKeysLocalStore}
        syncQueueLocalStore={
          {
            recordCapture: jest.fn(),
            countPendingForUser: jest.fn(async () => 0),
            getWorkshopCounts: jest.fn(async () => ({
              locallyRecorded: 0,
              pendingSync: 0,
            })),
            getWorkshopSummaryCounts: jest.fn(async () => ({
              locallyRecorded: 0,
              pendingSync: 0,
              pending: 0,
              synced: 0,
              issues: 0,
              failed: 0,
            })),
            listQueueEntries: jest.fn(async () => []),
            listSyncCandidates: jest.fn(async () => []),
            applySyncOutcomes: jest.fn(async () => undefined),
            markEntriesFailed: jest.fn(async () => undefined),
          } as SyncQueueLocalStore
        }
        attendanceSyncService={{
          syncBatch: jest.fn(async () => []),
        }}
        attendanceSummaryService={{ getSummary: jest.fn() }}
        attendanceSummaryLocalStore={{
          getSummary: jest.fn(async () => null),
          saveSummary: jest.fn(async () => undefined),
        }}
        attendanceStreamService={{
          subscribe: () => () => undefined,
        }}
        getDeviceId={jest.fn(async () => "mobile-test-device")}
      >
        {children}
      </AttendanceProvider>
    );
  };
}

describe("useOfflinePreparation", () => {
  const validKey: PublicKeyRecord = {
    keyId: "a3f4c2e1b8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1",
    publicKeyPem:
      "-----BEGIN PUBLIC KEY-----\nMIIBIjAN\n-----END PUBLIC KEY-----",
    issuedAt: new Date().toISOString(),
  };

  function makeStore(initial: PublicKeyRecord | null = null) {
    let current = initial;
    const store: PublicKeysLocalStore = {
      savePublicKey: jest.fn(async (record) => {
        current = record;
      }),
      getActivePublicKey: jest.fn(async () => current),
      getPublicKeyById: jest.fn(async (id) =>
        current?.keyId === id ? current : null,
      ),
      listPublicKeys: jest.fn(async () => (current ? [current] : [])),
    };
    return store;
  }

  it("loads active key from SQLite on mount and reports ready when fresh", async () => {
    const store = makeStore(validKey);
    const service: PublicKeyService = {
      fetchActivePublicKey: jest.fn().mockResolvedValue(validKey),
    };
    const nowIso = new Date().toISOString();

    const { result } = await renderHook(
      () =>
        useOfflinePreparation({
          workshopStatus: "PUBLISHED",
          workshopLastSyncedAt: nowIso,
          refreshWorkshopDetail: async () => ({ ok: true }),
        }),
      { wrapper: createWrapper(service, store) },
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.readiness.status).toBe("ready");
    expect(service.fetchActivePublicKey).not.toHaveBeenCalled();
  });

  it("handles partial failure when public key succeeds but workshop refresh fails", async () => {
    const store = makeStore(null);
    const service: PublicKeyService = {
      fetchActivePublicKey: jest.fn().mockResolvedValue(validKey),
    };

    const { result } = await renderHook(
      () =>
        useOfflinePreparation({
          workshopStatus: "PUBLISHED",
          workshopLastSyncedAt: null,
          refreshWorkshopDetail: async () => ({
            ok: false,
            error: new ApiError({
              status: 503,
              type: "urn:unihub:error:service-unavailable",
              title: "Service Unavailable",
              detail: "DB down",
              retryAfterSeconds: 30,
            }),
          }),
        }),
      { wrapper: createWrapper(service, store) },
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.prepare();
    });

    expect(store.savePublicKey).toHaveBeenCalledWith(validKey);
    expect(result.current.activeKey).toEqual(validKey);
    expect(result.current.readiness.status).toBe("failed");
    expect(result.current.readiness.lastFailure?.failedSteps).toEqual([
      "workshop-detail",
    ]);
    expect(result.current.readiness.lastFailure?.retryAfterSeconds).toBe(30);
  });

  it("retains previously cached key when public key refresh returns 503", async () => {
    const store = makeStore(validKey);
    const service: PublicKeyService = {
      fetchActivePublicKey: jest.fn().mockRejectedValue(
        new ApiError({
          status: 503,
          type: "urn:unihub:error:service-unavailable",
          title: "Service Unavailable",
          detail: "Redis down",
          retryAfterSeconds: 30,
        }),
      ),
    };
    const nowIso = new Date().toISOString();

    const { result } = await renderHook(
      () =>
        useOfflinePreparation({
          workshopStatus: "PUBLISHED",
          workshopLastSyncedAt: nowIso,
          refreshWorkshopDetail: async () => ({ ok: true }),
        }),
      { wrapper: createWrapper(service, store) },
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.prepare();
    });

    expect(result.current.activeKey).toEqual(validKey);
    expect(result.current.readiness.status).toBe("failed");
    expect(result.current.readiness.hasRetainedCache).toBe(true);
    expect(result.current.readiness.lastFailure?.failedSteps).toEqual([
      "public-key",
    ]);
  });
});
