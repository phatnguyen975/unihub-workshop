import { describe, expect, it } from "vitest";
import {
  applyRegistrationUpdatedEvent,
  isValidRosterUuid,
  mergeRosterItems,
  type AttendeeRosterItem,
} from "./roster";

const WORKSHOP_ID = "3fa85f64-5717-4562-b3fc-2c963f66afa6";

function makeItem(id: string): AttendeeRosterItem {
  return {
    id,
    student: {
      id: `s-${id}`,
      fullName: `Student ${id}`,
      studentNumber: "23123456",
      email: "23123456@student.hcmus.edu.vn",
    },
    status: "CONFIRMED",
    price: 0,
    currency: "USD",
    registeredAt: "2026-10-15T09:00:00Z",
  };
}

describe("roster model helpers", () => {
  it("validates UUID strings", () => {
    expect(isValidRosterUuid(WORKSHOP_ID)).toBe(true);
    expect(isValidRosterUuid("  " + WORKSHOP_ID + "  ")).toBe(true);
    expect(isValidRosterUuid("not-a-uuid")).toBe(false);
    expect(isValidRosterUuid("")).toBe(false);
  });

  it("computes summary occupancy from registration.updated event", () => {
    const summary = applyRegistrationUpdatedEvent({
      workshopId: WORKSHOP_ID,
      capacity: 120,
      confirmedCount: 30,
      pendingCount: 5,
      availableSeats: 85,
      lastUpdatedAt: "2026-12-24T05:00:00Z",
    });

    expect(summary.occupancyPercentage).toBe(25);
    expect(summary.availableSeats).toBe(85);
    expect(summary.confirmedCount).toBe(30);
    expect(summary.pendingCount).toBe(5);
  });

  it("returns 0 occupancy when capacity is 0 and clamps negative seats", () => {
    const summary = applyRegistrationUpdatedEvent({
      workshopId: WORKSHOP_ID,
      capacity: 0,
      confirmedCount: 0,
      pendingCount: 0,
      availableSeats: -2,
      lastUpdatedAt: "2026-12-24T05:00:00Z",
    });

    expect(summary.occupancyPercentage).toBe(0);
    expect(summary.availableSeats).toBe(0);
  });

  it("merges paginated roster items while deduplicating by id", () => {
    const merged = mergeRosterItems(
      [makeItem("1"), makeItem("2")],
      [makeItem("2"), makeItem("3")],
    );

    expect(merged.map((i) => i.id)).toEqual(["1", "2", "3"]);
  });
});
