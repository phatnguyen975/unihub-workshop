import { describe, expect, it } from "vitest";
import {
  isValidUuid,
  mergeMembersById,
  normalizeSearchQuery,
  parseMemberActiveParam,
  parseMemberRoleParam,
  provisionMemberSchema,
  type MemberSummary,
} from "./members";

describe("members model helpers", () => {
  it("validates provision input and rejects STUDENT role or invalid E.164 phone", () => {
    expect(
      provisionMemberSchema.safeParse({
        email: "new.staff@techclub.org",
        fullName: "New Staff",
        phoneNumber: "+84901234567",
        role: "STAFF",
      }).success,
    ).toBe(true);

    expect(
      provisionMemberSchema.safeParse({
        email: "new.org@techclub.org",
        fullName: "New Org",
        phoneNumber: "",
        role: "ORGANIZER",
      }).success,
    ).toBe(true);

    expect(
      provisionMemberSchema.safeParse({
        email: "bad-email",
        fullName: " ",
        phoneNumber: "0901234567",
        role: "STUDENT",
      }).success,
    ).toBe(false);
  });

  it("parses role, status and search query params safely", () => {
    expect(parseMemberRoleParam("staff")).toBe("STAFF");
    expect(parseMemberRoleParam("unknown")).toBeUndefined();
    expect(parseMemberActiveParam("true")).toBe(true);
    expect(parseMemberActiveParam("false")).toBe(false);
    expect(parseMemberActiveParam("maybe")).toBeUndefined();
    expect(normalizeSearchQuery("   ")).toBeUndefined();
    expect(normalizeSearchQuery("a".repeat(250))?.length).toBe(200);
  });

  it("validates UUIDs and deduplicates merged member pages", () => {
    expect(isValidUuid("550e8400-e29b-41d4-a716-446655440001")).toBe(true);
    expect(isValidUuid("not-a-uuid")).toBe(false);

    const a: MemberSummary = {
      id: "550e8400-e29b-41d4-a716-446655440001",
      email: "a@techclub.org",
      fullName: "Alice",
      role: "STAFF",
      phoneNumber: null,
      avatarUrl: null,
      isActive: true,
      isTemporaryPassword: false,
      lastLoginAt: null,
      createdAt: "2026-08-01T07:00:00Z",
    };
    const b: MemberSummary = {
      ...a,
      id: "550e8400-e29b-41d4-a716-446655440002",
    };
    expect(mergeMembersById([a], [a, b]).map((m) => m.id)).toEqual([
      a.id,
      b.id,
    ]);
  });
});
