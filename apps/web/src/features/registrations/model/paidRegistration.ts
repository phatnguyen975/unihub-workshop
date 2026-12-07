import type { RegistrationDetail } from "./wallet";

export interface PaidReservationInput {
  studentId: string;
  workshopId: string;
  workshopSlug: string;
  workshopTitle: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  location: string;
  price: number;
  currency: string;
  seats: number;
  idempotencyKey: string;
}

export interface PaidReservation {
  registrationId: string;
  workshopId: string;
  workshopSlug: string;
  status: "PENDING";
  priceAtRegistration: number;
  currency: string;
  createdAt: string;
  paymentHandle: string;
}

export type PaidReservationResult =
  | { kind: "reserved"; reservation: PaidReservation }
  | {
      kind: "already-registered";
      registrationStatus: "PENDING" | "CONFIRMED";
      existingRegistrationId: string;
    }
  | { kind: "capacity-full" }
  | { kind: "schedule-overlap"; conflictingTitle?: string }
  | {
      kind: "not-eligible";
      reason:
        "free-workshop" | "not-published" | "already-started" | "forbidden";
    }
  | { kind: "in-flight"; retryAfterSeconds: number }
  | { kind: "rate-limited"; retryAfterSeconds: number }
  | { kind: "unavailable" }
  | { kind: "offline" }
  | { kind: "session-expired" };

export interface PaidPaymentInput {
  studentId: string;
  registrationId: string;
  amount: number;
  currency: string;
}

export type PaymentAttemptResult =
  | {
      kind: "confirmed";
      registration: RegistrationDetail;
      advisorySeatsRemaining: number;
    }
  | { kind: "pending" }
  | { kind: "failed" }
  | { kind: "timed-out" }
  | { kind: "unavailable" }
  | { kind: "offline" }
  | { kind: "session-expired" };

export { createIdempotencyKey } from "./freeRegistration";
