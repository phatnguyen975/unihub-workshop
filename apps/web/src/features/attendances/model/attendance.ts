export type AttendanceStreamState =
  | "connecting"
  | "live"
  | "reconnecting"
  | "manual";

export interface AttendanceStudentSummary {
  id: string;
  fullName: string;
  studentNumber: string;
  email: string;
}

export interface AttendanceRecentScan {
  id: string;
  registrationId: string;
  checkedInAt: string;
  createdAt: string;
  student: AttendanceStudentSummary | null;
}

export interface AttendanceSummary {
  workshopId: string;
  capacity: number;
  confirmedCount: number;
  checkedInCount: number;
  checkInPercentage: number;
  recentScans: AttendanceRecentScan[];
}

export interface AttendanceUpdatedEvent {
  workshopId: string;
  checkedInCount: number;
  capacity: number;
  lastSyncedAt: string;
}

export interface LiveAttendanceState {
  checkedInCount: number;
  capacity: number;
  lastSyncedAt: string;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidAttendanceUuid(value: string): boolean {
  return UUID_PATTERN.test(value.trim());
}

/**
 * Returns the check-in count to display prominently without letting a lagging
 * Replica baseline silently downgrade a fresher Primary `attendance.updated` count.
 */
export function resolveDisplayedCheckedInCount(
  summary: AttendanceSummary,
  live: LiveAttendanceState | null,
): { count: number; isSyncing: boolean } {
  if (!live) {
    return { count: summary.checkedInCount, isSyncing: false };
  }
  if (live.checkedInCount > summary.checkedInCount) {
    return { count: live.checkedInCount, isSyncing: true };
  }
  return { count: summary.checkedInCount, isSyncing: false };
}

/**
 * Returns true when persisted valid check-ins exceed currently confirmed registrations.
 */
export function isCheckInOverConfirmed(summary: AttendanceSummary): boolean {
  return summary.checkedInCount > summary.confirmedCount;
}

/**
 * Formats a registration ID for compact fallback display when student metadata is absent.
 */
export function shortRegistrationId(id: string): string {
  const trimmed = id.trim();
  if (trimmed.length <= 13) return trimmed;
  return `${trimmed.slice(0, 8)}…${trimmed.slice(-4)}`;
}
