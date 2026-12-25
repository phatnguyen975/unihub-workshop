import { parsePublicEnv } from "./env";

describe("parsePublicEnv", () => {
  it("parses valid API URL and strips trailing slashes", () => {
    const config = parsePublicEnv({
      EXPO_PUBLIC_API_BASE_URL: "http://192.168.1.10:80/",
    });

    expect(config).toEqual({
      apiBaseUrl: "http://192.168.1.10:80",
    });
  });

  it("falls back to local development URL when value is absent", () => {
    const config = parsePublicEnv({});

    expect(config.apiBaseUrl).toMatch(/^https?:\/\//);
  });

  it("throws on malformed URL values", () => {
    expect(() =>
      parsePublicEnv({
        EXPO_PUBLIC_API_BASE_URL: "not-a-valid-url",
      }),
    ).toThrow();
  });
});
