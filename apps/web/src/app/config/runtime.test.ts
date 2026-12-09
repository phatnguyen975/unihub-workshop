import { describe, expect, it } from "vitest";
import { readRuntimeConfig } from "./runtime";

describe("runtime configuration", () => {
  it("accepts an absolute base URL", () => {
    expect(
      readRuntimeConfig({ VITE_API_BASE_URL: "http://localhost/" }),
    ).toEqual({ apiBaseUrl: "http://localhost" });
  });

  it("fails fast when the API origin is missing", () => {
    expect(() => readRuntimeConfig({})).toThrow(
      /VITE_API_BASE_URL is required/,
    );
    expect(() => readRuntimeConfig({ VITE_API_BASE_URL: "  " })).toThrow(
      /VITE_API_BASE_URL is required/,
    );
  });

  it.each(["not a url", "localhost:8080", "ftp://localhost", "/api"])(
    "rejects the invalid base URL %s",
    (value) => {
      expect(() => readRuntimeConfig({ VITE_API_BASE_URL: value })).toThrow(
        /VITE_API_BASE_URL/,
      );
    },
  );
});
