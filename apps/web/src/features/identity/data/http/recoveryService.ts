import {
  AccessError,
  type AccountRecoveryService,
} from "../../services/contract";
import type { TransportResponse } from "../../../../shared/transport/http";
import { readRetryHint } from "../../../../shared/transport/http";
import type { AuthorizedApi } from "./api";

const resendPath = "/api/v1/auth/otp/resend";
const resetPath = "/api/v1/auth/password/reset";
const RATE_LIMIT_FALLBACK_SECONDS = 60;

/** Real password-recovery adapter over the shared OTP resend endpoint. */
export function createHttpRecoveryService(
  api: AuthorizedApi,
): AccountRecoveryService {
  const requestCode = async (email: string, current: () => boolean) => {
    const result = await api.request("POST", resendPath, {
      email: email.trim(),
      purpose: "PASSWORD_RESET",
    });
    if (result.kind !== "response") throw new AccessError("unavailable");
    const { response } = result;
    if (response.status === 200) {
      if (!current()) return;
      return;
    }
    // BR-002: the request step must not reveal whether an email is registered.
    // The contract returns 404 for an unknown email, so treat it as the same
    // generic "if an account exists, a code was sent" outcome.
    if (response.status === 404) {
      if (!current()) return;
      return;
    }
    if (response.status === 422) throw new AccessError("invalid");
    if (response.status === 429) throw rateLimited(response);
    throw new AccessError("unavailable");
  };

  return {
    requestPasswordReset: (email, current) => requestCode(email, current),
    resendPasswordReset: (email, current) => requestCode(email, current),

    async resetPassword(email, code, newPassword, current) {
      const result = await api.request("POST", resetPath, {
        email: email.trim(),
        otp: code.trim(),
        newPassword,
      });
      if (result.kind === "timeout" || result.kind === "network")
        throw new AccessError("unknownReset");
      const { response } = result;
      if (response.status === 200) {
        if (!current()) return;
        api.store.clear();
        return;
      }
      if (response.status === 404) throw new AccessError("missingAccount");
      if (response.status === 422) throw new AccessError("invalidCode");
      if (response.status === 429) throw rateLimited(response);
      throw new AccessError("unavailable");
    },
  };
}

function rateLimited(response: TransportResponse): AccessError {
  return new AccessError(
    "rate",
    readRetryHint(response, RATE_LIMIT_FALLBACK_SECONDS),
  );
}
