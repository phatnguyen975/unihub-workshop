import { describe, expect, it } from "vitest";
import {
  appendUniqueWorkshops,
  buildStaffWorkshopDateBounds,
  isValidStaffWorkshopUuid,
  type StaffAssignedWorkshopItem,
} from "./staff";

function item(id: string): StaffAssignedWorkshopItem {
  return {
    id,
    title: `Workshop ${id}`,
    slug: `workshop-${id}`,
    description: null,
    coverImageUrl: null,
    location: "Room 101",
    startsAt: "2026-12-01T09:00:00Z",
    endsAt: "2026-12-01T11:00:00Z",
    timezone: "Asia/Ho_Chi_Minh",
    status: "PUBLISHED",
    organizationName: "CS Faculty",
    assignedAt: "2026-11-20T08:00:00Z",
  };
}

describe("staff workshop model helpers", () => {
  it("validates UUID strings", () => {
    expect(
      isValidStaffWorkshopUuid("b2a3f0b8-22f9-4b6a-9a54-1a8d8d1f20f4"),
    ).toBe(true);
    expect(isValidStaffWorkshopUuid("not-a-uuid")).toBe(false);
  });

  it("builds UTC date bounds and rejects reversed ranges", () => {
    expect(buildStaffWorkshopDateBounds("2026-12-01", "2026-12-05")).toEqual({
      valid: true,
      from: "2026-12-01T00:00:00Z",
      to: "2026-12-05T23:59:59Z",
    });
    expect(buildStaffWorkshopDateBounds("2026-12-10", "2026-12-05")).toEqual({
      valid: false,
    });
    expect(buildStaffWorkshopDateBounds("", "")).toEqual({
      valid: true,
      from: undefined,
      to: undefined,
    });
  });

  it("appends unique workshop items preserving order", () => {
    const merged = appendUniqueWorkshops(
      [item("1"), item("2")],
      [item("2"), item("3")],
    );
    expect(merged.map((w) => w.id)).toEqual(["1", "2", "3"]);
  });
});
