import { describe, expect, it } from "vitest";
import {
  activationCodeSchema,
  studentRegistrationSchema,
} from "./registration";

describe("student registration validation", () => {
  const valid = {
    name: " Linh Nguyen ",
    email: " LINH@example.test ",
    password: "StrongPass1!",
  };
  it("trims identity fields while preserving the password", () => {
    expect(studentRegistrationSchema.parse(valid)).toEqual({
      name: "Linh Nguyen",
      email: "LINH@example.test",
      password: "StrongPass1!",
    });
  });
  it.each([
    [{ ...valid, name: " " }, "name"],
    [{ ...valid, email: "not-an-email" }, "email"],
    [{ ...valid, email: "a".repeat(246) + "@example.test" }, "email"],
    [{ ...valid, name: "n".repeat(201) }, "name"],
    [{ ...valid, password: "weak" }, "password"],
  ])("rejects invalid registration fields", (input) => {
    expect(studentRegistrationSchema.safeParse(input).success).toBe(false);
  });
});

describe("activation code", () => {
  it("accepts a trimmed six-digit string without dropping a leading zero", () => {
    expect(activationCodeSchema.safeParse(" 084201 ").data).toBe("084201");
    expect(activationCodeSchema.safeParse("84201").success).toBe(false);
    expect(activationCodeSchema.safeParse("").success).toBe(false);
    expect(activationCodeSchema.safeParse("08420a").success).toBe(false);
  });
});
