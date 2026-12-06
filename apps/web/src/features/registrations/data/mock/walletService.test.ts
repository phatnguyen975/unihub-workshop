import { describe, expect, it } from "vitest";
import { OTHER_STUDENT_ID, STUDENT_ID, createWalletService } from "./index";

describe("mock wallet service", () => {
  it("returns only the authenticated student's registrations with cursor pages", async () => {
    const service = createWalletService("happy");
    const page1 = await service.listRegistrations({
      studentId: STUDENT_ID,
      tab: "upcoming",
      limit: 3,
    });
    expect(page1.kind).toBe("ok");
    if (page1.kind !== "ok") return;
    expect(page1.items).toHaveLength(3);
    expect(page1.nextCursor).toBe("3");
    expect(page1.totals).toEqual({ all: 7, upcoming: 5, past: 2 });

    const page2 = await service.listRegistrations({
      studentId: STUDENT_ID,
      tab: "upcoming",
      cursor: page1.nextCursor,
      limit: 3,
    });
    expect(page2.kind).toBe("ok");
    if (page2.kind !== "ok") return;
    expect(page2.items).toHaveLength(2);
    expect(page2.nextCursor).toBeNull();

    const other = await service.listRegistrations({
      studentId: OTHER_STUDENT_ID,
      tab: "upcoming",
    });
    expect(other.kind).toBe("ok");
    if (other.kind !== "ok") return;
    expect(other.totals).toEqual({ all: 1, upcoming: 1, past: 0 });
  });

  it("rejects malformed, unknown, and foreign ids with the same unavailable outcome", async () => {
    const service = createWalletService("happy");
    await expect(
      service.getRegistration(STUDENT_ID, "not-a-uuid"),
    ).resolves.toEqual({ kind: "unavailable" });
    await expect(
      service.getRegistration(
        STUDENT_ID,
        "0f1e2d3c-9999-4a1b-8c2d-000000000000",
      ),
    ).resolves.toEqual({ kind: "unavailable" });
    await expect(
      service.getRegistration(
        STUDENT_ID,
        "0f1e2d3c-2222-4a1b-8c2d-000000000099",
      ),
    ).resolves.toEqual({ kind: "unavailable" });
  });

  it("supports empty and failure scenarios", async () => {
    const service = createWalletService("empty-upcoming");
    const res = await service.listRegistrations({
      studentId: STUDENT_ID,
      tab: "upcoming",
    });
    expect(res.kind).toBe("ok");
    if (res.kind === "ok") {
      expect(res.totals).toEqual({ all: 2, upcoming: 0, past: 2 });
    }

    service.scenario("offline");
    await expect(
      service.listRegistrations({ studentId: STUDENT_ID, tab: "upcoming" }),
    ).resolves.toEqual({ kind: "offline" });

    service.scenario("session-expired");
    await expect(
      service.getRegistration(
        STUDENT_ID,
        "0f1e2d3c-1111-4a1b-8c2d-000000000001",
      ),
    ).resolves.toEqual({ kind: "session-expired" });
  });
});
