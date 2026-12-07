import {
  isPaymentId,
  sortPaymentsNewestFirst,
  type PaymentRecord,
} from "../../model/payment";
import type {
  PaymentDetailResult,
  PaymentListQuery,
  PaymentListResult,
  PaymentService,
} from "../../services/contract";
import {
  FOREIGN_PAYMENT_ID,
  PAYMENT_PAGE_SIZE,
  STUDENT_PAYMENT_FIXTURES,
} from "./fixtures";

export type MockPaymentScenario =
  | "happy"
  | "empty"
  | "empty-filtered"
  | "slow"
  | "error"
  | "rate-limited"
  | "offline"
  | "continuation-fail"
  | "session-expired"
  | "missing";

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

function encodeCursor(offset: number, statusKey: string): string {
  return `${statusKey}:${offset}`;
}

function decodeCursor(
  cursor: string,
  expectedStatusKey: string,
): number | null {
  const [statusKey, rawOffset] = cursor.split(":");
  if (statusKey !== expectedStatusKey) return null;
  const offset = Number(rawOffset);
  if (!Number.isInteger(offset) || offset < 0) return null;
  return offset;
}

export function createMockPaymentService(
  initialScenario: MockPaymentScenario = "happy",
): PaymentService {
  let activeScenario: MockPaymentScenario = initialScenario;

  function getPool(): PaymentRecord[] {
    const sorted = sortPaymentsNewestFirst(STUDENT_PAYMENT_FIXTURES);
    if (activeScenario === "empty") return [];
    if (activeScenario === "empty-filtered") {
      return sorted.filter((item) => item.status === "COMPLETED");
    }
    return sorted;
  }

  return {
    scenario(name: string) {
      activeScenario = (name as MockPaymentScenario) || "happy";
    },

    async listMyPayments(
      studentId: string,
      query: PaymentListQuery = {},
      signal?: AbortSignal,
    ): Promise<PaymentListResult> {
      const delay = activeScenario === "slow" ? 450 : 0;
      await wait(delay, signal);
      if (signal?.aborted) {
        return { ok: false, kind: "unavailable" };
      }

      if (!studentId) return { ok: false, kind: "unauthorized" };
      if (activeScenario === "session-expired") {
        return { ok: false, kind: "unauthorized" };
      }
      if (activeScenario === "error") {
        return { ok: false, kind: "unavailable" };
      }
      if (activeScenario === "rate-limited") {
        return { ok: false, kind: "rate-limited" };
      }
      if (activeScenario === "offline") {
        return { ok: false, kind: "offline" };
      }

      const statusKey = query.status ?? "*";
      const isAppend = Boolean(query.cursor);
      if (activeScenario === "continuation-fail" && isAppend) {
        return { ok: false, kind: "unavailable" };
      }

      let offset = 0;
      if (query.cursor) {
        const decoded = decodeCursor(query.cursor, statusKey);
        if (decoded === null) {
          return { ok: false, kind: "bad-request" };
        }
        offset = decoded;
      }

      const size = Math.min(Math.max(query.size ?? PAYMENT_PAGE_SIZE, 1), 100);
      const filtered = getPool().filter((item) =>
        query.status ? item.status === query.status : true,
      );
      const items = filtered.slice(offset, offset + size);
      const nextOffset = offset + size;
      const hasMore = nextOffset < filtered.length;

      return {
        ok: true,
        items,
        nextCursor: hasMore ? encodeCursor(nextOffset, statusKey) : null,
        hasMore,
      };
    },

    async getPaymentDetail(
      studentId: string,
      paymentId: string,
      signal?: AbortSignal,
    ): Promise<PaymentDetailResult> {
      const delay = activeScenario === "slow" ? 450 : 0;
      await wait(delay, signal);
      if (signal?.aborted) {
        return { ok: false, kind: "unavailable" };
      }

      if (!isPaymentId(paymentId)) {
        return { ok: false, kind: "invalid-id" };
      }
      if (!studentId) return { ok: false, kind: "unauthorized" };
      if (activeScenario === "session-expired") {
        return { ok: false, kind: "unauthorized" };
      }
      if (activeScenario === "error") {
        return { ok: false, kind: "unavailable" };
      }
      if (activeScenario === "rate-limited") {
        return { ok: false, kind: "rate-limited" };
      }
      if (activeScenario === "offline") {
        return { ok: false, kind: "offline" };
      }
      if (activeScenario === "missing" || paymentId === FOREIGN_PAYMENT_ID) {
        return { ok: false, kind: "not-found" };
      }

      const found = getPool().find((item) => item.paymentId === paymentId);
      if (!found) {
        return { ok: false, kind: "not-found" };
      }
      return { ok: true, payment: found };
    },
  };
}
