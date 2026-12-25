import { z } from "zod";
import type { HttpClient } from "@/shared/transport";
import { INVALID_PUBLIC_KEY_PAYLOAD_ERROR } from "../../model/publicKeyErrorMapper";
import type { PublicKeyRecord } from "../../model/publicKeyTypes";
import type { PublicKeyService } from "../../services/publicKeyService";

const PEM_START = "-----BEGIN PUBLIC KEY-----";
const PEM_END = "-----END PUBLIC KEY-----";

const publicKeyPayloadSchema = z.object({
  keyId: z.string().trim().min(1),
  publicKeyPem: z
    .string()
    .trim()
    .refine(
      (value) => value.startsWith(PEM_START) && value.endsWith(PEM_END),
      "Invalid SPKI PEM delimiters",
    ),
  issuedAt: z
    .string()
    .trim()
    .refine(
      (value) => Number.isFinite(Date.parse(value)),
      "Invalid ISO-8601 issuedAt timestamp",
    ),
});

export function createPublicKeyHttpAdapter(
  httpClient: HttpClient,
): PublicKeyService {
  return {
    async fetchActivePublicKey(): Promise<PublicKeyRecord> {
      const data = await httpClient.request<unknown>(
        "/api/v1/auth/public-key",
        { method: "GET" },
      );
      const parsed = publicKeyPayloadSchema.safeParse(data);
      if (!parsed.success) {
        throw new Error(INVALID_PUBLIC_KEY_PAYLOAD_ERROR);
      }
      return {
        keyId: parsed.data.keyId,
        publicKeyPem: parsed.data.publicKeyPem,
        issuedAt: parsed.data.issuedAt,
      };
    },
  };
}
