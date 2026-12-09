import { describe, expect, it, vi } from "vitest";
import { createHttpTransport } from "../../../../shared/transport/http";
import { createAuthorizedApi } from "./api";
import { createSessionStore } from "./sessionStore";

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

function authBody(accessToken: string, refreshToken: string) {
  return {
    success: true,
    data: {
      accessToken,
      refreshToken,
      tokenType: "Bearer",
      expiresIn: 3600,
    },
  };
}

function makeApi(responses: Response[]) {
  const fetch = vi.fn(async () => responses.shift() ?? response(500));
  const store = createSessionStore(storage());
  store.write({
    accessToken: "access-1",
    refreshToken: "refresh-1",
    expiresIn: 3600,
    user: {
      id: "user-1",
      email: "student@university.edu",
      name: "Student One",
      role: "STUDENT",
      organization: null,
      temporary: false,
    },
  });
  const api = createAuthorizedApi(
    createHttpTransport({ baseUrl: "http://localhost", fetch }),
    store,
  );
  return { api, fetch, store };
}

describe("authorized API", () => {
  it("refreshes once and replays the request with the new token", async () => {
    const { api, fetch } = makeApi([
      response(401),
      response(200, authBody("access-2", "refresh-2")),
      response(200, { success: true, data: { id: "user-1" } }),
    ]);

    const result = await api.request("GET", "/api/v1/users/me", undefined, {
      auth: true,
    });

    expect(result.kind).toBe("response");
    const calls = (
      fetch as unknown as { mock: { calls: [string, RequestInit][] } }
    ).mock.calls;
    expect(calls).toHaveLength(3);
    expect(calls[1][0]).toBe("http://localhost/api/v1/auth/refresh");
    const replayHeaders = new Headers(calls[2][1].headers);
    expect(replayHeaders.get("Authorization")).toBe("Bearer access-2");
  });

  it("does not replay a mutation when the caller disables retry-on-401", async () => {
    const { api, fetch } = makeApi([response(401)]);

    await api.request(
      "POST",
      "/api/v1/users/me/password",
      { currentPassword: "a", newPassword: "b" },
      { auth: true, retryOn401: false },
    );

    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("clears the session when the refresh token is rejected", async () => {
    const { api, fetch, store } = makeApi([response(401), response(401)]);

    await api.request("GET", "/api/v1/users/me", undefined, { auth: true });

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(store.read()).toBeNull();
  });

  it("shares one refresh across concurrent unauthorized requests", async () => {
    const { api, fetch } = makeApi([
      response(401),
      response(401),
      response(200, authBody("access-2", "refresh-2")),
      response(200, { success: true }),
      response(200, { success: true }),
    ]);

    await Promise.all([
      api.request("GET", "/one", undefined, { auth: true }),
      api.request("GET", "/two", undefined, { auth: true }),
    ]);

    const urls = (
      fetch as unknown as { mock: { calls: [string, RequestInit][] } }
    ).mock.calls.map(([url]) => url);
    expect(
      urls.filter((url) => url.endsWith("/api/v1/auth/refresh")),
    ).toHaveLength(1);
  });

  it("reports unavailable without clearing when refresh cannot be reached", async () => {
    const { api, store } = makeApi([response(503)]);

    const outcome = await api.refresh();

    expect(outcome).toBe("unavailable");
    expect(store.read()).not.toBeNull();
  });
});
