import type { RegistrationDetail, RegistrationStatus } from "./wallet";

export const MAX_CANCELLATION_REASON_LENGTH = 1000;

export interface CancelRegistrationInput {
  studentId: string;
  registrationId: string;
  reason?: string;
  idempotencyKey: string;
}

export interface CancelRegistrationRefund {
  amount: number;
  currency: string;
}

export type CancelRegistrationResult =
  | {
      kind: "ok";
      detail: RegistrationDetail;
      refund: CancelRegistrationRefund | null;
    }
  | { kind: "validation-error" }
  | { kind: "rejected-transition"; detail: RegistrationDetail | null }
  | { kind: "unavailable" }
  | { kind: "error" }
  | { kind: "offline" }
  | { kind: "session-expired" };

export type CancellationIneligibleReason =
  | "already_canceled"
  | "not_confirmed"
  | "workshop_started";

export type CancellationEligibility =
  | { eligible: true }
  | { eligible: false; reason: CancellationIneligibleReason };

export type CancellationReasonValidation =
  | { valid: true; normalized: string | undefined }
  | { valid: false; error: "too_long" };

/**
 * Evaluates whether a student registration can be canceled at the given instant.
 * Only CONFIRMED registrations before workshop start are eligible.
 */
export function evaluateCancellationEligibility(
  registration: { status: RegistrationStatus; startsAt: string },
  now: number = Date.now(),
): CancellationEligibility {
  if (registration.status === "CANCELED") {
    return { eligible: false, reason: "already_canceled" };
  }
  if (registration.status !== "CONFIRMED") {
    return { eligible: false, reason: "not_confirmed" };
  }
  const startMs = Date.parse(registration.startsAt);
  if (Number.isFinite(startMs) && now >= startMs) {
    return { eligible: false, reason: "workshop_started" };
  }
  return { eligible: true };
}

/**
 * Normalizes and validates an optional cancellation reason.
 * Blank/whitespace-only values are omitted; trimmed length must be <= 1000.
 */
export function validateCancellationReason(
  rawReason: string,
): CancellationReasonValidation {
  const trimmed = rawReason.trim();
  if (trimmed.length === 0) {
    return { valid: true, normalized: undefined };
  }
  if (trimmed.length > MAX_CANCELLATION_REASON_LENGTH) {
    return { valid: false, error: "too_long" };
  }
  return { valid: true, normalized: trimmed };
}

/**
 * Generates a UUIDv4 idempotency key for a cancellation attempt.
 */
export function createCancellationIdempotencyKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
