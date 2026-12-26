import type { AttendanceSummary } from "../model/attendanceMonitoringTypes";

export interface AttendanceSummaryService {
  getSummary(workshopId: string): Promise<AttendanceSummary>;
}
