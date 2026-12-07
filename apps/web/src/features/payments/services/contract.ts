import type { PaymentRecord, PaymentStatus } from "../model/payment";

export interface PaymentListQuery {
  status?: PaymentStatus;
  cursor?: string | null;
  size?: number;
}

export type PaymentListErrorKind =
  | "unauthorized"
  | "forbidden"
  | "bad-request"
  | "rate-limited"
  | "unavailable"
  | "offline";

export type PaymentListResult =
  | {
      ok: true;
      items: PaymentRecord[];
      nextCursor: string | null;
      hasMore: boolean;
    }
  | { ok: false; kind: PaymentListErrorKind };

export type PaymentDetailErrorKind =
  | "invalid-id"
  | "not-found"
  | "unauthorized"
  | "forbidden"
  | "rate-limited"
  | "unavailable"
  | "offline";

export type PaymentDetailResult =
  | { ok: true; payment: PaymentRecord }
  | { ok: false; kind: PaymentDetailErrorKind };

export interface PaymentService {
  listMyPayments(
    studentId: string,
    query?: PaymentListQuery,
    signal?: AbortSignal,
  ): Promise<PaymentListResult>;
  getPaymentDetail(
    studentId: string,
    paymentId: string,
    signal?: AbortSignal,
  ): Promise<PaymentDetailResult>;
  scenario?(name: string): void;
}
