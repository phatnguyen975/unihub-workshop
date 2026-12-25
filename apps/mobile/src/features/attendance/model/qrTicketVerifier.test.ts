import {
  createScanCooldownGate,
  verifyQrTicketOffline,
} from "./qrTicketVerifier";
import type { PublicKeyRecord } from "./publicKeyTypes";

describe("verifyQrTicketOffline", () => {
  const workshopId = "8e4b9b3b-9c1a-4a8d-9f6b-3c8b7f9f2c10";
  const otherWorkshopId = "99999999-9c1a-4a8d-9f6b-3c8b7f9f2c10";
  const registrationId = "a1b2c3d4-0000-4000-a000-000000000001";
  const payload = JSON.stringify({
    registrationId,
    workshopId,
    studentId: "f7a8b9c0-0000-4000-a000-000000000002",
    issuedAt: "2026-10-13T08:00:00Z",
  });
  const rawQr = `${payload}.c2lnbmF0dXJl`;

  const keys: readonly PublicKeyRecord[] = [
    {
      keyId: "key-new",
      publicKeyPem: "PEM-NEW",
      issuedAt: "2026-10-14T00:00:00Z",
    },
    {
      keyId: "key-old",
      publicKeyPem: "PEM-OLD",
      issuedAt: "2026-10-12T00:00:00Z",
    },
  ];

  it("returns missing-key when no public keys are cached", async () => {
    const result = await verifyQrTicketOffline({
      rawQr,
      expectedWorkshopId: workshopId,
      publicKeys: [],
      verifySignature: async () => true,
    });
    expect(result).toEqual({ ok: false, outcome: "missing-key" });
  });

  it("returns invalid-format for malformed QR string", async () => {
    const result = await verifyQrTicketOffline({
      rawQr: "hello-world",
      expectedWorkshopId: workshopId,
      publicKeys: keys,
      verifySignature: async () => true,
    });
    expect(result).toEqual({ ok: false, outcome: "invalid-format" });
  });

  it("accepts valid ticket signed with active key", async () => {
    const verifySignature = jest.fn(
      async (_msg: string, _sig: string, pem: string) => pem === "PEM-NEW",
    );
    const result = await verifyQrTicketOffline({
      rawQr,
      expectedWorkshopId: workshopId,
      publicKeys: keys,
      verifySignature,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.payload.registrationId).toBe(registrationId);
      expect(result.matchedKeyId).toBe("key-new");
    }
    expect(verifySignature).toHaveBeenCalledTimes(1);
  });

  it("falls back to historical key when active key fails (OQ-04)", async () => {
    const verifySignature = jest.fn(
      async (_msg: string, _sig: string, pem: string) => pem === "PEM-OLD",
    );
    const result = await verifyQrTicketOffline({
      rawQr,
      expectedWorkshopId: workshopId,
      publicKeys: keys,
      verifySignature,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.matchedKeyId).toBe("key-old");
    }
    expect(verifySignature).toHaveBeenCalledTimes(2);
  });

  it("returns invalid-signature when no cached key verifies", async () => {
    const result = await verifyQrTicketOffline({
      rawQr,
      expectedWorkshopId: workshopId,
      publicKeys: keys,
      verifySignature: async () => false,
    });
    expect(result).toEqual({ ok: false, outcome: "invalid-signature" });
  });

  it("returns wrong-workshop when workshopId does not match", async () => {
    const wrongPayload = JSON.stringify({
      registrationId,
      workshopId: otherWorkshopId,
      studentId: "f7a8b9c0-0000-4000-a000-000000000002",
      issuedAt: "2026-10-13T08:00:00Z",
    });
    const result = await verifyQrTicketOffline({
      rawQr: `${wrongPayload}.c2lnbmF0dXJl`,
      expectedWorkshopId: workshopId,
      publicKeys: keys,
      verifySignature: async () => true,
    });
    expect(result).toEqual({ ok: false, outcome: "wrong-workshop" });
  });
});

describe("createScanCooldownGate", () => {
  it("ignores same QR within cooldown window and allows different QR immediately", () => {
    const gate = createScanCooldownGate(1800);
    expect(gate.shouldProcess("qr-A", 1000)).toBe(true);
    expect(gate.shouldProcess("qr-A", 2000)).toBe(false);
    expect(gate.shouldProcess("qr-B", 2000)).toBe(true);
    expect(gate.shouldProcess("qr-A", 2900)).toBe(true);
  });
});
