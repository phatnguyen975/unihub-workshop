import { describe, expect, it } from "vitest";
import { readRuntimeConfig } from "./runtime";

describe("runtime configuration", () => {
  it("defaults to the mock adapter without a live endpoint", () => {
    expect(readRuntimeConfig({})).toEqual({
      onboardingAdapter: "mock",
      apiBaseUrl: null,
    });
  });

  it("keeps an explicit mock adapter and validates an optional base URL", () => {
    expect(
      readRuntimeConfig({
        VITE_ONBOARDING_ADAPTER: " MOCK ",
        VITE_API_BASE_URL: "http://localhost:8080/",
      }),
    ).toEqual({
      onboardingAdapter: "mock",
      apiBaseUrl: "http://localhost:8080",
    });
  });

  it("accepts http mode with an absolute base URL", () => {
    expect(
      readRuntimeConfig({
        VITE_ONBOARDING_ADAPTER: "http",
        VITE_API_BASE_URL: "http://localhost",
      }),
    ).toEqual({
      onboardingAdapter: "http",
      apiBaseUrl: "http://localhost",
    });
  });

  it("fails fast when http mode has no base URL", () => {
    expect(() =>
      readRuntimeConfig({ VITE_ONBOARDING_ADAPTER: "http" }),
    ).toThrow(/VITE_API_BASE_URL is required/);
  });

  it.each(["not a url", "localhost:8080", "ftp://localhost", "/api"])(
    "rejects the invalid base URL %s",
    (value) => {
      expect(() =>
        readRuntimeConfig({
          VITE_ONBOARDING_ADAPTER: "http",
          VITE_API_BASE_URL: value,
        }),
      ).toThrow(/VITE_API_BASE_URL/);
    },
  );

  it("rejects an unsupported adapter instead of falling back", () => {
    expect(() =>
      readRuntimeConfig({ VITE_ONBOARDING_ADAPTER: "live" }),
    ).toThrow(/Unsupported VITE_ONBOARDING_ADAPTER/);
  });
});
