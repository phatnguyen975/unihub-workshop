import {
  DEFAULT_STALE_THRESHOLD_MS,
  evaluateOfflineReadiness,
  formatKeyFingerprint,
} from "./readiness";

describe("formatKeyFingerprint", () => {
  it("shortens a 64-char SHA-256 hex keyId cleanly", () => {
    const keyId =
      "a3f4c2e1b8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1";
    expect(formatKeyFingerprint(keyId)).toBe("a3f4c2e1…c4d3e2f1");
  });

  it("returns short keyIds verbatim", () => {
    expect(formatKeyFingerprint("abcd1234")).toBe("abcd1234");
  });
});

describe("evaluateOfflineReadiness", () => {
  const now = new Date("2026-12-25T12:00:00Z");
  const freshKey = {
    keyId: "a3f4c2e1b8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1",
    publicKeyPem:
      "-----BEGIN PUBLIC KEY-----\nMIIBIjAN\n-----END PUBLIC KEY-----",
    issuedAt: "2026-12-25T10:00:00Z",
  };
  const freshWorkshopSyncedAt = "2026-12-25T11:00:00Z";
  const staleTime = new Date(
    now.getTime() - DEFAULT_STALE_THRESHOLD_MS - 60_000,
  ).toISOString();

  it("returns completed-readonly for COMPLETED workshops", () => {
    const result = evaluateOfflineReadiness({
      workshopStatus: "COMPLETED",
      workshopLastSyncedAt: freshWorkshopSyncedAt,
      activeKey: freshKey,
      lastFailure: null,
      now,
    });
    expect(result.status).toBe("completed-readonly");
  });

  it("returns needs-prep when both key and workshop cache are missing", () => {
    const result = evaluateOfflineReadiness({
      workshopStatus: "PUBLISHED",
      workshopLastSyncedAt: null,
      activeKey: null,
      lastFailure: null,
      now,
    });
    expect(result.status).toBe("needs-prep");
    expect(result.missingKey).toBe(true);
    expect(result.missingWorkshop).toBe(true);
  });

  it("returns needs-prep when only public key is missing", () => {
    const result = evaluateOfflineReadiness({
      workshopStatus: "PUBLISHED",
      workshopLastSyncedAt: freshWorkshopSyncedAt,
      activeKey: null,
      lastFailure: null,
      now,
    });
    expect(result.status).toBe("needs-prep");
    expect(result.missingKey).toBe(true);
    expect(result.missingWorkshop).toBe(false);
  });

  it("returns ready when both key and workshop snapshot are fresh", () => {
    const result = evaluateOfflineReadiness({
      workshopStatus: "PUBLISHED",
      workshopLastSyncedAt: freshWorkshopSyncedAt,
      activeKey: freshKey,
      lastFailure: null,
      now,
    });
    expect(result.status).toBe("ready");
    expect(result.staleKey).toBe(false);
    expect(result.staleWorkshop).toBe(false);
    expect(result.keyFingerprint).toBe("a3f4c2e1…c4d3e2f1");
  });

  it("returns stale when public key or workshop snapshot exceeds threshold", () => {
    const staleKeyResult = evaluateOfflineReadiness({
      workshopStatus: "PUBLISHED",
      workshopLastSyncedAt: freshWorkshopSyncedAt,
      activeKey: { ...freshKey, issuedAt: staleTime },
      lastFailure: null,
      now,
    });
    expect(staleKeyResult.status).toBe("stale");
    expect(staleKeyResult.staleKey).toBe(true);
    expect(staleKeyResult.staleWorkshop).toBe(false);

    const staleWorkshopResult = evaluateOfflineReadiness({
      workshopStatus: "PUBLISHED",
      workshopLastSyncedAt: staleTime,
      activeKey: freshKey,
      lastFailure: null,
      now,
    });
    expect(staleWorkshopResult.status).toBe("stale");
    expect(staleWorkshopResult.staleKey).toBe(false);
    expect(staleWorkshopResult.staleWorkshop).toBe(true);
  });

  it("returns failed when lastFailure is present while preserving retained cache metadata", () => {
    const result = evaluateOfflineReadiness({
      workshopStatus: "PUBLISHED",
      workshopLastSyncedAt: freshWorkshopSyncedAt,
      activeKey: freshKey,
      lastFailure: {
        failedSteps: ["public-key"],
        messageKey: "attendance.prep.error.serviceUnavailable",
        retryAfterSeconds: 30,
      },
      now,
    });
    expect(result.status).toBe("failed");
    expect(result.hasRetainedCache).toBe(true);
    expect(result.keyFetchedAt).toBe(freshKey.issuedAt);
    expect(result.workshopSyncedAt).toBe(freshWorkshopSyncedAt);
    expect(result.lastFailure?.failedSteps).toEqual(["public-key"]);
  });
});
