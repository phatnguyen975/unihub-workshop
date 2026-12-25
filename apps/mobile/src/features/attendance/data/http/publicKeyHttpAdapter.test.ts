import type { HttpClient } from "@/shared/transport";
import { INVALID_PUBLIC_KEY_PAYLOAD_ERROR } from "../../model/publicKeyErrorMapper";
import { createPublicKeyHttpAdapter } from "./publicKeyHttpAdapter";

describe("createPublicKeyHttpAdapter", () => {
  const validPayload = {
    keyId: "a3f4c2e1b8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1",
    publicKeyPem:
      "-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A\n-----END PUBLIC KEY-----",
    issuedAt: "2026-12-25T10:00:00Z",
  };

  it("calls GET /api/v1/auth/public-key and returns validated key record", async () => {
    const request = jest.fn().mockResolvedValue(validPayload);
    const httpClient: HttpClient = { request };
    const adapter = createPublicKeyHttpAdapter(httpClient);

    const result = await adapter.fetchActivePublicKey();

    expect(request).toHaveBeenCalledWith("/api/v1/auth/public-key", {
      method: "GET",
    });
    expect(result).toEqual(validPayload);
  });

  it("rejects payloads with invalid PEM delimiters", async () => {
    const request = jest.fn().mockResolvedValue({
      ...validPayload,
      publicKeyPem: "not-a-pem-key",
    });
    const adapter = createPublicKeyHttpAdapter({ request });

    await expect(adapter.fetchActivePublicKey()).rejects.toThrow(
      INVALID_PUBLIC_KEY_PAYLOAD_ERROR,
    );
  });

  it("rejects payloads with missing fields or invalid issuedAt", async () => {
    const request = jest.fn().mockResolvedValue({
      keyId: "",
      publicKeyPem: validPayload.publicKeyPem,
      issuedAt: "not-a-date",
    });
    const adapter = createPublicKeyHttpAdapter({ request });

    await expect(adapter.fetchActivePublicKey()).rejects.toThrow(
      INVALID_PUBLIC_KEY_PAYLOAD_ERROR,
    );
  });
});
