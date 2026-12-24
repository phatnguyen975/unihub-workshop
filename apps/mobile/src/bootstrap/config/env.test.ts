import { parsePublicEnv } from "./env";

describe("parsePublicEnv", () => {
  it("parses valid API and web recovery URLs and strips trailing slashes", () => {
    const config = parsePublicEnv({
      EXPO_PUBLIC_API_BASE_URL: "http://192.168.1.10:80/",
      EXPO_PUBLIC_WEB_RECOVERY_URL: "http://192.168.1.10:5173/forgot-password",
    });

    expect(config).toEqual({
      apiBaseUrl: "http://192.168.1.10:80",
      webRecoveryUrl: "http://192.168.1.10:5173/forgot-password",
    });
  });

  it("falls back to local development URLs when values are absent", () => {
    const config = parsePublicEnv({});

    expect(config.apiBaseUrl).toMatch(/^https?:\/\//);
    expect(config.webRecoveryUrl).toMatch(/^https?:\/\//);
  });

  it("throws on malformed URL values", () => {
    expect(() =>
      parsePublicEnv({
        EXPO_PUBLIC_API_BASE_URL: "not-a-valid-url",
      }),
    ).toThrow();
  });
});
