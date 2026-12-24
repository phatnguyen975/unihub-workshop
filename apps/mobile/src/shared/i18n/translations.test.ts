import { getTranslations, translate } from "./translations";

describe("i18n translations", () => {
  it("defaults to matching key sets across en and vi", () => {
    const enKeys = Object.keys(getTranslations("en")).sort();
    const viKeys = Object.keys(getTranslations("vi")).sort();

    expect(viKeys).toEqual(enKeys);
  });

  it("returns localized strings for common labels", () => {
    expect(translate("en", "common.retry")).toBe("Retry");
    expect(translate("vi", "common.retry")).toBe("Thử lại");
  });
});
