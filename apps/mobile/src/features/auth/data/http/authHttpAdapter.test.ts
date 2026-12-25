import type { HttpClient } from "@/shared/transport";
import { createAuthHttpAdapter } from "./authHttpAdapter";

const sampleUser = {
  id: "u-1",
  email: "staff@unihub.edu",
  fullName: "Bob Tran",
  role: "STAFF" as const,
  organizationId: "org-1",
};

const sampleSession = {
  accessToken: "at-1",
  refreshToken: "rt-1",
  tokenType: "Bearer" as const,
  expiresIn: 3600,
  user: sampleUser,
};

describe("createAuthHttpAdapter", () => {
  it("calls login with skipAuth and skipAuthRefresh", async () => {
    const request = jest.fn().mockResolvedValue(sampleSession);
    const adapter = createAuthHttpAdapter({ request } as HttpClient);

    const result = await adapter.login({
      email: "staff@unihub.edu",
      password: "Password123!",
    });

    expect(result).toEqual(sampleSession);
    expect(request).toHaveBeenCalledWith("/api/v1/auth/login", {
      method: "POST",
      body: { email: "staff@unihub.edu", password: "Password123!" },
      skipAuth: true,
      skipAuthRefresh: true,
    });
  });

  it("calls temporary password exchange", async () => {
    const request = jest.fn().mockResolvedValue(sampleSession);
    const adapter = createAuthHttpAdapter({ request } as HttpClient);

    await adapter.changeTemporaryPassword({
      email: "staff@unihub.edu",
      currentPassword: "TempPassword123!",
      newPassword: "NewPassword123!",
    });

    expect(request).toHaveBeenCalledWith("/api/v1/auth/password/temporary", {
      method: "POST",
      body: {
        email: "staff@unihub.edu",
        currentPassword: "TempPassword123!",
        newPassword: "NewPassword123!",
      },
      skipAuth: true,
      skipAuthRefresh: true,
    });
  });

  it("calls refresh and getMe", async () => {
    const request = jest
      .fn()
      .mockResolvedValueOnce({
        accessToken: "at-2",
        refreshToken: "rt-2",
        tokenType: "Bearer",
        expiresIn: 3600,
      })
      .mockResolvedValueOnce(sampleUser);
    const adapter = createAuthHttpAdapter({ request } as HttpClient);

    const tokens = await adapter.refresh("rt-1");
    expect(tokens.refreshToken).toBe("rt-2");
    expect(request).toHaveBeenNthCalledWith(1, "/api/v1/auth/refresh", {
      method: "POST",
      body: { refreshToken: "rt-1" },
      skipAuth: true,
      skipAuthRefresh: true,
    });

    const me = await adapter.getMe();
    expect(me).toEqual(sampleUser);
    expect(request).toHaveBeenNthCalledWith(2, "/api/v1/users/me", {
      method: "GET",
    });
  });

  it("sends refreshToken on logout with optional explicit accessToken", async () => {
    const request = jest.fn().mockResolvedValue(undefined);
    const adapter = createAuthHttpAdapter({ request } as HttpClient);

    await adapter.logout("rt-1", "explicit-at");
    expect(request).toHaveBeenCalledWith("/api/v1/auth/logout", {
      method: "POST",
      body: { refreshToken: "rt-1" },
      skipAuth: true,
      skipAuthRefresh: true,
      headers: { Authorization: "Bearer explicit-at" },
    });
  });
});
