import { describe, expect, it } from "vitest";
import { FOREIGN_PAYMENT_ID } from "./fixtures";
import { createMockPaymentService } from "./paymentService";

describe("createMockPaymentService", () => {
  it("lists newest-first pages and supports cursor continuation", async () => {
    const service = createMockPaymentService("happy");
    const page1 = await service.listMyPayments("stu-01");
    expect(page1.ok).toBe(true);
    if (!page1.ok) return;
    expect(page1.items).toHaveLength(3);
    expect(page1.hasMore).toBe(true);
    expect(page1.nextCursor).toBeTruthy();

    const page2 = await service.listMyPayments("stu-01", {
      cursor: page1.nextCursor,
    });
    expect(page2.ok).toBe(true);
    if (!page2.ok) return;
    expect(page2.items).toHaveLength(3);
    expect(page2.hasMore).toBe(true);
  });

  it("rejects cursor issued for a different status filter", async () => {
    const service = createMockPaymentService("happy");
    const page1 = await service.listMyPayments("stu-01");
    expect(page1.ok).toBe(true);
    if (!page1.ok) return;

    const mismatched = await service.listMyPayments("stu-01", {
      status: "COMPLETED",
      cursor: page1.nextCursor,
    });
    expect(mismatched).toEqual({ ok: false, kind: "bad-request" });
  });

  it("returns identical not-found for unknown and foreign payment IDs", async () => {
    const service = createMockPaymentService("happy");
    const unknown = await service.getPaymentDetail(
      "stu-01",
      "00000000-0000-4000-8000-000000000000",
    );
    const foreign = await service.getPaymentDetail(
      "stu-01",
      FOREIGN_PAYMENT_ID,
    );
    expect(unknown).toEqual({ ok: false, kind: "not-found" });
    expect(foreign).toEqual({ ok: false, kind: "not-found" });
  });

  it("returns invalid-id for malformed UUIDs", async () => {
    const service = createMockPaymentService("happy");
    const res = await service.getPaymentDetail("stu-01", "not-a-uuid");
    expect(res).toEqual({ ok: false, kind: "invalid-id" });
  });

  it("simulates error, rate-limited, offline, and session-expired scenarios", async () => {
    const service = createMockPaymentService("error");
    expect(await service.listMyPayments("stu-01")).toEqual({
      ok: false,
      kind: "unavailable",
    });

    service.scenario?.("rate-limited");
    expect(await service.listMyPayments("stu-01")).toEqual({
      ok: false,
      kind: "rate-limited",
    });

    service.scenario?.("offline");
    expect(await service.listMyPayments("stu-01")).toEqual({
      ok: false,
      kind: "offline",
    });

    service.scenario?.("session-expired");
    expect(await service.listMyPayments("stu-01")).toEqual({
      ok: false,
      kind: "unauthorized",
    });
  });
});
