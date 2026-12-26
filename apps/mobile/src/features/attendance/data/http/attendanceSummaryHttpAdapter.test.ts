import { ApiError, type HttpClient } from "@/shared/transport";
import { INVALID_SUMMARY_RESPONSE_ERROR } from "../../model/attendanceMonitoringErrorMapper";
import { createAttendanceSummaryHttpAdapter } from "./attendanceSummaryHttpAdapter";

describe("createAttendanceSummaryHttpAdapter", () => {
  const workshopId = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";

  it("fetches and parses valid summary payload including optional student", async () => {
    const request = jest.fn().mockResolvedValue({
      workshopId,
      capacity: 100,
      confirmedCount: 32,
      checkedInCount: 2,
      checkInPercentage: 6.25,
      recentScans: [
        {
          id: "c342b3a0-3510-4b19-9671-fdff8b653193",
          registrationId: "5adb6f71-8e23-4e63-8c46-c836f6c64881",
          checkedInAt: "2026-12-26T09:04:02Z",
          createdAt: "2026-12-26T09:08:00Z",
          student: {
            id: "11111111-1111-4111-8111-111111111111",
            fullName: "Nguyen Van A",
            studentNumber: "SE123456",
            email: "a@uni.edu",
          },
        },
        {
          id: "56f3c9d9-49f1-42c8-9aaa-13a6a7e0e8ee",
          registrationId: "7b86ced9-d9c6-4efc-a629-9583b439483d",
          checkedInAt: "2026-12-26T09:03:11Z",
          createdAt: "2026-12-26T09:09:00Z",
        },
      ],
    });
    const httpClient: HttpClient = { request };
    const adapter = createAttendanceSummaryHttpAdapter(httpClient);

    const result = await adapter.getSummary(workshopId);

    expect(request).toHaveBeenCalledWith(
      `/api/v1/workshops/${encodeURIComponent(workshopId)}/attendances/summary`,
      { method: "GET" },
    );
    expect(result.checkedInCount).toBe(2);
    expect(result.recentScans).toHaveLength(2);
    expect(result.recentScans[0]?.student?.fullName).toBe("Nguyen Van A");
    expect(result.recentScans[1]?.student).toBeUndefined();
  });

  it("accepts boundary percentages 0 and >100", async () => {
    const request = jest.fn().mockResolvedValue({
      workshopId,
      capacity: 10,
      confirmedCount: 2,
      checkedInCount: 3,
      checkInPercentage: 150,
      recentScans: [],
    });
    const adapter = createAttendanceSummaryHttpAdapter({ request });

    const result = await adapter.getSummary(workshopId);
    expect(result.checkInPercentage).toBe(150);
  });

  it("throws INVALID_SUMMARY_RESPONSE_ERROR on malformed payload", async () => {
    const request = jest.fn().mockResolvedValue({
      workshopId: "not-a-uuid",
      capacity: -1,
    });
    const adapter = createAttendanceSummaryHttpAdapter({ request });

    await expect(adapter.getSummary(workshopId)).rejects.toThrow(
      INVALID_SUMMARY_RESPONSE_ERROR,
    );
  });

  it("propagates ApiError unchanged", async () => {
    const apiError = new ApiError({
      status: 403,
      type: "urn:unihub:error:forbidden",
      title: "Forbidden",
      detail: "Not assigned",
    });
    const request = jest.fn().mockRejectedValue(apiError);
    const adapter = createAttendanceSummaryHttpAdapter({ request });

    await expect(adapter.getSummary(workshopId)).rejects.toBe(apiError);
  });
});
