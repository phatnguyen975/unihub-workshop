import { z } from "zod";
import type { HttpClient } from "@/shared/transport";
import { INVALID_SUMMARY_RESPONSE_ERROR } from "../../model/attendanceMonitoringErrorMapper";
import type { AttendanceSummary } from "../../model/attendanceMonitoringTypes";
import type { AttendanceSummaryService } from "../../services/attendanceSummaryService";

const recentScanStudentSchema = z.object({
  id: z.string().uuid(),
  fullName: z.string(),
  studentNumber: z.string().optional(),
  email: z.string().optional(),
});

const recentScanSchema = z.object({
  id: z.string().uuid(),
  registrationId: z.string().uuid(),
  checkedInAt: z.string(),
  createdAt: z.string(),
  student: recentScanStudentSchema.optional(),
});

const attendanceSummarySchema = z.object({
  workshopId: z.string().uuid(),
  capacity: z.number().int().nonnegative(),
  confirmedCount: z.number().int().nonnegative(),
  checkedInCount: z.number().int().nonnegative(),
  checkInPercentage: z.number().nonnegative(),
  recentScans: z.array(recentScanSchema).max(10),
});

export function createAttendanceSummaryHttpAdapter(
  httpClient: HttpClient,
): AttendanceSummaryService {
  return {
    async getSummary(workshopId: string): Promise<AttendanceSummary> {
      const data = await httpClient.request<unknown>(
        `/api/v1/workshops/${encodeURIComponent(workshopId)}/attendances/summary`,
        {
          method: "GET",
        },
      );

      const parsed = attendanceSummarySchema.safeParse(data);
      if (!parsed.success) {
        throw new Error(INVALID_SUMMARY_RESPONSE_ERROR);
      }

      return parsed.data;
    },
  };
}
