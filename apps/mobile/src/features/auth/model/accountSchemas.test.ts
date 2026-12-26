import {
  avatarFileSchema,
  buildUpdateProfilePayload,
  changePasswordSchema,
  MAX_AVATAR_BYTES,
  updateProfileSchema,
} from "./accountSchemas";

describe("accountSchemas", () => {
  describe("updateProfileSchema", () => {
    it("accepts valid fullName and phoneNumber", () => {
      const parsed = updateProfileSchema.safeParse({
        fullName: "  Nguyen Van A  ",
        phoneNumber: "+84912345678",
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.fullName).toBe("Nguyen Van A");
        expect(parsed.data.phoneNumber).toBe("+84912345678");
      }
    });

    it("rejects blank fullName or overly long fullName", () => {
      expect(
        updateProfileSchema.safeParse({ fullName: "   ", phoneNumber: "" })
          .success,
      ).toBe(false);
      expect(
        updateProfileSchema.safeParse({
          fullName: "a".repeat(201),
          phoneNumber: "",
        }).success,
      ).toBe(false);
    });

    it("validates optional phoneNumber regex and allows empty string to clear", () => {
      expect(
        updateProfileSchema.safeParse({
          fullName: "Alice",
          phoneNumber: "",
        }).success,
      ).toBe(true);
      expect(
        updateProfileSchema.safeParse({
          fullName: "Alice",
          phoneNumber: "123",
        }).success,
      ).toBe(false);
      expect(
        updateProfileSchema.safeParse({
          fullName: "Alice",
          phoneNumber: "abc-999999",
        }).success,
      ).toBe(false);
    });
  });

  describe("buildUpdateProfilePayload", () => {
    it("sends only changed mutable fields and converts cleared phoneNumber to null", () => {
      expect(
        buildUpdateProfilePayload(
          { fullName: "Alice", phoneNumber: "+84912345678" },
          { fullName: "Alice", phoneNumber: "" },
        ),
      ).toEqual({ phoneNumber: null });

      expect(
        buildUpdateProfilePayload(
          { fullName: "Alice", phoneNumber: undefined },
          { fullName: "Alice Nguyen", phoneNumber: "" },
        ),
      ).toEqual({ fullName: "Alice Nguyen" });

      expect(
        buildUpdateProfilePayload(
          { fullName: "Alice", phoneNumber: "+84912345678" },
          { fullName: "Alice", phoneNumber: "+84912345678" },
        ),
      ).toBeNull();
    });
  });

  describe("avatarFileSchema", () => {
    it("accepts JPEG, PNG, and WebP within 5 MB", () => {
      expect(
        avatarFileSchema.safeParse({
          uri: "file:///a.jpg",
          fileName: "a.jpg",
          mimeType: "image/jpeg",
          fileSize: 1024,
        }).success,
      ).toBe(true);
      expect(
        avatarFileSchema.safeParse({
          uri: "file:///a.webp",
          fileName: "a.webp",
          mimeType: "image/webp",
          fileSize: MAX_AVATAR_BYTES,
        }).success,
      ).toBe(true);
    });

    it("rejects oversized or unsupported files", () => {
      expect(
        avatarFileSchema.safeParse({
          uri: "file:///a.png",
          fileName: "a.png",
          mimeType: "image/png",
          fileSize: MAX_AVATAR_BYTES + 1,
        }).success,
      ).toBe(false);
      expect(
        avatarFileSchema.safeParse({
          uri: "file:///a.gif",
          fileName: "a.gif",
          mimeType: "image/gif",
          fileSize: 1024,
        }).success,
      ).toBe(false);
    });
  });

  describe("changePasswordSchema", () => {
    it("accepts strong new password different from current and matching confirmation", () => {
      const parsed = changePasswordSchema.safeParse({
        currentPassword: "OldPassword1!",
        newPassword: "NewPassword2@",
        confirmPassword: "NewPassword2@",
      });
      expect(parsed.success).toBe(true);
    });

    it("rejects same password as current or mismatched confirmPassword", () => {
      expect(
        changePasswordSchema.safeParse({
          currentPassword: "SamePassword1!",
          newPassword: "SamePassword1!",
          confirmPassword: "SamePassword1!",
        }).success,
      ).toBe(false);
      expect(
        changePasswordSchema.safeParse({
          currentPassword: "OldPassword1!",
          newPassword: "NewPassword2@",
          confirmPassword: "OtherPassword3#",
        }).success,
      ).toBe(false);
    });
  });
});
