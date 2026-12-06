import { describe, expect, it } from "vitest";
import { recoveryRequestSchema, recoveryResetSchema } from "./recovery";

describe("recovery schemas", () => {
  it("trims and validates recovery email", () => {
    const parsed = recoveryRequestSchema.parse({
      email: "  student.alice@university.edu  ",
    });
    expect(parsed.email).toBe("student.alice@university.edu");
    expect(
      recoveryRequestSchema.safeParse({ email: "not-an-email" }).success,
    ).toBe(false);
    expect(
      recoveryRequestSchema.safeParse({ email: `${"a".repeat(250)}@u.edu` })
        .success,
    ).toBe(false);
  });

  it("validates 6-digit reset code including leading zeros and password policy", () => {
    const parsed = recoveryResetSchema.parse({
      code: " 012345 ",
      newPassword: "NewPassword1!",
    });
    expect(parsed.code).toBe("012345");
    expect(
      recoveryResetSchema.safeParse({
        code: "12345",
        newPassword: "NewPassword1!",
      }).success,
    ).toBe(false);
    expect(
      recoveryResetSchema.safeParse({ code: "123456", newPassword: "weak" })
        .success,
    ).toBe(false);
  });
});
