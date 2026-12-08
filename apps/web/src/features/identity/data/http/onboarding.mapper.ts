import type { Fault } from "../../services/contract";
import {
  readRetryHint,
  type TransportResponse,
  type TransportResult,
} from "../../../../shared/transport/http";
import type { RegisterStudentResponse } from "./onboarding.dto";

export type Outcome<T> =
  | { ok: true; value: T }
  | { ok: false; fault: Fault; retryAfterSeconds?: number };

const RATE_LIMIT_FALLBACK_SECONDS = 60;

export function mapRegistrationResult(
  result: TransportResult,
): Outcome<RegisterStudentResponse> {
  if (result.kind !== "response") return { ok: false, fault: "unavailable" };

  const { response } = result;
  switch (response.status) {
    case 201:
      return response.envelope
        ? {
            ok: true,
            value: { userId: readString(response.envelope.data?.userId) },
          }
        : { ok: false, fault: "unknownRegistration" };
    case 409:
      return { ok: false, fault: "duplicate" };
    case 422:
      return { ok: false, fault: "invalid" };
    case 429:
      return rateLimited(response);
    default:
      return { ok: false, fault: "unavailable" };
  }
}

export function mapActivationResult(result: TransportResult): Outcome<true> {
  if (result.kind !== "response") return { ok: false, fault: "unavailable" };

  const { response } = result;
  switch (response.status) {
    case 200:
      return response.envelope
        ? { ok: true, value: true }
        : { ok: false, fault: "unknownActivation" };
    case 404:
      return { ok: false, fault: "missingAccount" };
    case 409:
      return { ok: false, fault: "active" };
    case 422:
      return { ok: false, fault: "invalidCode" };
    case 429:
      return rateLimited(response);
    default:
      return { ok: false, fault: "unavailable" };
  }
}

export function mapResendResult(result: TransportResult): Outcome<true> {
  if (result.kind !== "response") return { ok: false, fault: "unavailable" };

  const { response } = result;
  switch (response.status) {
    case 200:
      return response.envelope
        ? { ok: true, value: true }
        : { ok: false, fault: "unknownResend" };
    case 404:
      return { ok: false, fault: "missingAccount" };
    case 409:
      return { ok: false, fault: "active" };
    case 422:
      return { ok: false, fault: "invalid" };
    case 429:
      return rateLimited(response);
    default:
      return { ok: false, fault: "unavailable" };
  }
}

function rateLimited(
  response: TransportResponse,
): Extract<Outcome<never>, { ok: false }> {
  return {
    ok: false,
    fault: "rate",
    retryAfterSeconds: readRetryHint(response, RATE_LIMIT_FALLBACK_SECONDS),
  };
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}
