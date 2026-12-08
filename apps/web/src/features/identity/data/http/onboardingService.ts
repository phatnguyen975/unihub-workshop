import {
  AccessError,
  type StudentActivationService,
  type StudentRegistrationService,
} from "../../services/contract";
import type { JsonTransport } from "../../../../shared/transport/http";
import {
  mapActivationResult,
  mapRegistrationResult,
  mapResendResult,
  type Outcome,
} from "./onboarding.mapper";
import type {
  ActivateStudentRequest,
  RegisterStudentRequest,
  ResendActivationRequest,
} from "./onboarding.dto";

const registerPath = "/api/v1/auth/register";
const activatePath = "/api/v1/auth/activate";
const resendPath = "/api/v1/auth/otp/resend";

export interface OnboardingService
  extends StudentRegistrationService, StudentActivationService {}

/**
 * HTTP adapter for the approved registration contract.
 *
 * It keeps the accepted per-email in-flight guard, binds every result to the
 * attempt generation supplied by the controller, never retries a mutation and
 * never persists a password or OTP.
 */
export function createHttpOnboardingService(
  transport: JsonTransport,
): OnboardingService {
  const inFlight = new Set<string>();

  return {
    async registerStudent(name, email, password, current) {
      await guarded(email, current, inFlight, async () => {
        const request: RegisterStudentRequest = {
          email: email.trim(),
          password,
          fullName: name.trim(),
        };
        const outcome = mapRegistrationResult(
          await transport.post(registerPath, request),
        );
        if (!outcome.ok) throw toAccessError(outcome);
      });
    },

    async activateStudent(email, code, current) {
      const result = await guarded(email, current, inFlight, async () => {
        const request: ActivateStudentRequest = {
          email: email.trim(),
          otp: code.trim(),
        };
        const outcome = mapActivationResult(
          await transport.post(activatePath, request),
        );
        if (!outcome.ok) throw toAccessError(outcome);
        return true;
      });
      return result.completed;
    },

    async resendStudentActivation(email, current) {
      const result = await guarded(email, current, inFlight, async () => {
        const request: ResendActivationRequest = {
          email: email.trim(),
          purpose: "ACTIVATION",
        };
        const outcome = mapResendResult(
          await transport.post(resendPath, request),
        );
        if (!outcome.ok) throw toAccessError(outcome);
        return true;
      });
      return result.completed;
    },
  };
}

interface GuardedResult<T> {
  completed: boolean;
  value?: T;
}

async function guarded<T>(
  email: string,
  current: () => boolean,
  inFlight: Set<string>,
  operation: () => Promise<T>,
): Promise<GuardedResult<T>> {
  const attempt = email.trim().toLowerCase();
  if (inFlight.has(attempt)) throw new AccessError("inFlight");
  inFlight.add(attempt);
  try {
    if (!current()) return { completed: false };
    const value = await operation();
    if (!current()) return { completed: false };
    return { completed: true, value };
  } finally {
    inFlight.delete(attempt);
  }
}

function toAccessError(
  outcome: Extract<Outcome<unknown>, { ok: false }>,
): AccessError {
  return new AccessError(outcome.fault, outcome.retryAfterSeconds);
}
