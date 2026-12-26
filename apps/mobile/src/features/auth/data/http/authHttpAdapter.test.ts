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

  it("calls updateProfile, uploadAvatar, and changePassword", async () => {
    const updatedUser = {
      ...sampleUser,
      fullName: "Bob Updated",
      phoneNumber: "+84912345678",
    };
    const request = jest
      .fn()
      .mockResolvedValueOnce(updatedUser)
      .mockResolvedValueOnce({
        ...updatedUser,
        avatarUrl: "http://localhost:9000/avatar.jpg",
      })
      .mockResolvedValueOnce(undefined);
    const adapter = createAuthHttpAdapter({ request } as HttpClient);

    const patched = await adapter.updateProfile({
      fullName: "Bob Updated",
      phoneNumber: null,
    });
    expect(patched).toEqual(updatedUser);
    expect(request).toHaveBeenNthCalledWith(1, "/api/v1/users/me", {
      method: "PATCH",
      body: { fullName: "Bob Updated", phoneNumber: null },
    });

    const uploaded = await adapter.uploadAvatar({
      uri: "file:///avatar.jpg",
      fileName: "avatar.jpg",
      mimeType: "image/jpeg",
    });
    expect(uploaded.avatarUrl).toBe("http://localhost:9000/avatar.jpg");
    const uploadCall = request.mock.calls[1] as [
      string,
      { method: string; body: FormData },
    ];
    expect(uploadCall[0]).toBe("/api/v1/users/me/avatar");
    expect(uploadCall[1].method).toBe("POST");
    expect(uploadCall[1].body).toBeInstanceOf(FormData);

    await adapter.changePassword({
      currentPassword: "OldPassword1!",
      newPassword: "NewPassword2@",
    });
    expect(request).toHaveBeenNthCalledWith(3, "/api/v1/users/me/password", {
      method: "POST",
      body: {
        currentPassword: "OldPassword1!",
        newPassword: "NewPassword2@",
      },
    });
  });

  it("calls listSessions, revokeSession, and revokeOtherSessions", async () => {
    const sessionsPage = {
      items: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          deviceInfo: "UniHub Mobile",
          ipAddress: "10.0.0.1",
          createdAt: "2026-12-26T00:00:00Z",
          isCurrentSession: true,
        },
      ],
      cursor: { hasMore: false },
    };
    const request = jest
      .fn()
      .mockResolvedValueOnce(sessionsPage)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined);
    const adapter = createAuthHttpAdapter({ request } as HttpClient);

    const page = await adapter.listSessions({ cursor: "abc", size: 20 });
    expect(page).toEqual(sessionsPage);
    expect(request).toHaveBeenNthCalledWith(
      1,
      "/api/v1/auth/sessions?size=20&cursor=abc",
      { method: "GET" },
    );

    await adapter.revokeSession("22222222-2222-4222-8222-222222222222");
    expect(request).toHaveBeenNthCalledWith(
      2,
      "/api/v1/auth/sessions/22222222-2222-4222-8222-222222222222",
      { method: "DELETE" },
    );

    await adapter.revokeOtherSessions();
    expect(request).toHaveBeenNthCalledWith(3, "/api/v1/auth/sessions", {
      method: "DELETE",
    });
  });
});
