import { resolveAttendanceDisplayMetrics } from "./attendanceDisplayState";
import type {
  AttendanceSummary,
  AttendanceUpdatedEvent,
} from "./attendanceMonitoringTypes";

const baseSummary: AttendanceSummary = {
  workshopId: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  capacity: 100,
  confirmedCount: 32,
  checkedInCount: 10,
  checkInPercentage: 31.25,
  recentScans: [],
};

describe("resolveAttendanceDisplayMetrics", () => {
  it("returns null when neither summary nor live event exists", () => {
    expect(resolveAttendanceDisplayMetrics(null, null, null)).toBeNull();
  });

  it("uses summary baseline when no live event exists", () => {
    const result = resolveAttendanceDisplayMetrics(
      baseSummary,
      "2026-12-26T08:00:00Z",
      null,
    );

    expect(result).toEqual({
      checkedInCount: 10,
      capacity: 100,
      confirmedCount: 32,
      checkInPercentage: 31.25,
      isLiveOverride: false,
      lastSyncedAt: "2026-12-26T08:00:00Z",
    });
  });

  it("overrides checkedInCount with higher live event count while keeping replica confirmedCount and percentage", () => {
    const liveEvent: AttendanceUpdatedEvent = {
      workshopId: baseSummary.workshopId,
      checkedInCount: 14,
      capacity: 120,
      lastSyncedAt: "2026-12-26T08:05:00Z",
    };

    const result = resolveAttendanceDisplayMetrics(
      baseSummary,
      "2026-12-26T08:00:00Z",
      liveEvent,
    );

    expect(result).toEqual({
      checkedInCount: 14,
      capacity: 120,
      confirmedCount: 32,
      checkInPercentage: 31.25,
      isLiveOverride: true,
      lastSyncedAt: "2026-12-26T08:05:00Z",
    });
  });

  it("does not override when live event count is less than or equal to summary count", () => {
    const laggingEvent: AttendanceUpdatedEvent = {
      workshopId: baseSummary.workshopId,
      checkedInCount: 10,
      capacity: 100,
      lastSyncedAt: "2026-12-26T08:01:00Z",
    };

    const result = resolveAttendanceDisplayMetrics(
      baseSummary,
      "2026-12-26T08:02:00Z",
      laggingEvent,
    );

    expect(result?.checkedInCount).toBe(10);
    expect(result?.isLiveOverride).toBe(false);
    expect(result?.lastSyncedAt).toBe("2026-12-26T08:02:00Z");
  });

  it("preserves zero denominator and over-100 percentage without clamping", () => {
    const zeroConfirmed: AttendanceSummary = {
      ...baseSummary,
      confirmedCount: 0,
      checkedInCount: 1,
      checkInPercentage: 0,
    };
    const overHundred: AttendanceSummary = {
      ...baseSummary,
      confirmedCount: 2,
      checkedInCount: 3,
      checkInPercentage: 150,
    };

    expect(
      resolveAttendanceDisplayMetrics(
        zeroConfirmed,
        "2026-12-26T08:00:00Z",
        null,
      )?.checkInPercentage,
    ).toBe(0);
    expect(
      resolveAttendanceDisplayMetrics(overHundred, "2026-12-26T08:00:00Z", null)
        ?.checkInPercentage,
    ).toBe(150);
  });

  it("renders live event counts when baseline summary is not yet available", () => {
    const liveEvent: AttendanceUpdatedEvent = {
      workshopId: baseSummary.workshopId,
      checkedInCount: 5,
      capacity: 80,
      lastSyncedAt: "2026-12-26T08:05:00Z",
    };

    expect(resolveAttendanceDisplayMetrics(null, null, liveEvent)).toEqual({
      checkedInCount: 5,
      capacity: 80,
      confirmedCount: null,
      checkInPercentage: null,
      isLiveOverride: true,
      lastSyncedAt: "2026-12-26T08:05:00Z",
    });
  });
});
