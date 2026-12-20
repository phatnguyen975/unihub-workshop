import type {
  CancelRegistrationInput,
  CancelRegistrationResult,
} from "../model/cancellation";
import type {
  FreeRegistrationInput,
  FreeRegistrationResult,
} from "../model/freeRegistration";
import type {
  PaidPaymentInput,
  PaidReservationInput,
  PaidReservationResult,
  PaymentAttemptResult,
} from "../model/paidRegistration";
import type {
  RegistrationDetail,
  RegistrationSummary,
  WalletTab,
  WalletTotals,
} from "../model/wallet";

export interface WalletListQuery {
  studentId: string;
  tab: WalletTab;
  cursor?: string | null;
  limit?: number;
}

export type WalletListResult =
  | {
      kind: "ok";
      items: RegistrationSummary[];
      nextCursor: string | null;
      totals: WalletTotals;
    }
  | { kind: "error" }
  | { kind: "offline" }
  | { kind: "rate-limited"; retryAfterSeconds: number }
  | { kind: "session-expired" };

export type WalletDetailResult =
  | { kind: "ok"; detail: RegistrationDetail }
  | { kind: "unavailable" }
  | { kind: "error" }
  | { kind: "offline" }
  | { kind: "rate-limited"; retryAfterSeconds: number }
  | { kind: "session-expired" };

export type WalletDownloadCheckResult =
  { kind: "ok" } | { kind: "session-expired" } | { kind: "download-failed" };

export interface WalletService {
  now(): number;
  listRegistrations(
    query: WalletListQuery,
    signal?: AbortSignal,
  ): Promise<WalletListResult>;
  getRegistration(
    studentId: string,
    registrationId: string,
    signal?: AbortSignal,
  ): Promise<WalletDetailResult>;
  checkDownloadSession(studentId: string): Promise<WalletDownloadCheckResult>;
  findActiveRegistrationForWorkshop(
    studentId: string,
    workshopId: string,
    signal?: AbortSignal,
  ): Promise<RegistrationDetail | null>;
  registerFreeWorkshop(
    input: FreeRegistrationInput,
    signal?: AbortSignal,
  ): Promise<FreeRegistrationResult>;
  reservePaidWorkshop(
    input: PaidReservationInput,
    signal?: AbortSignal,
  ): Promise<PaidReservationResult>;
  payReservation(
    input: PaidPaymentInput,
    signal?: AbortSignal,
  ): Promise<PaymentAttemptResult>;
  cancelRegistration(
    input: CancelRegistrationInput,
    signal?: AbortSignal,
  ): Promise<CancelRegistrationResult>;
  scenario(name: string): void;
}
