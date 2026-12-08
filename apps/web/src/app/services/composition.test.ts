import { describe, expect, it, vi } from "vitest";
import { createAccessComposition } from "./composition";

function jsonResponse(status: number, body: unknown): Response {
  return {
    status,
    headers: new Headers(),
    text: async () => JSON.stringify(body),
  } as Response;
}

describe("access composition", () => {
  it("keeps mock mode entirely local", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const composition = createAccessComposition({
      onboardingAdapter: "mock",
      apiBaseUrl: null,
    });

    expect(composition.service).toBe(composition.mock);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("uses HTTP onboarding while login stays on the accepted mock", async () => {
    const fetchSpy = vi.fn(async () =>
      jsonResponse(201, { success: true, data: { userId: "user-1" } }),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const composition = createAccessComposition({
      onboardingAdapter: "http",
      apiBaseUrl: "http://localhost",
    });

    await composition.service.registerStudent(
      "Alice Nguyen",
      "alice@university.edu",
      "StrongPass1!",
      () => true,
    );

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(composition.service.registerStudent).not.toBe(
      composition.mock.registerStudent,
    );

    const identity = await composition.service.login(
      "linh@example.test",
      "UniHubDemo1!",
      () => true,
    );
    expect(identity?.email).toBe("linh@example.test");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("fails fast instead of falling back when the base URL is missing", () => {
    expect(() =>
      createAccessComposition({
        onboardingAdapter: "http",
        apiBaseUrl: null,
      }),
    ).toThrow(/base URL/);
  });
});
