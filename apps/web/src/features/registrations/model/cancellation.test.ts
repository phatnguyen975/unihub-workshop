import { describe, expect, it } from "vitest";
import {
  createCancellationIdempotencyKey,
  evaluateCancellationEligibility,
  MAX_CANCELLATION_REASON_LENGTH,
  validateCancellationReason,
} from "./cancellation";

describe("evaluateCancellationEligibility", () => {
  const futureStart = "2026-12-20T10:00:00Z";
  const now = Date.parse("2026-12-10T10:00:00Z");

  it("allows CONFIRMED registration before workshop start", () => {
    expect(
      evaluateCancellationEligibility(
        { status: "CONFIRMED", startsAt: futureStart },
        now,
      ),
    ).toEqual({ eligible: true });
  });

  it("rejects CANCELED registration", () => {
    expect(
      evaluateCancellationEligibility(
        { status: "CANCELED", startsAt: futureStart },
        now,
      ),
    ).toEqual({ eligible: false, reason: "already_canceled" });
  });

  it("rejects PENDING and FAILED registrations", () => {
    expect(
      evaluateCancellationEligibility(
        { status: "PENDING", startsAt: futureStart },
        now,
      ),
    ).toEqual({ eligible: false, reason: "not_confirmed" });

    expect(
      evaluateCancellationEligibility(
        { status: "FAILED", startsAt: futureStart },
        now,
      ),
    ).toEqual({ eligible: false, reason: "not_confirmed" });
  });

  it("rejects CONFIRMED registration at or after workshop start", () => {
    const atStart = Date.parse(futureStart);
    expect(
      evaluateCancellationEligibility(
        { status: "CONFIRMED", startsAt: futureStart },
        atStart,
      ),
    ).toEqual({ eligible: false, reason: "workshop_started" });
  });
});

describe("validateCancellationReason", () => {
  it("omits empty or whitespace-only reason", () => {
    expect(validateCancellationReason("")).toEqual({
      valid: true,
      normalized: undefined,
    });
    expect(validateCancellationReason("   \n\t  ")).toEqual({
      valid: true,
      normalized: undefined,
    });
  });

  it("trims valid reason up to 1000 chars", () => {
    const exact = "a".repeat(MAX_CANCELLATION_REASON_LENGTH);
    expect(validateCancellationReason(`  ${exact}  `)).toEqual({
      valid: true,
      normalized: exact,
    });
  });

  it("rejects reason exceeding 1000 trimmed chars", () => {
    const tooLong = "a".repeat(MAX_CANCELLATION_REASON_LENGTH + 1);
    expect(validateCancellationReason(tooLong)).toEqual({
      valid: false,
      error: "too_long",
    });
  });
});

describe("createCancellationIdempotencyKey", () => {
  it("produces a UUIDv4-formatted string", () => {
    const key = createCancellationIdempotencyKey();
    expect(key).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });
});
