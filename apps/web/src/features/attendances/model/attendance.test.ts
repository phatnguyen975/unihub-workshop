import { describe, expect, it } from "vitest";
import {
  isCheckInOverConfirmed,
  isValidAttendanceUuid,
  resolveDisplayedCheckedInCount,
  shortRegistrationId,
  type AttendanceSummary,
} from "./attendance";

const baseSummary: AttendanceSummary = {
  workshopId: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  capacity: 100,
  confirmedCount: 40,
  checkedInCount: 10,
  checkInPercentage: 25,
  recentScans: [],
};

describe("attendance model helpers", () => {
  it("validates UUID strings", () => {
    expect(isValidAttendanceUuid(baseSummary.workshopId)).toBe(true);
    expect(isValidAttendanceUuid("not-a-uuid")).toBe(false);
  });

  it("keeps higher live checkedInCount when replica summary lags", () => {
    expect(resolveDisplayedCheckedInCount(baseSummary, null)).toEqual({
      count: 10,
      isSyncing: false,
    });
    expect(
      resolveDisplayedCheckedInCount(baseSummary, {
        checkedInCount: 14,
        capacity: 100,
        lastSyncedAt: "2026-12-24T09:05:00Z",
      }),
    ).toEqual({
      count: 14,
      isSyncing: true,
    });
    expect(
      resolveDisplayedCheckedInCount(
        { ...baseSummary, checkedInCount: 14 },
        {
          checkedInCount: 14,
          capacity: 100,
          lastSyncedAt: "2026-12-24T09:05:00Z",
        },
      ),
    ).toEqual({
      count: 14,
      isSyncing: false,
    });
  });

  it("detects checkedInCount exceeding confirmedCount", () => {
    expect(isCheckInOverConfirmed(baseSummary)).toBe(false);
    expect(
      isCheckInOverConfirmed({
        ...baseSummary,
        confirmedCount: 2,
        checkedInCount: 3,
        checkInPercentage: 150,
      }),
    ).toBe(true);
  });

  it("formats long registration IDs compactly", () => {
    expect(shortRegistrationId("5adb6f71-8e23-4e63-8c46-c836f6c64881")).toBe(
      "5adb6f71…4881",
    );
    expect(shortRegistrationId("short-id")).toBe("short-id");
  });
});
