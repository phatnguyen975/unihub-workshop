import {
  SettingsServiceError,
  type ActiveSession,
  type UserProfile,
} from "../../model/settings";
import type { AccountSettingsService } from "../../services/settingsService";
import type { TransportResult } from "../../../../shared/transport/http";
import type { AuthorizedApi } from "./api";
import { isRecord, readString } from "../../../../shared/lib/typeGuards";

const profilePath = "/api/v1/users/me";
const avatarPath = "/api/v1/users/me/avatar";
const passwordPath = "/api/v1/users/me/password";
const sessionsPath = "/api/v1/auth/sessions";

/** Real adapter for profile, avatar, password change and active sessions. */
export function createHttpSettingsService(
  api: AuthorizedApi,
): AccountSettingsService {
  const currentSessionId = () => readJwtSid(api.store.accessToken());

  return {
    async getProfile() {
      const result = await api.request("GET", profilePath, undefined, {
        auth: true,
      });
      return readProfile(result);
    },

    async updateProfile(_identity, patch) {
      void _identity;
      const result = await api.request(
        "PATCH",
        profilePath,
        { fullName: patch.fullName, phoneNumber: patch.phoneNumber },
        { auth: true },
      );
      return readProfile(result);
    },

    async uploadAvatar(_identity, file) {
      void _identity;
      const form = new FormData();
      form.append("file", file, file.name);
      const result = await api.postForm(avatarPath, form, { auth: true });
      return readProfile(result);
    },

    async changePassword(_identity, currentPassword, newPassword) {
      void _identity;
      const result = await api.request(
        "POST",
        passwordPath,
        { currentPassword, newPassword },
        { auth: true, retryOn401: false },
      );
      if (result.kind !== "response") throw unavailable();
      if (result.response.status === 200) return;
      if (result.response.status === 422) throw wrongCurrentPassword();
      if (result.response.status === 401) throw sessionExpired();
      throw unavailable();
    },

    async listSessions(_identity, limit, cursor) {
      void _identity;
      const size = limit && limit > 0 ? Math.min(limit, 100) : 20;
      const query = new URLSearchParams({ size: String(size) });
      if (cursor) query.set("cursor", cursor);
      const result = await api.request(
        "GET",
        `${sessionsPath}?${query.toString()}`,
        undefined,
        { auth: true },
      );
      if (result.kind !== "response") throw unavailable();
      if (result.response.status === 401) throw sessionExpired();
      if (result.response.status !== 200) throw unavailable();

      const data = result.response.envelope?.data;
      const items = Array.isArray(data?.items)
        ? data.items.map(toSession).filter(isSession)
        : [];
      const pageCursor = isRecord(data?.cursor) ? data.cursor : null;
      return {
        items,
        hasMore: pageCursor?.hasMore === true,
        nextCursor: readString(pageCursor?.nextCursor),
      };
    },

    async revokeSession(_identity, sessionId) {
      void _identity;
      const result = await api.request(
        "DELETE",
        `${sessionsPath}/${encodeURIComponent(sessionId)}`,
        undefined,
        { auth: true },
      );
      if (result.kind !== "response") throw unavailable();
      if (result.response.status === 204) {
        return { revokedCurrent: sessionId === currentSessionId() };
      }
      if (result.response.status === 404) return { revokedCurrent: false };
      if (result.response.status === 401) throw sessionExpired();
      throw unavailable();
    },

    async revokeAllOtherSessions(_identity) {
      void _identity;
      const result = await api.request("DELETE", sessionsPath, undefined, {
        auth: true,
      });
      if (result.kind !== "response") throw unavailable();
      if (result.response.status === 204) return;
      if (result.response.status === 401) throw sessionExpired();
      throw unavailable();
    },
  };
}

function readProfile(result: TransportResult): UserProfile {
  if (result.kind !== "response") throw unavailable();
  if (result.response.status === 401) throw sessionExpired();
  if (result.response.status === 422) throw validation();
  if (result.response.status !== 200) throw unavailable();

  const data = result.response.envelope?.data;
  if (!isRecord(data)) throw unavailable();
  const email = readString(data.email);
  const fullName = readString(data.fullName);
  const role = readString(data.role);
  if (!email || !fullName || !isRole(role)) throw unavailable();

  return {
    email,
    role,
    fullName,
    phoneNumber: readString(data.phoneNumber),
    avatarUrl: readString(data.avatarUrl),
  };
}

function toSession(value: unknown): ActiveSession | null {
  if (!isRecord(value)) return null;
  const id = readString(value.id);
  const createdAt = readString(value.createdAt);
  if (!id || !createdAt) return null;
  return {
    id,
    deviceInfo: readString(value.deviceInfo) ?? "Unknown device",
    ipAddress: readString(value.ipAddress) ?? "Unknown IP",
    createdAt,
    isCurrentSession: value.isCurrentSession === true,
  };
}

function isSession(value: ActiveSession | null): value is ActiveSession {
  return value !== null;
}

const roles = ["STUDENT", "ORGANIZER", "STAFF"] as const;

function isRole(value: string | null): value is UserProfile["role"] {
  return value !== null && (roles as readonly string[]).includes(value);
}

function readJwtSid(token: string | null): string | null {
  if (!token) return null;
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const normalized = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4)) % 4),
      "=",
    );
    const payload = JSON.parse(atob(padded)) as unknown;
    return isRecord(payload) ? readString(payload.sid) : null;
  } catch {
    return null;
  }
}

function sessionExpired() {
  return new SettingsServiceError("SESSION_EXPIRED", "Session expired.");
}
function wrongCurrentPassword() {
  return new SettingsServiceError(
    "WRONG_CURRENT_PASSWORD",
    "Current password is incorrect.",
  );
}
function validation() {
  return new SettingsServiceError("VALIDATION", "Invalid profile input.");
}
function unavailable() {
  return new SettingsServiceError("UNAVAILABLE", "Service unavailable.");
}
