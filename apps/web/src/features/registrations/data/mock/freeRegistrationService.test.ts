import { describe, expect, it } from "vitest";
import { createIdempotencyKey } from "../../model/freeRegistration";
import { STUDENT_ID, OTHER_STUDENT_ID } from "./fixtures";
import { createWalletService } from "./walletService";

const baseInput = () => ({
  studentId: STUDENT_ID,
  workshopId: "ws-new-free-workshop",
  workshopSlug: "new-free-workshop",
  workshopTitle: "New Free Workshop",
  startsAt: "2026-12-20T02:00:00Z",
  endsAt: "2026-12-20T05:00:00Z",
  timezone: "Asia/Ho_Chi_Minh",
  location: "Room A101",
  price: 0,
  seats: 10,
  idempotencyKey: createIdempotencyKey(),
});

describe("free registration mock service", () => {
  it("confirms free registration, persists to wallet, and replays idempotently", async () => {
    const service = createWalletService("happy");
    const input = baseInput();

    const first = await service.registerFreeWorkshop(input);
    expect(first.kind).toBe("confirmed");
    if (first.kind !== "confirmed") return;

    expect(first.registration.status).toBe("CONFIRMED");
    expect(first.registration.ticket).not.toBeNull();
    expect(first.advisorySeatsRemaining).toBe(9);

    const replay = await service.registerFreeWorkshop(input);
    expect(replay).toEqual(first);

    const found = await service.findActiveRegistrationForWorkshop(
      STUDENT_ID,
      "ws-new-free-workshop",
    );
    expect(found?.id).toBe(first.registration.id);

    const otherStudent = await service.findActiveRegistrationForWorkshop(
      OTHER_STUDENT_ID,
      "ws-new-free-workshop",
    );
    expect(otherStudent).toBeNull();
  });

  it("rejects paid workshops, full workshops, and duplicate active registrations", async () => {
    const service = createWalletService("happy");

    const paid = await service.registerFreeWorkshop({
      ...baseInput(),
      price: 150000,
    });
    expect(paid).toEqual({ kind: "not-eligible", reason: "paid-workshop" });

    const full = await service.registerFreeWorkshop({
      ...baseInput(),
      seats: 0,
    });
    expect(full).toEqual({ kind: "capacity-full" });

    const duplicate = await service.registerFreeWorkshop({
      ...baseInput(),
      workshopId: "ws-design-sprint",
      workshopSlug: "design-sprint",
    });
    expect(duplicate.kind).toBe("already-registered");
  });

  it("returns deterministic error scenarios", async () => {
    const scenarios = [
      ["capacity-full", "capacity-full"],
      ["schedule-overlap", "schedule-overlap"],
      ["rate-limited", "rate-limited"],
      ["unavailable", "unavailable"],
      ["offline", "offline"],
      ["session-expired", "session-expired"],
    ] as const;

    for (const [scenario, expectedKind] of scenarios) {
      const service = createWalletService(scenario);
      const result = await service.registerFreeWorkshop(baseInput());
      expect(result.kind).toBe(expectedKind);
    }
  });
});
