import { describe, expect, it } from "vitest";
import {
  validateAvatarFile,
  validatePasswordChange,
  validateProfileInput,
} from "./settings";

describe("account settings validation", () => {
  it("validates profile fullName and optional phoneNumber", () => {
    expect(validateProfileInput("  ", "").valid).toBe(false);
    expect(validateProfileInput("Nguyen Linh", "abc").valid).toBe(false);
    expect(validateProfileInput("Nguyen Linh", "").phoneNumber).toBeNull();
    expect(validateProfileInput("Nguyen Linh", "+84901234567").valid).toBe(
      true,
    );
    expect(validateProfileInput("x".repeat(201), "").errors.fullName).toBe(
      "settingsFullNameTooLong",
    );
    expect(validateProfileInput("x".repeat(200), "").valid).toBe(true);
  });

  it("validates avatar file type and size", () => {
    expect(validateAvatarFile({ type: "image/png", size: 1024 })).toBeNull();
    expect(validateAvatarFile({ type: "image/jpg", size: 1024 })).toBeNull();
    expect(validateAvatarFile({ type: "application/pdf", size: 1024 })).toBe(
      "settingsAvatarInvalid",
    );
    expect(
      validateAvatarFile({ type: "image/jpeg", size: 6 * 1024 * 1024 }),
    ).toBe("settingsAvatarInvalid");
  });

  it("validates password change policy and confirmation", () => {
    expect(
      validatePasswordChange("OldPass1!", "OldPass1!", "OldPass1!").valid,
    ).toBe(false);
    expect(
      validatePasswordChange("OldPass1!", "NewPass1!", "Mismatch1!").valid,
    ).toBe(false);
    expect(
      validatePasswordChange("OldPass1!", "NewPass1!", "NewPass1!").valid,
    ).toBe(true);
  });
});
