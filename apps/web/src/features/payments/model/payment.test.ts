import { describe, expect, it } from "vitest";
import {
  isPaymentId,
  maskProviderReference,
  mergePayments,
  parsePaymentFilterStatus,
  sortPaymentsNewestFirst,
} from "./payment";
import { formatCurrency } from "@/shared/lib/format";
import { STUDENT_PAYMENT_FIXTURES } from "../data/mock/fixtures";

describe("payment model helpers", () => {
  it("validates UUID payment identifiers", () => {
    expect(isPaymentId("11111111-1111-4111-8111-111111111101")).toBe(true);
    expect(isPaymentId("not-a-uuid")).toBe(false);
    expect(isPaymentId("")).toBe(false);
  });

  it("parses valid filter statuses and falls back to ALL", () => {
    expect(parsePaymentFilterStatus("pending")).toBe("PENDING");
    expect(parsePaymentFilterStatus("COMPLETED")).toBe("COMPLETED");
    expect(parsePaymentFilterStatus("FAILED")).toBe("FAILED");
    expect(parsePaymentFilterStatus("REFUNDED")).toBe("REFUNDED");
    expect(parsePaymentFilterStatus("unknown")).toBe("ALL");
    expect(parsePaymentFilterStatus(null)).toBe("ALL");
  });

  it("masks provider references to at most the last 4 characters", () => {
    expect(maskProviderReference("pi_3Q9x7a1b2")).toBe("••••a1b2");
    expect(maskProviderReference("abc")).toBe("••••");
    expect(maskProviderReference("")).toBe("••••");
  });

  it("sorts newest-first with paymentId tie-breaker", () => {
    const sorted = sortPaymentsNewestFirst([
      { paymentId: "b", createdAt: "2026-12-01T10:00:00Z" },
      { paymentId: "a", createdAt: "2026-12-01T10:00:00Z" },
      { paymentId: "c", createdAt: "2026-12-02T10:00:00Z" },
    ]);
    expect(sorted.map((x) => x.paymentId)).toEqual(["c", "a", "b"]);
  });

  it("merges paginated items without duplicates", () => {
    const first = STUDENT_PAYMENT_FIXTURES.slice(0, 3);
    const second = STUDENT_PAYMENT_FIXTURES.slice(2, 5);
    const merged = mergePayments(first, second);
    expect(merged).toHaveLength(5);
  });

  it("formats currency from response currency code", () => {
    const formatted = formatCurrency(250000, "VND", "vi");
    expect(formatted).toContain("250.000");
  });
});
