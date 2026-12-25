import {
  evaluatePasswordPolicy,
  loginSchema,
  temporaryPasswordSchema,
} from "./authSchemas";

describe("loginSchema", () => {
  it("trims email and accepts non-empty password without complexity rules", () => {
    const parsed = loginSchema.safeParse({
      email: "  staff@unihub.edu  ",
      password: "simplepassword",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        email: "staff@unihub.edu",
        password: "simplepassword",
      });
    }
  });

  it("rejects empty or invalid email and overly long fields", () => {
    expect(
      loginSchema.safeParse({ email: "not-an-email", password: "secret" })
        .success,
    ).toBe(false);
    expect(
      loginSchema.safeParse({
        email: `${"a".repeat(250)}@u.edu`,
        password: "secret",
      }).success,
    ).toBe(false);
    expect(
      loginSchema.safeParse({ email: "staff@unihub.edu", password: "" })
        .success,
    ).toBe(false);
    expect(
      loginSchema.safeParse({
        email: "staff@unihub.edu",
        password: "a".repeat(256),
      }).success,
    ).toBe(false);
  });
});

describe("temporaryPasswordSchema", () => {
  it("accepts a strong password that matches confirmation and differs from current", () => {
    const result = temporaryPasswordSchema("TempPass123!").safeParse({
      newPassword: "NewStrongPass2026!",
      confirmPassword: "NewStrongPass2026!",
    });

    expect(result.success).toBe(true);
  });

  it("rejects weak, mismatched, or identical passwords", () => {
    expect(
      temporaryPasswordSchema("TempPass123!").safeParse({
        newPassword: "weak",
        confirmPassword: "weak",
      }).success,
    ).toBe(false);

    expect(
      temporaryPasswordSchema("TempPass123!").safeParse({
        newPassword: "NewStrongPass2026!",
        confirmPassword: "DifferentPass2026!",
      }).success,
    ).toBe(false);

    expect(
      temporaryPasswordSchema("TempPass123!").safeParse({
        newPassword: "TempPass123!",
        confirmPassword: "TempPass123!",
      }).success,
    ).toBe(false);
  });
});

describe("evaluatePasswordPolicy", () => {
  it("returns accurate live checklist flags", () => {
    expect(evaluatePasswordPolicy("Ab1!")).toEqual({
      minLength: false,
      hasUpper: true,
      hasLower: true,
      hasDigit: true,
      hasSpecial: true,
      differsFromCurrent: true,
    });

    expect(evaluatePasswordPolicy("TempPass123!", "TempPass123!")).toEqual({
      minLength: true,
      hasUpper: true,
      hasLower: true,
      hasDigit: true,
      hasSpecial: true,
      differsFromCurrent: false,
    });
  });
});
