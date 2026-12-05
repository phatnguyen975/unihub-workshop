import { describe, expect, it } from "vitest";
import { AccessError } from "../../services/contract";
import { createMockIdentity } from "./index";

describe("mock account recovery", () => {
  it("completes reset for active account, updates password, and enforces single-use", async () => {
    const mock = createMockIdentity({ delay: async () => {} });
    const email = "linh@example.test";

    await mock.requestPasswordReset(email, () => true);
    const code = mock.latestRecoveryCode(email);
    expect(code).toMatch(/^\d{6}$/);

    await mock.resetPassword(email, code!, "NewPassword1!", () => true);

    await expect(
      mock.login(email, "StudentPass1!", () => true),
    ).rejects.toMatchObject({ kind: "invalid" });

    const identity = await mock.login(email, "NewPassword1!", () => true);
    expect(identity?.email).toBe(email);

    await expect(
      mock.resetPassword(email, code!, "AnotherPass1!", () => true),
    ).rejects.toBeInstanceOf(AccessError);
  });

  it("uses anti-enumeration for unknown email and invalidates prior code on resend", async () => {
    const mock = createMockIdentity({ delay: async () => {} });
    await expect(
      mock.requestPasswordReset("nobody@unihub.edu", () => true),
    ).resolves.toBeUndefined();

    const email = "linh@example.test";
    await mock.requestPasswordReset(email, () => true);
    const firstCode = mock.latestRecoveryCode(email);

    await mock.resendPasswordReset(email, () => true);
    const secondCode = mock.latestRecoveryCode(email);
    expect(secondCode).not.toBe(firstCode);

    await expect(
      mock.resetPassword(email, firstCode!, "NewPassword1!", () => true),
    ).rejects.toMatchObject({ kind: "invalidCode" });

    await expect(
      mock.resetPassword(email, secondCode!, "NewPassword1!", () => true),
    ).resolves.toBeUndefined();
  });

  it("rejects expired reset code after 15 minutes", async () => {
    const mock = createMockIdentity({ delay: async () => {} });
    const email = "linh@example.test";
    await mock.requestPasswordReset(email, () => true);
    const code = mock.latestRecoveryCode(email);

    mock.advanceActivationWindow(16 * 60);
    await expect(
      mock.resetPassword(email, code!, "NewPassword1!", () => true),
    ).rejects.toMatchObject({ kind: "invalidCode" });
  });
});
