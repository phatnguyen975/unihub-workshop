import { describe, expect, it, vi } from "vitest";
import { createHttpTransport } from "../../../../shared/transport/http";
import { createAuthorizedApi } from "./api";
import { createSessionStore } from "./sessionStore";
import { createHttpSettingsService } from "./settingsService";
import type { Identity } from "../../model/access";

const identity: Identity = {
  id: "user-1",
  email: "student@university.edu",
  name: "Student One",
  role: "STUDENT",
  organization: null,
  temporary: false,
};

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
  const store = createSessionStore(storage());
  const api = createAuthorizedApi(
    createHttpTransport({ baseUrl: "http://localhost", fetch }),
    store,
  );
  return { service: createHttpSettingsService(api), fetch, store };
}

function profileBody(overrides: Record<string, unknown> = {}) {
  return {
    success: true,
    data: {
      id: "user-1",
      email: "student@university.edu",
      fullName: "Student One",
      role: "STUDENT",
      phoneNumber: "+84901234567",
      avatarUrl: null,
      ...overrides,
    },
  };
}

describe("HTTP account settings", () => {
  it("reads the profile through the authenticated transport", async () => {
    const { service, fetch } = makeService([response(200, profileBody())]);

    const profile = await service.getProfile(identity);

    expect(profile).toEqual({
      email: "student@university.edu",
      role: "STUDENT",
      fullName: "Student One",
      phoneNumber: "+84901234567",
      avatarUrl: null,
    });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://localhost/api/v1/users/me");
    expect(init.method).toBe("GET");
  });

  it("updates text fields with a PATCH body", async () => {
    const { service, fetch } = makeService([response(200, profileBody())]);

    await service.updateProfile(identity, {
      fullName: "Student One",
      phoneNumber: null,
    });

    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://localhost/api/v1/users/me");
    expect(init.method).toBe("PATCH");
    expect(init.body).toBe(
      JSON.stringify({ fullName: "Student One", phoneNumber: null }),
    );
  });

  it("uploads the avatar as multipart form data", async () => {
    const { service, fetch } = makeService([response(200, profileBody())]);
    const file = new File(["image"], "avatar.png", { type: "image/png" });

    await service.uploadAvatar(identity, file);

    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://localhost/api/v1/users/me/avatar");
    expect(init.method).toBe("POST");
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get("file")).toBeInstanceOf(File);
  });

  it("maps a wrong current password to the dedicated settings error", async () => {
    const { service } = makeService([response(422)]);

    await expect(
      service.changePassword(identity, "wrong", "NewPassword1!"),
    ).rejects.toMatchObject({ code: "WRONG_CURRENT_PASSWORD" });
  });

  it("maps a lost password-change response to unavailable without retrying", async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError("network down");
    });
    const api = createAuthorizedApi(
      createHttpTransport({ baseUrl: "http://localhost", fetch }),
      createSessionStore(storage()),
    );
    const service = createHttpSettingsService(api);

    await expect(
      service.changePassword(identity, "current", "NewPassword1!"),
    ).rejects.toMatchObject({ code: "UNAVAILABLE" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("parses the cursor page of active sessions", async () => {
    const { service, fetch } = makeService([
      response(200, {
        success: true,
        data: {
          items: [
            {
              id: "session-1",
              deviceInfo: "Chrome on Windows",
              ipAddress: "127.0.0.1",
              createdAt: "2026-12-09T00:00:00Z",
              isCurrentSession: true,
            },
          ],
          cursor: { hasMore: true, nextCursor: "next" },
        },
      }),
    ]);

    const page = await service.listSessions(identity, 10);

    expect(page.hasMore).toBe(true);
    expect(page.nextCursor).toBe("next");
    expect(page.items[0]).toMatchObject({
      id: "session-1",
      deviceInfo: "Chrome on Windows",
      isCurrentSession: true,
    });
    const [url] = fetch.mock.calls[0] as unknown as [string];
    expect(url).toBe("http://localhost/api/v1/auth/sessions?size=10");
  });

  it("requests the next page with the opaque cursor", async () => {
    const { service, fetch } = makeService([
      response(200, {
        success: true,
        data: { items: [], cursor: { hasMore: false, nextCursor: null } },
      }),
    ]);

    const page = await service.listSessions(identity, 10, "next-cursor");

    expect(page.nextCursor).toBeNull();
    const [url] = fetch.mock.calls[0] as unknown as [string];
    expect(url).toBe(
      "http://localhost/api/v1/auth/sessions?size=10&cursor=next-cursor",
    );
  });

  it("rejects a profile with an unknown role", async () => {
    const { service } = makeService([
      response(200, profileBody({ role: "ADMIN" })),
    ]);

    await expect(service.getProfile(identity)).rejects.toMatchObject({
      code: "UNAVAILABLE",
    });
  });

  it("revokes a specific session and all other sessions", async () => {
    const { service, fetch } = makeService([response(204), response(204)]);

    await expect(service.revokeSession(identity, "session-1")).resolves.toEqual(
      { revokedCurrent: false },
    );
    await service.revokeAllOtherSessions(identity);

    const [firstUrl, firstInit] = fetch.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    const [secondUrl, secondInit] = fetch.mock.calls[1] as unknown as [
      string,
      RequestInit,
    ];
    expect(firstUrl).toBe("http://localhost/api/v1/auth/sessions/session-1");
    expect(firstInit.method).toBe("DELETE");
    expect(secondUrl).toBe("http://localhost/api/v1/auth/sessions");
    expect(secondInit.method).toBe("DELETE");
  });
});
