import type { RegistrationDetail } from "./wallet";

export interface FreeRegistrationInput {
  studentId: string;
  workshopId: string;
  workshopSlug: string;
  workshopTitle: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  location: string;
  price: number;
  seats: number;
  idempotencyKey: string;
}

export type FreeRegistrationResult =
  | {
      kind: "confirmed";
      registration: RegistrationDetail;
      advisorySeatsRemaining: number;
    }
  | { kind: "already-registered"; existingRegistrationId: string | null }
  | { kind: "capacity-full" }
  | { kind: "schedule-overlap"; conflictingTitle?: string }
  | {
      kind: "not-eligible";
      reason:
        "paid-workshop" | "not-published" | "already-started" | "forbidden";
    }
  | { kind: "rate-limited"; retryAfterSeconds: number }
  | { kind: "unavailable" }
  | { kind: "offline" }
  | { kind: "session-expired" };

export function createIdempotencyKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  const hex = () =>
    Math.floor(Math.random() * 0x10000)
      .toString(16)
      .padStart(4, "0");
  return `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-a${hex().slice(1)}-${hex()}${hex()}${hex()}`;
}
