import { describe, expect, it } from "vitest";
import { replacementSchema } from "./access";
import { recoveryResetSchema } from "./recovery";
import { studentRegistrationSchema } from "./registration";
import { validatePasswordChange } from "./settings";

function registrationAccepts(password: string) {
  return studentRegistrationSchema.safeParse({
    name: "Policy Student",
    email: "policy@example.test",
    password,
  }).success;
}

function recoveryAccepts(password: string) {
  return recoveryResetSchema.safeParse({
    code: "012345",
    newPassword: password,
  }).success;
}

function replacementAccepts(password: string) {
  return replacementSchema.safeParse({
    email: "policy@example.test",
    currentPassword: "CurrentPass1!",
    newPassword: password,
    confirmation: password,
  }).success;
}

function settingsAccepts(password: string) {
  return validatePasswordChange("CurrentPass1!", password, password).valid;
}

const flows = [
  ["registration", registrationAccepts],
  ["recovery", recoveryAccepts],
  ["temporary password", replacementAccepts],
  ["password change", settingsAccepts],
] as const;

describe("password special-character policy", () => {
  it.each(flows)(
    "%s accepts only the documented special characters",
    (_name, accepts) => {
      expect(accepts("StrongPass1!")).toBe(true);
      expect(accepts("StrongPass1@")).toBe(true);
      expect(accepts('StrongPass1"')).toBe(true);
      expect(accepts("StrongPass_1")).toBe(false);
      expect(accepts("Strong-Pass1")).toBe(false);
      expect(accepts("StrongPass1 ")).toBe(false);
    },
  );

  it.each(flows)(
    "%s still requires mixed case, a digit and a special character",
    (_name, accepts) => {
      expect(accepts("StrongPass1")).toBe(false);
      expect(accepts("strongpass1!")).toBe(false);
      expect(accepts("STRONGPASS1!")).toBe(false);
      expect(accepts("StrongPass!")).toBe(false);
      expect(accepts("Sh0rt!")).toBe(false);
    },
  );
});
