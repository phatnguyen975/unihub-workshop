import type { PublicKeyRecord } from "./publicKeyTypes";
import { parseQrTicket } from "./qrTicketParser";
import type { QrVerificationResult } from "./ticketCaptureTypes";

export const DEFAULT_SCAN_COOLDOWN_MS = 1800;

export interface VerifyQrTicketInput {
  readonly rawQr: string;
  readonly expectedWorkshopId: string;
  readonly publicKeys: readonly PublicKeyRecord[];
  readonly verifySignature: (
    message: string,
    signatureBase64: string,
    publicKeyPem: string,
  ) => Promise<boolean>;
}

/**
 * Parses and cryptographically verifies a student QR ticket offline.
 * Tries the active (first) key first, then falls back to historical cached keys (OQ-04).
 */
export async function verifyQrTicketOffline(
  input: VerifyQrTicketInput,
): Promise<QrVerificationResult> {
  if (input.publicKeys.length === 0) {
    return { ok: false, outcome: "missing-key" };
  }

  const parsed = parseQrTicket(input.rawQr);
  if (!parsed.ok) {
    return { ok: false, outcome: "invalid-format" };
  }

  if (
    parsed.payload.workshopId.toLowerCase() !==
    input.expectedWorkshopId.toLowerCase()
  ) {
    return { ok: false, outcome: "wrong-workshop" };
  }

  for (const key of input.publicKeys) {
    const valid = await input.verifySignature(
      parsed.rawPayload,
      parsed.signature,
      key.publicKeyPem,
    );
    if (valid) {
      return {
        ok: true,
        payload: parsed.payload,
        matchedKeyId: key.keyId,
      };
    }
  }

  return { ok: false, outcome: "invalid-signature" };
}

export interface ScanCooldownGate {
  shouldProcess(rawQr: string, nowMs?: number): boolean;
  reset(): void;
}

export function createScanCooldownGate(
  cooldownMs: number = DEFAULT_SCAN_COOLDOWN_MS,
): ScanCooldownGate {
  let lastQr: string | null = null;
  let lastProcessedAt = -Infinity;

  return {
    shouldProcess(rawQr: string, nowMs: number = Date.now()): boolean {
      if (rawQr === lastQr && nowMs - lastProcessedAt < cooldownMs) {
        return false;
      }
      lastQr = rawQr;
      lastProcessedAt = nowMs;
      return true;
    },
    reset(): void {
      lastQr = null;
      lastProcessedAt = -Infinity;
    },
  };
}
