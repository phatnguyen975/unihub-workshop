import { describe, expect, it } from "vitest";
import { parseAttendanceUpdatedFrame } from "./attendanceSse";

const WORKSHOP_ID = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";

describe("parseAttendanceUpdatedFrame", () => {
  it("parses valid matching attendance.updated frames", () => {
    const raw = [
      "id: evt-1",
      "event: attendance.updated",
      `data: {"eventType":"attendance.updated","payload":{"workshopId":"${WORKSHOP_ID}","checkedInCount":12,"capacity":100,"lastSyncedAt":"2026-12-24T09:00:00Z"}}`,
    ].join("\n");

    expect(parseAttendanceUpdatedFrame(raw, WORKSHOP_ID)).toEqual({
      workshopId: WORKSHOP_ID,
      checkedInCount: 12,
      capacity: 100,
      lastSyncedAt: "2026-12-24T09:00:00Z",
    });
  });

  it("ignores heartbeats, malformed JSON, other events, and other workshops", () => {
    expect(parseAttendanceUpdatedFrame(": heartbeat", WORKSHOP_ID)).toBeNull();
    expect(
      parseAttendanceUpdatedFrame("data: {broken json", WORKSHOP_ID),
    ).toBeNull();
    expect(
      parseAttendanceUpdatedFrame(
        `event: registration.updated\ndata: {"eventType":"registration.updated","payload":{"workshopId":"${WORKSHOP_ID}","checkedInCount":12,"capacity":100,"lastSyncedAt":"2026-12-24T09:00:00Z"}}`,
        WORKSHOP_ID,
      ),
    ).toBeNull();
    expect(
      parseAttendanceUpdatedFrame(
        `event: attendance.updated\ndata: {"eventType":"attendance.updated","payload":{"workshopId":"00000000-0000-0000-0000-000000000001","checkedInCount":12,"capacity":100,"lastSyncedAt":"2026-12-24T09:00:00Z"}}`,
        WORKSHOP_ID,
      ),
    ).toBeNull();
  });
});
