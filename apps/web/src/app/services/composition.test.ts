import { describe, expect, it, vi } from "vitest";
import {
  createAccessComposition,
  createMockAccessComposition,
  createRuntimeAppComposition,
} from "./composition";

function jsonResponse(status: number, body: unknown): Response {
  return {
    status,
    headers: new Headers(),
    text: async () => JSON.stringify(body),
  } as Response;
}

describe("access composition", () => {
  it("builds the real IAM services without touching the network eagerly", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const composition = createAccessComposition({
      apiBaseUrl: "http://localhost",
    });

    expect(composition.mock).toBeNull();
    expect(composition.service).toBeDefined();
    expect(composition.settings).toBeDefined();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("uses the HTTP onboarding adapter through the shared transport", async () => {
    const fetchSpy = vi.fn(async () =>
      jsonResponse(201, { success: true, data: { userId: "user-1" } }),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const composition = createAccessComposition({
      apiBaseUrl: "http://localhost",
    });

    await composition.service.registerStudent(
      "Alice Nguyen",
      "alice@university.edu",
      "StrongPass1!",
      () => true,
    );

    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("shares one authorized HTTP session across runtime capability services", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(200, {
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
            },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, {
          success: true,
          data: {
            items: [],
            cursor: { nextCursor: null, hasMore: false },
          },
        }),
      );
    vi.stubGlobal("fetch", fetchSpy);

    const composition = createRuntimeAppComposition({
      apiBaseUrl: "http://localhost",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(composition.workshopService).toBeDefined();
    expect(composition.walletService).toBeDefined();
    expect(composition.paymentService).toBeDefined();

    await composition.access.service.login(
      "student@university.edu",
      "StrongPass1!",
      () => true,
    );
    const wallet = await composition.walletService.listRegistrations({
      studentId: "user-1",
      tab: "upcoming",
    });
    expect(wallet).toEqual({
      kind: "ok",
      items: [],
      nextCursor: null,
      totals: { all: 0, upcoming: 0, past: 0 },
    });

    const calls = (
      fetchSpy as unknown as { mock: { calls: [string, RequestInit][] } }
    ).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][0]).toBe("http://localhost/api/v1/auth/login");
    expect(calls[1][0]).toBe(
      "http://localhost/api/v1/registrations/me?size=100",
    );
    expect(new Headers(calls[1][1].headers).get("Authorization")).toBe(
      "Bearer access-1",
    );
    await expect(
      composition.walletService.checkDownloadSession("user-1"),
    ).resolves.toEqual({ kind: "ok" });
  });

  it("refreshes once on 401 and replays the wallet read with the renewed bearer token", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(200, {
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
            },
          },
        }),
      )
      .mockResolvedValueOnce(jsonResponse(401, { success: false }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          success: true,
          data: {
            accessToken: "access-2",
            refreshToken: "refresh-2",
            tokenType: "Bearer",
            expiresIn: 3600,
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, {
          success: true,
          data: {
            items: [],
            cursor: { nextCursor: null, hasMore: false },
          },
        }),
      );
    vi.stubGlobal("fetch", fetchSpy);

    const composition = createRuntimeAppComposition({
      apiBaseUrl: "http://localhost",
    });
    await composition.access.service.login(
      "student@university.edu",
      "StrongPass1!",
      () => true,
    );

    const wallet = await composition.walletService.listRegistrations({
      studentId: "user-1",
      tab: "upcoming",
    });
    expect(wallet).toEqual({
      kind: "ok",
      items: [],
      nextCursor: null,
      totals: { all: 0, upcoming: 0, past: 0 },
    });
    const calls = fetchSpy.mock.calls as unknown as [string, RequestInit][];
    expect(calls).toHaveLength(4);
    expect(calls[2][0]).toBe("http://localhost/api/v1/auth/refresh");
    expect(new Headers(calls[3][1].headers).get("Authorization")).toBe(
      "Bearer access-2",
    );
  });

  it("maps a rejected refresh to session-expired and clears the shared session", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(200, {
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
            },
          },
        }),
      )
      .mockResolvedValueOnce(jsonResponse(401, { success: false }))
      .mockResolvedValueOnce(jsonResponse(401, { success: false }));
    vi.stubGlobal("fetch", fetchSpy);

    const composition = createRuntimeAppComposition({
      apiBaseUrl: "http://localhost",
    });
    await composition.access.service.login(
      "student@university.edu",
      "StrongPass1!",
      () => true,
    );

    await expect(
      composition.walletService.listRegistrations({
        studentId: "user-1",
        tab: "upcoming",
      }),
    ).resolves.toEqual({ kind: "session-expired" });
    await expect(
      composition.walletService.checkDownloadSession("user-1"),
    ).resolves.toEqual({ kind: "session-expired" });
  });

  it("keeps the deterministic fixture available only through the mock factory", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const composition = createMockAccessComposition();

    expect(composition.mock).not.toBeNull();
    await composition.service.registerStudent(
      "Alice Nguyen",
      "alice@university.edu",
      "StrongPass1!",
      () => true,
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
