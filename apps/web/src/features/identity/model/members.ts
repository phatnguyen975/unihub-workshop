import { z } from "zod";
import type { Role } from "./access";

export type MemberRole = Role;
export type ProvisionableRole = "STAFF" | "ORGANIZER";

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const E164_PHONE_PATTERN = /^\+[1-9]\d{1,14}$/;

export interface MemberSummary {
  id: string;
  email: string;
  fullName: string;
  role: MemberRole;
  phoneNumber: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  isTemporaryPassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface MemberDetail extends MemberSummary {
  organizationId: string;
  organizationName: string | null;
  studentRecordId: string | null;
  studentNumber: string | null;
  studentFaculty: string | null;
  updatedAt: string;
}

export interface MemberListQuery {
  role?: MemberRole;
  isActive?: boolean;
  q?: string;
  cursor?: string | null;
  size?: number;
}

export interface ProvisionMemberInput {
  email: string;
  fullName: string;
  phoneNumber?: string;
  role: ProvisionableRole;
}

export const provisionMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "memberEmailInvalid")
    .max(254, "memberEmailInvalid")
    .email("memberEmailInvalid"),
  fullName: z
    .string()
    .trim()
    .min(1, "memberFullNameInvalid")
    .max(200, "memberFullNameInvalid"),
  phoneNumber: z
    .string()
    .trim()
    .max(20, "memberPhoneInvalid")
    .refine(
      (value) => value === "" || E164_PHONE_PATTERN.test(value),
      "memberPhoneInvalid",
    )
    .optional(),
  role: z.enum(["STAFF", "ORGANIZER"], {
    message: "memberRoleInvalid",
  }),
});

export function parseMemberRoleParam(
  value: string | null,
): MemberRole | undefined {
  if (!value) return undefined;
  const normalized = value.trim().toUpperCase();
  if (
    normalized === "ORGANIZER" ||
    normalized === "STAFF" ||
    normalized === "STUDENT"
  ) {
    return normalized;
  }
  return undefined;
}

export function parseMemberActiveParam(
  value: string | null,
): boolean | undefined {
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
}

export function normalizeSearchQuery(value: string | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, 200);
}

export function isValidUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function mergeMembersById(
  existing: readonly MemberSummary[],
  incoming: readonly MemberSummary[],
): MemberSummary[] {
  const seen = new Set(existing.map((item) => item.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}
