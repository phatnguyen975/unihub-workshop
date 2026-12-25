import { z } from "zod";
import type { QrTicketPayload } from "./ticketCaptureTypes";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BASE64_REGEX = /^[A-Za-z0-9+/]+=*$/;

const qrPayloadSchema = z.object({
  registrationId: z.string().regex(UUID_REGEX),
  workshopId: z.string().regex(UUID_REGEX),
  studentId: z.string().regex(UUID_REGEX),
  issuedAt: z
    .string()
    .refine((value) => Number.isFinite(Date.parse(value)), "Invalid timestamp"),
});

export type QrParseResult =
  | {
      readonly ok: true;
      readonly rawPayload: string;
      readonly signature: string;
      readonly payload: QrTicketPayload;
    }
  | {
      readonly ok: false;
      readonly reason: "invalid-format";
    };

/**
 * Parses a raw QR ticket string encoded by Web as `${qrPayload}.${qrSignature}`.
 * Uses `lastIndexOf(".")` so dots inside JSON values never break splitting.
 */
export function parseQrTicket(rawQr: string): QrParseResult {
  const trimmed = rawQr.trim();
  const separatorIndex = trimmed.lastIndexOf(".");
  if (separatorIndex <= 0 || separatorIndex === trimmed.length - 1) {
    return { ok: false, reason: "invalid-format" };
  }

  const rawPayload = trimmed.slice(0, separatorIndex);
  const signature = trimmed.slice(separatorIndex + 1);
  if (!BASE64_REGEX.test(signature)) {
    return { ok: false, reason: "invalid-format" };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawPayload);
  } catch {
    return { ok: false, reason: "invalid-format" };
  }

  const validated = qrPayloadSchema.safeParse(parsedJson);
  if (!validated.success) {
    return { ok: false, reason: "invalid-format" };
  }

  return {
    ok: true,
    rawPayload,
    signature,
    payload: validated.data,
  };
}
