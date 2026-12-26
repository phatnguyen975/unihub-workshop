import type {
  AttendanceDisplayMetrics,
  AttendanceSummary,
  AttendanceUpdatedEvent,
} from "./attendanceMonitoringTypes";

export function resolveAttendanceDisplayMetrics(
  summary: AttendanceSummary | null,
  summaryFetchedAt: string | null,
  liveEvent: AttendanceUpdatedEvent | null,
): AttendanceDisplayMetrics | null {
  if (!summary && !liveEvent) {
    return null;
  }

  if (!summary && liveEvent) {
    return {
      checkedInCount: liveEvent.checkedInCount,
      capacity: liveEvent.capacity,
      confirmedCount: null,
      checkInPercentage: null,
      isLiveOverride: true,
      lastSyncedAt: liveEvent.lastSyncedAt,
    };
  }

  const baseline = summary as AttendanceSummary;
  if (liveEvent && liveEvent.checkedInCount > baseline.checkedInCount) {
    return {
      checkedInCount: liveEvent.checkedInCount,
      capacity: liveEvent.capacity,
      confirmedCount: baseline.confirmedCount,
      checkInPercentage: baseline.checkInPercentage,
      isLiveOverride: true,
      lastSyncedAt: liveEvent.lastSyncedAt,
    };
  }

  return {
    checkedInCount: baseline.checkedInCount,
    capacity: baseline.capacity,
    confirmedCount: baseline.confirmedCount,
    checkInPercentage: baseline.checkInPercentage,
    isLiveOverride: false,
    lastSyncedAt: summaryFetchedAt,
  };
}
