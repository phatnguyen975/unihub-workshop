import { describe, expect, it } from "vitest";
import { formatUnreadBadge } from "./notification";
import { resolveNotificationCopy } from "./notificationCopy";
import { resolveSafeNotificationRoute } from "./notificationLink";

describe("formatUnreadBadge", () => {
  it("hides zero and negative counts and caps above 99", () => {
    expect(formatUnreadBadge(0)).toBeNull();
    expect(formatUnreadBadge(-3)).toBeNull();
    expect(formatUnreadBadge(7)).toBe("7");
    expect(formatUnreadBadge(99)).toBe("99");
    expect(formatUnreadBadge(120)).toBe("99+");
  });
});

describe("resolveNotificationCopy", () => {
  it("formats known events in EN and VI using payload fields", () => {
    const en = resolveNotificationCopy(
      {
        eventKey: "WORKSHOP_RESCHEDULED",
        payload: { workshopTitle: "Career Sprint", reason: "Speaker delay" },
      },
      "en",
    );
    expect(en.category).toBe("workshop");
    expect(en.title).toContain("rescheduled");
    expect(en.summary).toContain("Career Sprint");
    expect(en.summary).toContain("Speaker delay");

    const vi = resolveNotificationCopy(
      {
        eventKey: "STAFF_ASSIGNED_TO_WORKSHOP",
        payload: { workshopTitle: "AI Lab" },
      },
      "vi",
    );
    expect(vi.category).toBe("staff");
    expect(vi.summary).toContain("AI Lab");
  });

  it("falls back cleanly for unknown event keys", () => {
    const copy = resolveNotificationCopy(
      { eventKey: "SOMETHING_NEW", payload: {} },
      "en",
    );
    expect(copy.category).toBe("system");
    expect(copy.title).toBe("New notification");
  });
});

describe("resolveSafeNotificationRoute", () => {
  it("allows role-appropriate internal routes from relative or UniHub URLs", () => {
    expect(
      resolveSafeNotificationRoute(
        {
          actionUrl: "https://unihub.edu.vn/workshops/career-sprint-101",
          payload: {},
        },
        "STUDENT",
      ),
    ).toBe("/workshops/career-sprint-101");

    expect(
      resolveSafeNotificationRoute(
        { actionUrl: "/staff/workshops/abc-123", payload: {} },
        "STAFF",
      ),
    ).toBe("/staff/workshops/abc-123");

    expect(
      resolveSafeNotificationRoute(
        { actionUrl: "/organizer/workshops/abc-123", payload: {} },
        "ORGANIZER",
      ),
    ).toBe("/organizer/workshops/abc-123");

    expect(
      resolveSafeNotificationRoute(
        { actionUrl: "/organizer/ingestion-reports", payload: {} },
        "ORGANIZER",
      ),
    ).toBe("/organizer/ingestion-reports");

    expect(
      resolveSafeNotificationRoute(
        { actionUrl: "/admin/import", payload: {} },
        "ORGANIZER",
      ),
    ).toBe("/organizer/ingestion-reports");

    expect(
      resolveSafeNotificationRoute(
        { actionUrl: "/admin/import", payload: {} },
        "STUDENT",
      ),
    ).toBeNull();
  });

  it("rejects cross-role routes and untrusted external origins", () => {
    expect(
      resolveSafeNotificationRoute(
        { actionUrl: "/organizer/workshops/abc-123", payload: {} },
        "STUDENT",
      ),
    ).toBeNull();

    expect(
      resolveSafeNotificationRoute(
        { actionUrl: "https://evil.example/workshops/test", payload: {} },
        "STUDENT",
      ),
    ).toBeNull();

    expect(
      resolveSafeNotificationRoute(
        { actionUrl: "javascript:alert(1)", payload: {} },
        "STUDENT",
      ),
    ).toBeNull();
  });
});
