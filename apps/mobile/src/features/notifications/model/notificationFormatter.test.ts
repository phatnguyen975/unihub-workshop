import { translate } from "@/shared/i18n";
import {
  formatNotificationContent,
  formatNotificationTimestamp,
  resolveNotificationWorkshopId,
} from "./notificationFormatter";
import type { NotificationItem } from "./notificationTypes";

const WORKSHOP_UUID = "8e4b9b3b-9c1a-4a8d-9f6b-3c8b7f9f2c10";

function makeItem(overrides: Partial<NotificationItem> = {}): NotificationItem {
  return {
    id: "e4b1c2d3-1111-4aaa-8bbb-000000000001",
    eventKey: "WORKSHOP_RESCHEDULED",
    payload: {
      workshopId: WORKSHOP_UUID,
      workshopTitle: "Career Sprint 101",
      location: "Hall A",
      reason: "Speaker schedule adjustment",
    },
    isRead: false,
    actionUrl: `https://unihub.edu.vn/workshops/${WORKSHOP_UUID}`,
    createdAt: "2026-10-08T10:00:00Z",
    ...overrides,
  };
}

describe("resolveNotificationWorkshopId", () => {
  it("prefers valid UUID from payload.workshopId", () => {
    const item = makeItem({
      actionUrl:
        "https://unihub.edu.vn/workshops/11111111-1111-4111-8111-111111111111",
    });
    expect(resolveNotificationWorkshopId(item)).toBe(WORKSHOP_UUID);
  });

  it("falls back to extracting UUID from actionUrl when payload.workshopId is missing", () => {
    const item = makeItem({
      payload: { workshopTitle: "Career Sprint 101" },
      actionUrl: `https://unihub.edu.vn/workshops/${WORKSHOP_UUID}?tab=overview`,
    });
    expect(resolveNotificationWorkshopId(item)).toBe(WORKSHOP_UUID);
  });

  it("returns null for non-UUID slug URLs or missing links", () => {
    const slugItem = makeItem({
      payload: {},
      actionUrl: "https://unihub.edu.vn/workshops/career-sprint-101",
    });
    const noLinkItem = makeItem({
      eventKey: "USER_STATUS_CHANGED",
      payload: { reason: "Verified" },
      actionUrl: undefined,
    });
    expect(resolveNotificationWorkshopId(slugItem)).toBeNull();
    expect(resolveNotificationWorkshopId(noLinkItem)).toBeNull();
  });

  it("ignores malformed payload.workshopId and falls back to valid actionUrl", () => {
    const item = makeItem({
      payload: { workshopId: "not-a-uuid" },
      actionUrl: `/workshops/${WORKSHOP_UUID}`,
    });
    expect(resolveNotificationWorkshopId(item)).toBe(WORKSHOP_UUID);
  });
});

describe("formatNotificationContent", () => {
  const tEn = (key: Parameters<typeof translate>[1]) => translate("en", key);
  const tVi = (key: Parameters<typeof translate>[1]) => translate("vi", key);

  it("formats STAFF_ASSIGNED_TO_WORKSHOP in EN and VI", () => {
    const item = makeItem({
      eventKey: "STAFF_ASSIGNED_TO_WORKSHOP",
      payload: {
        workshopId: WORKSHOP_UUID,
        workshopTitle: "Cloud Architecture",
        location: "Room B201",
      },
    });
    const enContent = formatNotificationContent(item, tEn);
    expect(enContent.title).toBe("Assigned to workshop");
    expect(enContent.body).toContain("Cloud Architecture");
    expect(enContent.body).toContain("Room B201");

    const viContent = formatNotificationContent(item, tVi);
    expect(viContent.title).toBe("Được phân công workshop");
    expect(viContent.body).toContain("Cloud Architecture");
  });

  it("formats WORKSHOP_RESCHEDULED and includes reason when present", () => {
    const content = formatNotificationContent(makeItem(), tEn);
    expect(content.title).toBe("Workshop rescheduled");
    expect(content.body).toContain("Career Sprint 101");
    expect(content.body).toContain("Speaker schedule adjustment");
  });

  it("formats WORKSHOP_CANCELLED with optional reason", () => {
    const item = makeItem({
      eventKey: "WORKSHOP_CANCELLED",
      payload: {
        workshopId: WORKSHOP_UUID,
        workshopTitle: "Design Systems",
        reason: "Venue maintenance",
      },
    });
    const content = formatNotificationContent(item, tEn);
    expect(content.title).toBe("Workshop cancelled");
    expect(content.body).toContain("Design Systems");
    expect(content.body).toContain("Venue maintenance");
  });

  it("formats USER_STATUS_CHANGED without leaking raw JSON or idempotencyKey", () => {
    const item = makeItem({
      eventKey: "USER_STATUS_CHANGED",
      payload: {
        reason: "Profile identity verified",
        idempotencyKey: "secret-internal-key",
      },
      actionUrl: undefined,
    });
    const content = formatNotificationContent(item, tEn);
    expect(content.title).toBe("Account update");
    expect(content.body).toContain("Profile identity verified");
    expect(content.body).not.toContain("idempotencyKey");
    expect(content.body).not.toContain("secret-internal-key");
  });

  it("falls back safely for unknown eventKey values", () => {
    const item = makeItem({
      eventKey: "CUSTOM_NEW_EVENT",
      payload: {
        workshopTitle: "AI Safety Talk",
        idempotencyKey: "should-never-appear",
      },
      actionUrl: undefined,
    });
    const content = formatNotificationContent(item, tEn);
    expect(content.title).toBe("Workshop notification");
    expect(content.body).toBe("AI Safety Talk");
    expect(content.body).not.toContain("should-never-appear");
  });

  it("uses generic fallback body when unknown event has no workshopTitle or reason", () => {
    const item = makeItem({
      eventKey: "UNKNOWN_SOMETHING",
      payload: { internalFlag: true },
      actionUrl: undefined,
    });
    const content = formatNotificationContent(item, tEn);
    expect(content.title).toBe("Workshop notification");
    expect(content.body).toBe("Open notifications to view the latest update.");
  });
});

describe("formatNotificationTimestamp", () => {
  it("formats valid ISO timestamps and returns raw string for invalid input", () => {
    expect(formatNotificationTimestamp("2026-10-08T10:00:00Z", "en")).toMatch(
      /2026|Oct|10/,
    );
    expect(formatNotificationTimestamp("not-a-date", "en")).toBe("not-a-date");
  });
});
