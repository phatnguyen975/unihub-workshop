import { describe, expect, it } from "vitest";
import {
  parseProblem,
  parseSuccessEnvelope,
  type TransportResult,
} from "../../../../shared/transport/http";
import {
  mapActivationResult,
  mapRegistrationResult,
  mapResendResult,
} from "./onboarding.mapper";

function response(
  status: number,
  body?: unknown,
  retryAfterSeconds: number | null = null,
): TransportResult {
  return {
    kind: "response",
    response: {
      status,
      retryAfterSeconds,
      bodyReadable: body !== undefined,
      body,
      envelope: parseSuccessEnvelope(body),
      problem: parseProblem(body),
    },
  };
}

const success = { success: true, data: { userId: "user-1" } };

describe("registration mapping", () => {
  it.each([
    [201, success, { ok: true, value: { userId: "user-1" } }],
    [201, { success: true }, { ok: true, value: { userId: undefined } }],
    [201, undefined, { ok: false, fault: "unknownRegistration" }],
    [
      201,
      { userId: "no-envelope" },
      { ok: false, fault: "unknownRegistration" },
    ],
    [400, undefined, { ok: false, fault: "unavailable" }],
    [415, undefined, { ok: false, fault: "unavailable" }],
    [409, undefined, { ok: false, fault: "duplicate" }],
    [422, undefined, { ok: false, fault: "invalidDetails" }],
    [500, undefined, { ok: false, fault: "unavailable" }],
    [503, undefined, { ok: false, fault: "unavailable" }],
    [200, { success: true }, { ok: false, fault: "unavailable" }],
  ] as const)("maps status %s", (status, body, expected) => {
    expect(mapRegistrationResult(response(status, body))).toEqual(expected);
  });

  it("maps a rate limit with the transport hint", () => {
    expect(mapRegistrationResult(response(429, undefined, 12))).toEqual({
      ok: false,
      fault: "rate",
      retryAfterSeconds: 12,
    });
  });

  it("uses the contract fallback when no retry hint is present", () => {
    expect(mapRegistrationResult(response(429))).toEqual({
      ok: false,
      fault: "rate",
      retryAfterSeconds: 60,
    });
  });

  it.each<TransportResult>([{ kind: "network" }, { kind: "timeout" }])(
    "maps $kind to unavailable",
    (result) => {
      expect(mapRegistrationResult(result)).toEqual({
        ok: false,
        fault: "unavailable",
      });
    },
  );
});

describe("activation mapping", () => {
  it.each([
    [200, { success: true }, { ok: true, value: true }],
    [200, undefined, { ok: false, fault: "unknownActivation" }],
    [200, { success: true, data: null }, { ok: true, value: true }],
    [404, undefined, { ok: false, fault: "missingAccount" }],
    [409, undefined, { ok: false, fault: "active" }],
    [422, { success: false }, { ok: false, fault: "invalidCode" }],
    [400, undefined, { ok: false, fault: "unavailable" }],
    [415, undefined, { ok: false, fault: "unavailable" }],
    [500, undefined, { ok: false, fault: "unavailable" }],
  ] as const)("maps status %s", (status, body, expected) => {
    expect(mapActivationResult(response(status, body))).toEqual(expected);
  });

  it("maps a rate limit and a lost response", () => {
    expect(mapActivationResult(response(429, undefined, 3))).toEqual({
      ok: false,
      fault: "rate",
      retryAfterSeconds: 3,
    });
    expect(mapActivationResult({ kind: "network" })).toEqual({
      ok: false,
      fault: "unavailable",
    });
  });
});

describe("resend mapping", () => {
  it.each([
    [200, { success: true }, { ok: true, value: true }],
    [200, undefined, { ok: false, fault: "unknownResend" }],
    [200, { success: false }, { ok: false, fault: "unknownResend" }],
    [404, undefined, { ok: false, fault: "missingAccount" }],
    [409, undefined, { ok: false, fault: "active" }],
    [422, undefined, { ok: false, fault: "invalidDetails" }],
    [500, undefined, { ok: false, fault: "unavailable" }],
  ] as const)("maps status %s", (status, body, expected) => {
    expect(mapResendResult(response(status, body))).toEqual(expected);
  });

  it("maps a rate limit and a timeout", () => {
    expect(mapResendResult(response(429, undefined, 5))).toEqual({
      ok: false,
      fault: "rate",
      retryAfterSeconds: 5,
    });
    expect(mapResendResult({ kind: "timeout" })).toEqual({
      ok: false,
      fault: "unavailable",
    });
  });
});
