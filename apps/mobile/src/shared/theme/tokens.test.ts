import { darkColors, lightColors, resolvePalette } from "./tokens";

describe("theme tokens", () => {
  it("matches web brand and lime accent colors", () => {
    expect(lightColors.brand).toBe("#234BEB");
    expect(darkColors.brand).toBe("#9CADFF");
    expect(lightColors.accent).toBe("#DBF76A");
    expect(darkColors.accent).toBe("#DBF76A");
    expect(lightColors.onAccent).toBe("#162142");
    expect(darkColors.onAccent).toBe("#162142");
    expect(darkColors.onBrand).toBe("#162142");
  });

  it("resolves system preference to the matching explicit palette", () => {
    expect(resolvePalette("system", "dark")).toBe(darkColors);
    expect(resolvePalette("system", "light")).toBe(lightColors);
    expect(resolvePalette("system", null)).toBe(lightColors);
  });

  it("respects explicit light and dark overrides", () => {
    expect(resolvePalette("dark", "light")).toBe(darkColors);
    expect(resolvePalette("light", "dark")).toBe(lightColors);
  });
});
