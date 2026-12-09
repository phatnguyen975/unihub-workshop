import { describe, expect, it, vi } from "vitest";
import { createHttpTransport } from "../../../../shared/transport/http";
import { createAuthorizedApi } from "./api";
import { createSessionStore } from "./sessionStore";
import { createHttpRecoveryService } from "./recoveryService";

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

function response(status: number, body?: unknown): Response {
  return {
    status,
    headers: new Headers(),
    text: async () => (body === undefined ? "" : JSON.stringify(body)),
  } as Response;
}

function makeService(responses: Response[]) {
  const fetch = vi.fn(async () => responses.shift() ?? response(500));
  const api = createAuthorizedApi(
    createHttpTransport({ baseUrl: "http://localhost", fetch }),
    createSessionStore(storage()),
  );
  return { service: createHttpRecoveryService(api), fetch };
}

describe("HTTP account recovery", () => {
  it("requests a password-reset OTP with the explicit purpose", async () => {
    const { service, fetch } = makeService([response(200, { success: true })]);

    await service.requestPasswordReset("student@university.edu", () => true);

    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.body).toBe(
      JSON.stringify({
        email: "student@university.edu",
        purpose: "PASSWORD_RESET",
      }),
    );
  });

  it("uses anti-enumeration for an unknown email", async () => {
    const { service } = makeService([response(404)]);

    await expect(
      service.requestPasswordReset("nobody@university.edu", () => true),
    ).resolves.toBeUndefined();
  });

  it.each([
    [422, "invalid"],
    [429, "rate"],
    [500, "unavailable"],
  ])("maps OTP request status %s to %s", async (status, fault) => {
    const { service } = makeService([response(status)]);
    await expect(
      service.requestPasswordReset("student@university.edu", () => true),
    ).rejects.toMatchObject({ kind: fault });
  });

  it("resets the password with the email, code and new password", async () => {
    const { service, fetch } = makeService([response(200, { success: true })]);

    await service.resetPassword(
      " student@university.edu ",
      " 084201 ",
      "BrandNew1!",
      () => true,
    );

    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.body).toBe(
      JSON.stringify({
        email: "student@university.edu",
        otp: "084201",
        newPassword: "BrandNew1!",
      }),
    );
  });

  it.each([
    [404, "missingAccount"],
    [422, "invalidCode"],
    [429, "rate"],
    [500, "unavailable"],
  ])("maps password reset status %s to %s", async (status, fault) => {
    const { service } = makeService([response(status)]);
    await expect(
      service.resetPassword(
        "student@university.edu",
        "084201",
        "BrandNew1!",
        () => true,
      ),
    ).rejects.toMatchObject({ kind: fault });
  });

  it("refuses to claim success when the reset response is lost", async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError("network down");
    });
    const api = createAuthorizedApi(
      createHttpTransport({ baseUrl: "http://localhost", fetch }),
      createSessionStore(storage()),
    );
    const service = createHttpRecoveryService(api);

    await expect(
      service.resetPassword(
        "student@university.edu",
        "084201",
        "BrandNew1!",
        () => true,
      ),
    ).rejects.toMatchObject({ kind: "unknownReset" });
  });
});
