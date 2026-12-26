export interface RecentScanStudent {
  readonly id: string;
  readonly fullName: string;
  readonly studentNumber?: string;
  readonly email?: string;
}

export interface RecentScan {
  readonly id: string;
  readonly registrationId: string;
  readonly checkedInAt: string;
  readonly createdAt: string;
  readonly student?: RecentScanStudent;
}

export interface AttendanceSummary {
  readonly workshopId: string;
  readonly capacity: number;
  readonly confirmedCount: number;
  readonly checkedInCount: number;
  readonly checkInPercentage: number;
  readonly recentScans: readonly RecentScan[];
}

export interface CachedAttendanceSummary {
  readonly summary: AttendanceSummary;
  readonly fetchedAt: string;
}

export interface AttendanceUpdatedEvent {
  readonly workshopId: string;
  readonly checkedInCount: number;
  readonly capacity: number;
  readonly lastSyncedAt: string;
}

export type MonitoringConnectionState =
  "idle" | "connecting" | "connected" | "reconnecting" | "offline" | "error";

export interface AttendanceDisplayMetrics {
  readonly checkedInCount: number;
  readonly capacity: number;
  readonly confirmedCount: number | null;
  readonly checkInPercentage: number | null;
  readonly isLiveOverride: boolean;
  readonly lastSyncedAt: string | null;
}
