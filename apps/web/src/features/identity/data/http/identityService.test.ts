import { describe, expect, it, vi } from "vitest";
import { createHttpTransport } from "../../../../shared/transport/http";
import { createAuthorizedApi } from "./api";
import { createSessionStore } from "./sessionStore";
import { createHttpIdentityService } from "./identityService";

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

function authBody(overrides: Record<string, unknown> = {}) {
  return {
    success: true,
    data: {
      accessToken: "access-1",
      refreshToken: "refresh-1",
      tokenType: "Bearer",
      expiresIn: 3600,
      user: {
        id: "user-1",
        email: "student@university.edu",
        fullName: "Student One",
        role: "STUDENT",
        organizationId: "org-1",
      },
      ...overrides,
    },
  };
}

function makeService(responses: Response[]) {
  const fetch = vi.fn(async () => responses.shift() ?? response(500));
  const store = createSessionStore(storage());
  const api = createAuthorizedApi(
    createHttpTransport({ baseUrl: "http://localhost", fetch }),
    store,
  );
  return { service: createHttpIdentityService(api, store), store, fetch };
}

describe("HTTP identity service", () => {
  it("stores the real session on successful login", async () => {
    const { service, store } = makeService([response(200, authBody())]);

    const identity = await service.login(
      " student@university.edu ",
      "StrongPass1!",
      () => true,
    );

    expect(identity).toMatchObject({
      id: "user-1",
      email: "student@university.edu",
      name: "Student One",
      role: "STUDENT",
      organization: "org-1",
      temporary: false,
    });
    expect(store.accessToken()).toBe("access-1");
    expect(store.refreshToken()).toBe("refresh-1");
  });

  it("routes a temporary-password account to the replacement state", async () => {
    const { service } = makeService([
      response(403, {
        success: false,
        error: { type: "urn:unihub:error:temporary-password" },
      }),
    ]);

    const identity = await service.login(
      "staff@university.edu",
      "TempPass1!",
      () => true,
    );

    expect(identity).toMatchObject({
      email: "staff@university.edu",
      temporary: true,
    });
  });

  it.each([
    [401, "invalid"],
    [403, "disabled"],
    [429, "rate"],
    [503, "unavailable"],
  ])("maps login status %s to %s", async (status, fault) => {
    const { service } = makeService([response(status)]);
    await expect(
      service.login("student@university.edu", "wrong", () => true),
    ).rejects.toMatchObject({ kind: fault });
  });

  it("replaces a temporary password and keeps the issued session", async () => {
    const { service, store } = makeService([response(200, authBody())]);

    const identity = await service.replace(
      "staff@university.edu",
      "TempPass1!",
      "OfficialPass1!",
      () => true,
    );

    expect(identity?.temporary).toBe(false);
    expect(store.accessToken()).toBe("access-1");
  });

  it("restores by rotating the refresh token", async () => {
    const { service, store } = makeService([
      response(200, authBody()),
      response(200, {
        success: true,
        data: {
          accessToken: "access-2",
          refreshToken: "refresh-2",
          tokenType: "Bearer",
          expiresIn: 3600,
        },
      }),
    ]);
    await service.login("student@university.edu", "StrongPass1!", () => true);

    const identity = await service.restore(() => true);

    expect(identity?.id).toBe("user-1");
    expect(store.accessToken()).toBe("access-2");
    expect(store.refreshToken()).toBe("refresh-2");
  });

  it("clears the session when the refresh token is rejected", async () => {
    const { service, store } = makeService([
      response(200, authBody()),
      response(401),
    ]);
    await service.login("student@university.edu", "StrongPass1!", () => true);

    await expect(service.restore(() => true)).resolves.toBeNull();
    expect(store.read()).toBeNull();
  });

  it("reports an unavailable restore instead of signing the user out", async () => {
    const { service, store } = makeService([
      response(200, authBody()),
      response(503),
    ]);
    await service.login("student@university.edu", "StrongPass1!", () => true);

    await expect(service.restore(() => true)).rejects.toMatchObject({
      kind: "unavailable",
    });
    expect(store.read()).not.toBeNull();
  });

  it("clears the local session after a successful logout", async () => {
    const { service, store } = makeService([
      response(200, authBody()),
      response(204),
    ]);
    await service.login("student@university.edu", "StrongPass1!", () => true);

    await service.logout(() => true);

    expect(store.read()).toBeNull();
  });

  it("logs out with the rotated refresh token after an expired access token", async () => {
    const { service, store, fetch } = makeService([
      response(200, authBody()),
      response(401),
      response(200, {
        success: true,
        data: {
          accessToken: "access-2",
          refreshToken: "refresh-2",
          tokenType: "Bearer",
          expiresIn: 3600,
        },
      }),
      response(204),
    ]);
    await service.login("student@university.edu", "StrongPass1!", () => true);

    await service.logout(() => true);

    const calls = (
      fetch as unknown as { mock: { calls: [string, RequestInit][] } }
    ).mock.calls;
    const logoutCalls = calls.filter(([url]) =>
      url.endsWith("/api/v1/auth/logout"),
    );
    expect(logoutCalls).toHaveLength(2);
    expect(JSON.parse(String(logoutCalls[1][1].body))).toEqual({
      refreshToken: "refresh-2",
    });
    expect(store.read()).toBeNull();
  });

  it("keeps the session when logout cannot refresh an expired access token", async () => {
    const { service, store } = makeService([
      response(200, authBody()),
      response(401),
      response(503),
    ]);
    await service.login("student@university.edu", "StrongPass1!", () => true);

    await expect(service.logout(() => true)).rejects.toMatchObject({
      kind: "unavailable",
    });
    expect(store.read()).not.toBeNull();
  });

  it("keeps the session locked when logout cannot be confirmed", async () => {
    const { service, store } = makeService([
      response(200, authBody()),
      response(503),
    ]);
    await service.login("student@university.edu", "StrongPass1!", () => true);
    service.lock();

    await expect(service.logout(() => true)).rejects.toMatchObject({
      kind: "unavailable",
    });
    expect(store.locked()).toBe(true);
    expect(store.read()).not.toBeNull();
  });
});
