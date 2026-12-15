import { describe, expect, it, vi } from "vitest";
import {
  createAccessComposition,
  createMockAccessComposition,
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
