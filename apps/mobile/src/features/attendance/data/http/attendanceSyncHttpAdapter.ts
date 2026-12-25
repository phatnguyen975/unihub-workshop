import { z } from "zod";
import type { HttpClient } from "@/shared/transport";
import { INVALID_SYNC_RESPONSE_ERROR } from "../../model/attendanceSyncErrorMapper";
import type { AttendanceSyncOutcome } from "../../model/attendanceSyncTypes";
import type { AttendanceSyncService } from "../../services/attendanceSyncService";

const syncOutcomeSchema = z.object({
  syncId: z.string().uuid(),
  status: z.enum(["SUCCESS", "ALREADY_USED", "INVALID_TICKET"]),
});

const syncOutcomesSchema = z.array(syncOutcomeSchema);

export function createAttendanceSyncHttpAdapter(
  httpClient: HttpClient,
): AttendanceSyncService {
  return {
    async syncBatch(request): Promise<AttendanceSyncOutcome[]> {
      const body = request.deviceId
        ? { deviceId: request.deviceId, entries: request.entries }
        : { entries: request.entries };

      const data = await httpClient.request<unknown>(
        `/api/v1/workshops/${encodeURIComponent(request.workshopId)}/attendances/sync`,
        {
          method: "POST",
          headers: {
            "Idempotency-Key": request.idempotencyKey,
          },
          body,
        },
      );

      const parsed = syncOutcomesSchema.safeParse(data);
      if (!parsed.success || parsed.data.length !== request.entries.length) {
        throw new Error(INVALID_SYNC_RESPONSE_ERROR);
      }

      return parsed.data;
    },
  };
}
