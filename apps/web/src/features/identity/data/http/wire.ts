import type { Identity, Role } from "../../model/access";

export interface AuthUserDto {
  id?: unknown;
  email?: unknown;
  fullName?: unknown;
  role?: unknown;
  organizationId?: unknown;
  phoneNumber?: unknown;
  avatarUrl?: unknown;
  lastLoginAt?: unknown;
  studentRecordId?: unknown;
}

export interface AuthPayload {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: Identity | null;
}

const roles: readonly Role[] = ["STUDENT", "ORGANIZER", "STAFF"];

export function parseAuthPayload(data: unknown): AuthPayload | null {
  if (!isRecord(data)) return null;
  const accessToken = readString(data.accessToken);
  const refreshToken = readString(data.refreshToken);
  if (!accessToken || !refreshToken) return null;
  const expiresIn =
    typeof data.expiresIn === "number" && data.expiresIn > 0
      ? data.expiresIn
      : 3600;
  return {
    accessToken,
    refreshToken,
    expiresIn,
    user: isRecord(data.user) ? toIdentity(data.user) : null,
  };
}

export function parseIdentity(data: unknown): Identity | null {
  return isRecord(data) ? toIdentity(data) : null;
}

function toIdentity(user: Record<string, unknown>): Identity | null {
  const id = readString(user.id);
  const email = readString(user.email);
  const name = readString(user.fullName);
  const role = roles.find((candidate) => candidate === user.role);
  if (!id || !email || !name || !role) return null;
  return {
    id,
    email,
    name,
    role,
    organization: readString(user.organizationId),
    temporary: false,
  };
}

export function problemType(
  problem: { type?: string } | null | undefined,
): string {
  return problem?.type ?? "";
}

export function readString(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
