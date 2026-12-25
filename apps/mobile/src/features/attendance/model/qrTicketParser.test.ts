import { parseQrTicket } from "./qrTicketParser";

describe("parseQrTicket", () => {
  const validPayload = JSON.stringify({
    registrationId: "a1b2c3d4-0000-4000-a000-000000000001",
    workshopId: "8e4b9b3b-9c1a-4a8d-9f6b-3c8b7f9f2c10",
    studentId: "f7a8b9c0-0000-4000-a000-000000000002",
    issuedAt: "2026-10-13T08:00:00Z",
  });
  const validSig = "c2lnbmF0dXJl";

  it("parses a valid ${qrPayload}.${qrSignature} QR string", () => {
    const result = parseQrTicket(`${validPayload}.${validSig}`);
    expect(result).toEqual({
      ok: true,
      rawPayload: validPayload,
      signature: validSig,
      payload: {
        registrationId: "a1b2c3d4-0000-4000-a000-000000000001",
        workshopId: "8e4b9b3b-9c1a-4a8d-9f6b-3c8b7f9f2c10",
        studentId: "f7a8b9c0-0000-4000-a000-000000000002",
        issuedAt: "2026-10-13T08:00:00Z",
      },
    });
  });

  it("rejects empty string or missing dot separator", () => {
    expect(parseQrTicket("")).toEqual({ ok: false, reason: "invalid-format" });
    expect(parseQrTicket(validPayload)).toEqual({
      ok: false,
      reason: "invalid-format",
    });
  });

  it("rejects empty signature or invalid Base64 signature", () => {
    expect(parseQrTicket(`${validPayload}.`)).toEqual({
      ok: false,
      reason: "invalid-format",
    });
    expect(parseQrTicket(`${validPayload}.bad!sig`)).toEqual({
      ok: false,
      reason: "invalid-format",
    });
  });

  it("rejects invalid JSON payload", () => {
    expect(parseQrTicket(`not-json.${validSig}`)).toEqual({
      ok: false,
      reason: "invalid-format",
    });
  });

  it("rejects payload with invalid UUID or timestamp", () => {
    const badUuid = JSON.stringify({
      registrationId: "not-a-uuid",
      workshopId: "8e4b9b3b-9c1a-4a8d-9f6b-3c8b7f9f2c10",
      studentId: "f7a8b9c0-0000-4000-a000-000000000002",
      issuedAt: "2026-10-13T08:00:00Z",
    });
    expect(parseQrTicket(`${badUuid}.${validSig}`)).toEqual({
      ok: false,
      reason: "invalid-format",
    });

    const badDate = JSON.stringify({
      registrationId: "a1b2c3d4-0000-4000-a000-000000000001",
      workshopId: "8e4b9b3b-9c1a-4a8d-9f6b-3c8b7f9f2c10",
      studentId: "f7a8b9c0-0000-4000-a000-000000000002",
      issuedAt: "not-a-date",
    });
    expect(parseQrTicket(`${badDate}.${validSig}`)).toEqual({
      ok: false,
      reason: "invalid-format",
    });
  });
});
