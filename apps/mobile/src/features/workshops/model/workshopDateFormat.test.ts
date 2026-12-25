import { formatWorkshopSchedule } from "./workshopDateFormat";

describe("formatWorkshopSchedule", () => {
  it("formats workshop schedule using the provided IANA timezone", () => {
    const text = formatWorkshopSchedule(
      "2026-11-15T02:00:00Z",
      "2026-11-15T05:00:00Z",
      "Asia/Ho_Chi_Minh",
      "en",
    );
    expect(text).toContain("09:00");
    expect(text).toContain("12:00");
    expect(text).toContain("Asia/Ho_Chi_Minh");
  });

  it("falls back cleanly when timezone is omitted", () => {
    const text = formatWorkshopSchedule(
      "2026-11-15T09:00:00Z",
      "2026-11-15T12:00:00Z",
      undefined,
      "en",
    );
    expect(text.length).toBeGreaterThan(0);
  });
});
