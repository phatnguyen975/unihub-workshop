import { describe, expect, it } from "vitest";
import { OTHER_STUDENT_ID, STUDENT_ID, createWalletService } from "./index";
import type { PaidReservationInput } from "../../model/paidRegistration";
import { SEED_CONFIRMED_ID, SEED_PENDING_ID } from "./fixtures";

const paidInput = (
  overrides: Partial<PaidReservationInput> = {},
): PaidReservationInput => ({
  studentId: STUDENT_ID,
  workshopId: "ws-ai-lab",
  workshopSlug: "ai-lab",
  workshopTitle: "Applied AI Lab",
  startsAt: "2026-12-20T05:00:00Z",
  endsAt: "2026-12-20T07:00:00Z",
  timezone: "Asia/Ho_Chi_Minh",
  location: "B204",
  price: 120000,
  currency: "VND",
  seats: 12,
  idempotencyKey: "00000000-0000-4000-8000-000000000001",
  ...overrides,
});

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

describe("paid registration mock service", () => {
  it("reserves, confirms, issues a ticket, updates the wallet, and replays idempotently", async () => {
    const service = createWalletService("paid-happy");
    const input = paidInput();

    const first = await service.reservePaidWorkshop(input);
    expect(first.kind).toBe("reserved");
    if (first.kind !== "reserved") return;
    expect(first.reservation.status).toBe("PENDING");
    expect(first.reservation.priceAtRegistration).toBe(120000);
    expect(first.reservation.currency).toBe("VND");
    expect(first.reservation.paymentHandle).toMatch(/^mock-payment-handle-/);

    const replay = await service.reservePaidWorkshop(input);
    expect(replay).toEqual(first);

    const registrationId = first.reservation.registrationId;
    const pending = await service.getRegistration(STUDENT_ID, registrationId);
    expect(pending.kind).toBe("ok");
    if (pending.kind !== "ok") return;
    expect(pending.detail.status).toBe("PENDING");
    expect(pending.detail.ticket).toBeNull();
    expect(pending.detail.priceAtRegistration).toBe(120000);
    expect(JSON.stringify(pending.detail)).not.toContain("paymentHandle");

    const paid = await service.payReservation({
      studentId: STUDENT_ID,
      registrationId,
      amount: 120000,
      currency: "VND",
    });
    expect(paid.kind).toBe("confirmed");
    if (paid.kind !== "confirmed") return;
    expect(paid.registration.status).toBe("CONFIRMED");
    expect(paid.registration.ticket).not.toBeNull();
    expect(paid.advisorySeatsRemaining).toBe(11);

    await expect(
      service.payReservation({
        studentId: STUDENT_ID,
        registrationId,
        amount: 120000,
        currency: "VND",
      }),
    ).resolves.toEqual(paid);

    const active = await service.findActiveRegistrationForWorkshop(
      STUDENT_ID,
      "ws-ai-lab",
    );
    expect(active?.id).toBe(registrationId);
    expect(active?.status).toBe("CONFIRMED");

    const wallet = await service.listRegistrations({
      studentId: STUDENT_ID,
      tab: "upcoming",
      limit: 20,
    });
    expect(wallet.kind).toBe("ok");
    if (wallet.kind === "ok") {
      expect(wallet.items.some((item) => item.id === registrationId)).toBe(
        true,
      );
    }
  });

  it("fails payment without issuing a ticket or keeping an active registration", async () => {
    const service = createWalletService("payment-failed");
    const reserved = await service.reservePaidWorkshop(paidInput());
    expect(reserved.kind).toBe("reserved");
    if (reserved.kind !== "reserved") return;
    const registrationId = reserved.reservation.registrationId;

    await expect(
      service.payReservation({
        studentId: STUDENT_ID,
        registrationId,
        amount: 120000,
        currency: "VND",
      }),
    ).resolves.toEqual({ kind: "failed" });

    const detail = await service.getRegistration(STUDENT_ID, registrationId);
    expect(detail.kind).toBe("ok");
    if (detail.kind !== "ok") return;
    expect(detail.detail.status).toBe("FAILED");
    expect(detail.detail.ticket).toBeNull();
    await expect(
      service.findActiveRegistrationForWorkshop(STUDENT_ID, "ai-lab"),
    ).resolves.toBeNull();
  });

  it("keeps the waiting state for pending payments and confirms only on a status check", async () => {
    const service = createWalletService("payment-pending");
    const reserved = await service.reservePaidWorkshop(paidInput());
    if (reserved.kind !== "reserved") throw new Error("reservation failed");
    const id = reserved.reservation.registrationId;

    await expect(
      service.payReservation({
        studentId: STUDENT_ID,
        registrationId: id,
        amount: 120000,
        currency: "VND",
      }),
    ).resolves.toEqual({ kind: "pending" });

    for (let index = 0; index < 2; index += 1) {
      const status = await service.getRegistration(STUDENT_ID, id);
      expect(status.kind).toBe("ok");
      if (status.kind === "ok") {
        expect(status.detail.status).toBe("PENDING");
        expect(status.detail.ticket).toBeNull();
      }
    }

    const transition = createWalletService("payment-pending-then-confirmed");
    const reserved2 = await transition.reservePaidWorkshop(
      paidInput({ idempotencyKey: "00000000-0000-4000-8000-000000000002" }),
    );
    if (reserved2.kind !== "reserved") throw new Error("reservation failed");
    const id2 = reserved2.reservation.registrationId;
    await transition.payReservation({
      studentId: STUDENT_ID,
      registrationId: id2,
      amount: 120000,
      currency: "VND",
    });

    const checked = await transition.getRegistration(STUDENT_ID, id2);
    expect(checked.kind).toBe("ok");
    if (checked.kind === "ok") {
      expect(checked.detail.status).toBe("CONFIRMED");
      expect(checked.detail.ticket).not.toBeNull();
    }
  });

  it("reports an expiry for timed-out payments without a ticket", async () => {
    const service = createWalletService("payment-timeout");
    const reserved = await service.reservePaidWorkshop(paidInput());
    if (reserved.kind !== "reserved") throw new Error("reservation failed");
    const id = reserved.reservation.registrationId;

    await expect(
      service.payReservation({
        studentId: STUDENT_ID,
        registrationId: id,
        amount: 120000,
        currency: "VND",
      }),
    ).resolves.toEqual({ kind: "timed-out" });

    const status = await service.getRegistration(STUDENT_ID, id);
    expect(status.kind).toBe("ok");
    if (status.kind === "ok") {
      expect(status.detail.status).toBe("FAILED");
      expect(status.detail.ticket).toBeNull();
    }
  });

  it("returns deterministic reservation conflicts and eligibility errors", async () => {
    const capacity = createWalletService("capacity-full");
    await expect(capacity.reservePaidWorkshop(paidInput())).resolves.toEqual({
      kind: "capacity-full",
    });

    const overlap = createWalletService("schedule-overlap");
    await expect(overlap.reservePaidWorkshop(paidInput())).resolves.toEqual({
      kind: "schedule-overlap",
      conflictingTitle: "Cloud Security & Zero-Trust Architecture Lab",
    });

    const free = createWalletService("paid-happy");
    await expect(
      free.reservePaidWorkshop(
        paidInput({ workshopSlug: "design-sprint", price: 0 }),
      ),
    ).resolves.toEqual({ kind: "not-eligible", reason: "free-workshop" });
  });

  it("retries transient reservation failures with the same key only", async () => {
    for (const scenario of [
      "in-flight",
      "rate-limited",
      "unavailable",
      "offline",
    ]) {
      const service = createWalletService(scenario);
      const input = paidInput();
      const first = await service.reservePaidWorkshop(input);
      expect(first.kind).toBe(scenario);
      if (scenario === "in-flight" && first.kind === "in-flight") {
        expect(first.retryAfterSeconds).toBe(2);
      }
      if (scenario === "rate-limited" && first.kind === "rate-limited") {
        expect(first.retryAfterSeconds).toBe(10);
      }

      const retried = await service.reservePaidWorkshop(input);
      expect(retried.kind).toBe("reserved");

      const freshKey = await service.reservePaidWorkshop(
        paidInput({ idempotencyKey: "00000000-0000-4000-8000-000000000099" }),
      );
      expect(freshKey.kind).toBe(scenario);
    }
  });

  it("reports already-registered with an existing confirmed ticket", async () => {
    const service = createWalletService("already-registered");
    const result = await service.reservePaidWorkshop(paidInput());
    expect(result.kind).toBe("already-registered");
    if (result.kind !== "already-registered") return;
    expect(result.registrationStatus).toBe("CONFIRMED");
    expect(result.existingRegistrationId).toMatch(/^0f1e2d3c-9999-4a1b-8c2d-/);

    const ticket = await service.getRegistration(
      STUDENT_ID,
      result.existingRegistrationId,
    );
    expect(ticket.kind).toBe("ok");
    if (ticket.kind === "ok") {
      expect(ticket.detail.ticket).not.toBeNull();
    }
  });

  it("keeps paid registrations isolated per student and handles sessions", async () => {
    const service = createWalletService("paid-happy");
    const reserved = await service.reservePaidWorkshop(paidInput());
    if (reserved.kind !== "reserved") throw new Error("reservation failed");
    const id = reserved.reservation.registrationId;

    await expect(
      service.payReservation({
        studentId: OTHER_STUDENT_ID,
        registrationId: id,
        amount: 120000,
        currency: "VND",
      }),
    ).resolves.toEqual({ kind: "unavailable" });
    await expect(
      service.getRegistration(OTHER_STUDENT_ID, id),
    ).resolves.toEqual({ kind: "unavailable" });

    const expired = createWalletService("session-expired");
    await expect(expired.reservePaidWorkshop(paidInput())).resolves.toEqual({
      kind: "session-expired",
    });
  });

  it("seeds existing pending and confirmed registrations for review", async () => {
    const pending = createWalletService("existing-pending");
    const pendingDetail = await pending.findActiveRegistrationForWorkshop(
      STUDENT_ID,
      "ws-ai-lab",
    );
    expect(pendingDetail?.id).toBe(SEED_PENDING_ID);
    expect(pendingDetail?.status).toBe("PENDING");
    expect(pendingDetail?.ticket).toBeNull();

    const confirmed = createWalletService("existing-confirmed");
    const confirmedDetail = await confirmed.findActiveRegistrationForWorkshop(
      STUDENT_ID,
      "ws-ai-lab",
    );
    expect(confirmedDetail?.id).toBe(SEED_CONFIRMED_ID);
    expect(confirmedDetail?.status).toBe("CONFIRMED");
    expect(confirmedDetail?.ticket).not.toBeNull();
  });
});
