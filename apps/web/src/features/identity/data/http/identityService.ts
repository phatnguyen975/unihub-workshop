import { AccessError, type IdentityService } from "../../services/contract";
import type { TransportResponse } from "../../../../shared/transport/http";
import { readRetryHint } from "../../../../shared/transport/http";
import type { AuthorizedApi } from "./api";
import type { SessionStore } from "./sessionStore";
import { parseAuthPayload, problemType } from "./wire";

const loginPath = "/api/v1/auth/login";
const temporaryPasswordPath = "/api/v1/auth/password/temporary";
const logoutPath = "/api/v1/auth/logout";
const RATE_LIMIT_FALLBACK_SECONDS = 60;

/**
 * Real IAM adapter for sign-in, session restore, temporary-password
 * replacement and logout. It persists only tokens and the public identity.
 */
export function createHttpIdentityService(
  api: AuthorizedApi,
  store: SessionStore,
): IdentityService {
  return {
    current: () => store.user(),
    locked: () => store.locked(),
    storageFailed: () => store.storageFailed(),

    async login(email, password, current) {
      const result = await api.request("POST", loginPath, {
        email: email.trim(),
        password,
      });
      if (result.kind !== "response") throw new AccessError("unavailable");

      const { response } = result;
      if (response.status === 200) {
        const payload = parseAuthPayload(response.envelope?.data);
        if (!payload?.user) throw new AccessError("unavailable");
        if (!current()) return null;
        store.write({ ...payload, user: payload.user });
        return payload.user;
      }

      if (
        response.status === 403 &&
        problemType(response.problem) === "urn:unihub:error:temporary-password"
      ) {
        // The temporary-password screen only needs the email and credential;
        // the full identity arrives with the password replacement response.
        return {
          id: "temporary-password-pending",
          email: email.trim(),
          name: email.trim(),
          role: "STUDENT",
          organization: null,
          temporary: true,
        };
      }

      throw mapLoginFailure(response);
    },

    async replace(email, password, next, current) {
      const result = await api.request("POST", temporaryPasswordPath, {
        email: email.trim(),
        currentPassword: password,
        newPassword: next,
      });
      if (result.kind === "timeout" || result.kind === "network")
        throw new AccessError("unknownPassword");

      const { response } = result;
      if (response.status === 200) {
        const payload = parseAuthPayload(response.envelope?.data);
        if (!payload?.user) throw new AccessError("unknownPassword");
        if (!current()) return null;
        store.write({ ...payload, user: payload.user });
        return payload.user;
      }
      throw mapTemporaryPasswordFailure(response);
    },

    async restore(current) {
      if (!store.refreshToken()) return null;
      const outcome = await api.refresh();
      if (outcome === "invalid") {
        store.clear();
        return null;
      }
      if (outcome === "unavailable") throw new AccessError("unavailable");
      if (!current()) return null;
      return store.user();
    },

    async logout(current) {
      const active = store.read();
      if (!active) {
        store.clear();
        return;
      }
      const send = (refreshToken: string) =>
        api.request(
          "POST",
          logoutPath,
          { refreshToken },
          { auth: true, retryOn401: false },
        );

      let result = await send(active.refreshToken);
      if (
        result.kind === "response" &&
        result.response.status === 401 &&
        store.refreshToken() &&
        current()
      ) {
        // The refresh token rotates, so logout must use the newly issued one
        // instead of replaying the stale token from before the refresh.
        const outcome = await api.refresh();
        if (outcome === "unavailable") throw new AccessError("unavailable");
        const rotated = store.read();
        if (outcome === "ok" && rotated)
          result = await send(rotated.refreshToken);
      }
      if (result.kind !== "response") throw new AccessError("unavailable");

      const { status } = result.response;
      if (status === 204 || status === 200 || status === 401) {
        if (current()) store.clear();
        return;
      }
      throw new AccessError("unavailable");
    },

    lock() {
      store.lock();
    },

    clear() {
      store.clear();
    },
  };
}

function mapLoginFailure(response: TransportResponse): AccessError {
  if (response.status === 403) return new AccessError("disabled");
  if (response.status === 401 || response.status === 422)
    return new AccessError("invalid");
  if (response.status === 429) return rateLimited(response);
  return new AccessError("unavailable");
}

function mapTemporaryPasswordFailure(response: TransportResponse): AccessError {
  if (response.status === 400) return new AccessError("notTemporary");
  if (response.status === 401 || response.status === 422)
    return new AccessError("invalid");
  if (response.status === 429) return rateLimited(response);
  return new AccessError("unavailable");
}

function rateLimited(response: TransportResponse): AccessError {
  return new AccessError(
    "rate",
    readRetryHint(response, RATE_LIMIT_FALLBACK_SECONDS),
  );
}
