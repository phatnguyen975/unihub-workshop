import {
  evaluateCancellationEligibility,
  validateCancellationReason,
  type CancelRegistrationInput,
  type CancelRegistrationResult,
} from "../../model/cancellation";
import type {
  FreeRegistrationInput,
  FreeRegistrationResult,
} from "../../model/freeRegistration";
import type {
  PaidPaymentInput,
  PaidReservation,
  PaidReservationInput,
  PaidReservationResult,
  PaymentAttemptResult,
} from "../../model/paidRegistration";
import {
  isRegistrationId,
  registrationTotals,
  splitRegistrations,
  type RegistrationDetail,
  type RegistrationSummary,
} from "../../model/wallet";
import type {
  WalletDetailResult,
  WalletDownloadCheckResult,
  WalletListQuery,
  WalletListResult,
  WalletService,
} from "../../services/contract";
import {
  PAID_WORKSHOP_SEEDS,
  SEED_CONFIRMED_ID,
  SEED_PENDING_ID,
  WALLET_FIXTURES,
  WALLET_MOCK_NOW,
  type OwnedRegistrationRecord,
  type PaidWorkshopSeed,
} from "./fixtures";

const DEFAULT_PAGE_SIZE = 3;
const PAID_PAYMENT_DELAY = 350;
const TRANSIENT_SCENARIOS = new Set([
  "in-flight",
  "rate-limited",
  "unavailable",
  "offline",
]);

function toSummary(detail: RegistrationDetail): RegistrationSummary {
  const { ticket: _ticket, ...summary } = detail;
  void _ticket;
  return summary;
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

function seedForWorkshopId(
  workshopId: string,
): { slug: string; seed: PaidWorkshopSeed } | null {
  for (const [slug, seed] of Object.entries(PAID_WORKSHOP_SEEDS)) {
    if (seed.workshopId === workshopId) return { slug, seed };
  }
  return null;
}

export function createWalletService(initialScenario = "happy"): WalletService {
  let activeScenario = initialScenario;
  const addedRecords: OwnedRegistrationRecord[] = [];
  const idempotencyCache = new Map<string, FreeRegistrationResult>();
  const paidIdempotency = new Map<string, PaidReservationResult>();
  const paidReservations = new Map<
    string,
    { detail: RegistrationDetail; input: PaidReservationInput }
  >();
  const payResults = new Map<string, PaymentAttemptResult>();
  const cancelIdempotency = new Map<string, CancelRegistrationResult>();
  const transientAttempts = new Map<string, number>();
  const transitionOnCheck = new Set<string>();
  let sequence = 100;

  const nextRegistrationId = () => {
    sequence += 1;
    return `0f1e2d3c-9999-4a1b-8c2d-${String(sequence).padStart(12, "0")}`;
  };

  const ticketFor = (
    detail: RegistrationDetail,
    studentId: string,
  ): RegistrationDetail["ticket"] => {
    const issuedAt = new Date(WALLET_MOCK_NOW).toISOString();
    return {
      payload: JSON.stringify({
        registrationId: detail.id,
        workshopId: detail.workshopId,
        studentId,
        issuedAt,
      }),
      signature: `sig-mock-ed25519-${sequence}`,
      issuedAt,
    };
  };

  const makePaidDetail = (
    input: PaidReservationInput,
    id: string,
    createdAt: string,
    status: RegistrationDetail["status"],
  ): RegistrationDetail => ({
    id,
    workshopId: input.workshopId,
    slug: input.workshopSlug,
    title: input.workshopTitle,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    timezone: input.timezone,
    location: input.location,
    status,
    createdAt,
    priceAtRegistration: input.price,
    currency: input.currency,
    ticket: null,
  });

  const rememberPaidRecord = (
    studentId: string,
    detail: RegistrationDetail,
    input: PaidReservationInput,
  ): void => {
    addedRecords.unshift({ studentId, detail });
    paidReservations.set(detail.id, { detail, input });
  };

  const confirmPaidRecord = (record: {
    detail: RegistrationDetail;
    input: PaidReservationInput;
  }): RegistrationDetail => {
    record.detail.status = "CONFIRMED";
    record.detail.ticket = ticketFor(record.detail, record.input.studentId);
    return record.detail;
  };

  const seedRegistration = (
    studentId: string,
    workshopSlug: string,
    status: "PENDING" | "CONFIRMED",
    id: string,
  ): RegistrationDetail | null => {
    const existing = paidReservations.get(id);
    if (existing) return existing.detail;
    const seed = PAID_WORKSHOP_SEEDS[workshopSlug];
    if (!seed) return null;
    const input: PaidReservationInput = {
      studentId,
      workshopId: seed.workshopId,
      workshopSlug,
      workshopTitle: seed.title,
      startsAt: seed.startsAt,
      endsAt: seed.endsAt,
      timezone: seed.timezone,
      location: seed.location,
      price: seed.price,
      currency: seed.currency,
      seats: seed.seats,
      idempotencyKey: `seed:${id}`,
    };
    const detail = makePaidDetail(
      input,
      id,
      new Date(WALLET_MOCK_NOW).toISOString(),
      status,
    );
    if (status === "CONFIRMED") {
      detail.ticket = ticketFor(detail, studentId);
    }
    rememberPaidRecord(studentId, detail, input);
    return detail;
  };

  const isTransientMiss = (key: string): boolean => {
    if (!TRANSIENT_SCENARIOS.has(activeScenario)) return false;
    const seen = transientAttempts.get(key) ?? 0;
    if (seen > 0) return false;
    transientAttempts.set(key, 1);
    return true;
  };

  const ownedRecords = (studentId: string): RegistrationDetail[] => {
    const base = [...WALLET_FIXTURES, ...addedRecords]
      .filter((record) => record.studentId === studentId)
      .map((record) => record.detail);

    if (activeScenario === "empty") return [];
    if (activeScenario === "empty-upcoming") {
      return splitRegistrations(base, WALLET_MOCK_NOW).past;
    }
    if (activeScenario === "empty-past") {
      return splitRegistrations(base, WALLET_MOCK_NOW).upcoming;
    }
    return base;
  };

  return {
    now: () => WALLET_MOCK_NOW,

    scenario(name: string) {
      activeScenario = name || "happy";
    },

    async listRegistrations(
      query: WalletListQuery,
      signal?: AbortSignal,
    ): Promise<WalletListResult> {
      if (activeScenario === "slow") {
        await wait(650, signal);
      }
      if (activeScenario === "offline") {
        return { kind: "offline" };
      }
      if (activeScenario === "error") {
        return { kind: "error" };
      }
      if (activeScenario === "rate-limited") {
        return { kind: "rate-limited", retryAfterSeconds: 10 };
      }
      if (activeScenario === "session-expired") {
        return { kind: "session-expired" };
      }

      const records = ownedRecords(query.studentId);
      const summaries = records.map(toSummary);
      const totals = registrationTotals(summaries, WALLET_MOCK_NOW);
      const grouped = splitRegistrations(summaries, WALLET_MOCK_NOW);
      const list = query.tab === "past" ? grouped.past : grouped.upcoming;

      const limit = Math.max(1, query.limit ?? DEFAULT_PAGE_SIZE);
      const parsedOffset = query.cursor ? Number.parseInt(query.cursor, 10) : 0;
      const offset =
        Number.isFinite(parsedOffset) && parsedOffset >= 0 ? parsedOffset : 0;

      if (activeScenario === "continuation-error" && offset > 0) {
        return { kind: "error" };
      }

      const items = list.slice(offset, offset + limit);
      const nextOffset = offset + items.length;
      const nextCursor = nextOffset < list.length ? String(nextOffset) : null;

      return {
        kind: "ok",
        items,
        nextCursor,
        totals,
      };
    },

    async getRegistration(
      studentId: string,
      registrationId: string,
      signal?: AbortSignal,
    ): Promise<WalletDetailResult> {
      if (!isRegistrationId(registrationId)) {
        return { kind: "unavailable" };
      }
      if (activeScenario === "slow") {
        await wait(650, signal);
      }
      if (activeScenario === "offline") {
        return { kind: "offline" };
      }
      if (activeScenario === "error") {
        return { kind: "error" };
      }
      if (activeScenario === "rate-limited") {
        return { kind: "rate-limited", retryAfterSeconds: 10 };
      }
      if (activeScenario === "session-expired") {
        return { kind: "session-expired" };
      }

      const records = ownedRecords(studentId);
      const found = records.find((item) => item.id === registrationId);
      if (!found) {
        return { kind: "unavailable" };
      }
      const paidRecord = paidReservations.get(registrationId);
      if (
        paidRecord &&
        paidRecord.input.studentId === studentId &&
        transitionOnCheck.has(registrationId)
      ) {
        transitionOnCheck.delete(registrationId);
        confirmPaidRecord(paidRecord);
      }
      return {
        kind: "ok",
        detail: found,
      };
    },

    async checkDownloadSession(): Promise<WalletDownloadCheckResult> {
      if (activeScenario === "session-expired") {
        return { kind: "session-expired" };
      }
      if (activeScenario === "download-fail") {
        return { kind: "download-failed" };
      }
      return { kind: "ok" };
    },

    async findActiveRegistrationForWorkshop(
      studentId: string,
      workshopId: string,
    ): Promise<RegistrationDetail | null> {
      const records = ownedRecords(studentId);
      const active =
        records.find(
          (item) =>
            item.workshopId === workshopId &&
            (item.status === "CONFIRMED" || item.status === "PENDING"),
        ) ?? null;
      if (active) return active;
      if (activeScenario === "existing-pending") {
        const match = seedForWorkshopId(workshopId);
        return match
          ? seedRegistration(studentId, match.slug, "PENDING", SEED_PENDING_ID)
          : null;
      }
      if (activeScenario === "existing-confirmed") {
        const match = seedForWorkshopId(workshopId);
        return match
          ? seedRegistration(
              studentId,
              match.slug,
              "CONFIRMED",
              SEED_CONFIRMED_ID,
            )
          : null;
      }
      return null;
    },

    async registerFreeWorkshop(
      input: FreeRegistrationInput,
      signal?: AbortSignal,
    ): Promise<FreeRegistrationResult> {
      const cacheKey = `${input.studentId}:${input.idempotencyKey}`;
      const cached = idempotencyCache.get(cacheKey);
      if (cached) {
        return cached;
      }

      if (activeScenario === "slow") {
        await wait(1200, signal);
      }
      if (activeScenario === "offline") {
        return { kind: "offline" };
      }
      if (activeScenario === "unavailable" || activeScenario === "error") {
        return { kind: "unavailable" };
      }
      if (activeScenario === "session-expired") {
        return { kind: "session-expired" };
      }
      if (activeScenario === "rate-limited") {
        return { kind: "rate-limited", retryAfterSeconds: 10 };
      }
      if (activeScenario === "capacity-full") {
        return { kind: "capacity-full" };
      }
      if (activeScenario === "schedule-overlap") {
        return {
          kind: "schedule-overlap",
          conflictingTitle: "Cloud Security & Zero-Trust Architecture Lab",
        };
      }
      if (activeScenario === "already-registered") {
        const existing = ownedRecords(input.studentId).find(
          (item) =>
            item.workshopId === input.workshopId &&
            (item.status === "CONFIRMED" || item.status === "PENDING"),
        );
        return {
          kind: "already-registered",
          existingRegistrationId: existing?.id ?? null,
        };
      }

      if (input.price > 0) {
        return { kind: "not-eligible", reason: "paid-workshop" };
      }
      if (input.seats <= 0) {
        return { kind: "capacity-full" };
      }

      const existing = ownedRecords(input.studentId).find(
        (item) =>
          item.workshopId === input.workshopId &&
          (item.status === "CONFIRMED" || item.status === "PENDING"),
      );
      if (existing) {
        return {
          kind: "already-registered",
          existingRegistrationId: existing.id,
        };
      }

      sequence += 1;
      const suffix = String(sequence).padStart(12, "0");
      const newId = `0f1e2d3c-9999-4a1b-8c2d-${suffix}`;
      const issuedAt = new Date(WALLET_MOCK_NOW).toISOString();
      const registration: RegistrationDetail = {
        id: newId,
        workshopId: input.workshopId,
        slug: input.workshopSlug,
        title: input.workshopTitle,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        timezone: input.timezone,
        location: input.location,
        status: "CONFIRMED",
        createdAt: issuedAt,
        ticket: {
          payload: JSON.stringify({
            registrationId: newId,
            workshopId: input.workshopId,
            studentId: input.studentId,
            issuedAt,
          }),
          signature: `sig-mock-ed25519-${sequence}`,
          issuedAt,
        },
      };

      addedRecords.unshift({
        studentId: input.studentId,
        detail: registration,
      });
      const result: FreeRegistrationResult = {
        kind: "confirmed",
        registration,
        advisorySeatsRemaining: Math.max(0, input.seats - 1),
      };
      idempotencyCache.set(cacheKey, result);
      return result;
    },

    async reservePaidWorkshop(
      input: PaidReservationInput,
      signal?: AbortSignal,
    ): Promise<PaidReservationResult> {
      const cacheKey = `${input.studentId}:${input.idempotencyKey}`;
      const cached = paidIdempotency.get(cacheKey);
      if (cached) {
        return cached;
      }

      if (activeScenario === "paid-slow") {
        await wait(1200, signal);
      }

      if (activeScenario === "session-expired") {
        return { kind: "session-expired" };
      }

      if (isTransientMiss(cacheKey)) {
        if (activeScenario === "in-flight") {
          return { kind: "in-flight", retryAfterSeconds: 2 };
        }
        if (activeScenario === "rate-limited") {
          return { kind: "rate-limited", retryAfterSeconds: 10 };
        }
        if (activeScenario === "offline") {
          return { kind: "offline" };
        }
        return { kind: "unavailable" };
      }

      if (activeScenario === "capacity-full") {
        return { kind: "capacity-full" };
      }
      if (activeScenario === "schedule-overlap") {
        return {
          kind: "schedule-overlap",
          conflictingTitle: "Cloud Security & Zero-Trust Architecture Lab",
        };
      }

      const existing = ownedRecords(input.studentId).find(
        (item) =>
          item.slug === input.workshopSlug &&
          (item.status === "CONFIRMED" || item.status === "PENDING"),
      );

      if (activeScenario === "already-registered") {
        if (existing) {
          return {
            kind: "already-registered",
            registrationStatus:
              existing.status === "CONFIRMED" ? "CONFIRMED" : "PENDING",
            existingRegistrationId: existing.id,
          };
        }
        const existingId = nextRegistrationId();
        const detail = makePaidDetail(
          input,
          existingId,
          new Date(WALLET_MOCK_NOW).toISOString(),
          "CONFIRMED",
        );
        detail.ticket = ticketFor(detail, input.studentId);
        rememberPaidRecord(input.studentId, detail, input);
        return {
          kind: "already-registered",
          registrationStatus: "CONFIRMED",
          existingRegistrationId: existingId,
        };
      }

      if (input.price <= 0) {
        return { kind: "not-eligible", reason: "free-workshop" };
      }
      if (input.seats <= 0) {
        return { kind: "capacity-full" };
      }
      if (existing) {
        return {
          kind: "already-registered",
          registrationStatus:
            existing.status === "CONFIRMED" ? "CONFIRMED" : "PENDING",
          existingRegistrationId: existing.id,
        };
      }

      const registrationId = nextRegistrationId();
      const createdAt = new Date(WALLET_MOCK_NOW).toISOString();
      const detail = makePaidDetail(
        input,
        registrationId,
        createdAt,
        "PENDING",
      );
      rememberPaidRecord(input.studentId, detail, input);

      const reservation: PaidReservation = {
        registrationId,
        workshopId: input.workshopId,
        workshopSlug: input.workshopSlug,
        status: "PENDING",
        priceAtRegistration: input.price,
        currency: input.currency,
        createdAt,
        paymentHandle: `mock-payment-handle-${sequence}`,
      };
      const result: PaidReservationResult = { kind: "reserved", reservation };
      paidIdempotency.set(cacheKey, result);
      return result;
    },

    async payReservation(
      input: PaidPaymentInput,
      signal?: AbortSignal,
    ): Promise<PaymentAttemptResult> {
      if (activeScenario === "session-expired") {
        return { kind: "session-expired" };
      }

      const cached = payResults.get(input.registrationId);
      if (cached) {
        return cached;
      }

      const record = paidReservations.get(input.registrationId);
      if (
        !record ||
        record.input.studentId !== input.studentId ||
        record.detail.status !== "PENDING"
      ) {
        return { kind: "unavailable" };
      }

      if (activeScenario === "offline" || activeScenario === "unavailable") {
        const key = `pay:${input.registrationId}`;
        const attempts = transientAttempts.get(key) ?? 0;
        if (attempts === 0) {
          transientAttempts.set(key, 1);
          return {
            kind: activeScenario === "offline" ? "offline" : "unavailable",
          };
        }
      }

      await wait(PAID_PAYMENT_DELAY, signal);

      let outcome: PaymentAttemptResult;
      switch (activeScenario) {
        case "payment-failed":
          record.detail.status = "FAILED";
          outcome = { kind: "failed" };
          break;
        case "payment-pending":
          outcome = { kind: "pending" };
          break;
        case "payment-pending-then-confirmed":
          transitionOnCheck.add(input.registrationId);
          outcome = { kind: "pending" };
          break;
        case "payment-timeout":
          record.detail.status = "FAILED";
          outcome = { kind: "timed-out" };
          break;
        default: {
          const registration = confirmPaidRecord(record);
          outcome = {
            kind: "confirmed",
            registration,
            advisorySeatsRemaining: Math.max(0, record.input.seats - 1),
          };
        }
      }

      payResults.set(input.registrationId, outcome);
      return outcome;
    },

    async cancelRegistration(
      input: CancelRegistrationInput,
      signal?: AbortSignal,
    ): Promise<CancelRegistrationResult> {
      await wait(120, signal);

      if (activeScenario === "session-expired") {
        return { kind: "session-expired" };
      }
      if (activeScenario === "offline") {
        return { kind: "offline" };
      }
      if (activeScenario === "unavailable") {
        return { kind: "error" };
      }

      const cached = cancelIdempotency.get(input.idempotencyKey);
      if (cached) {
        return cached;
      }

      const reasonCheck = validateCancellationReason(input.reason ?? "");
      if (!reasonCheck.valid) {
        return { kind: "validation-error" };
      }

      const allRecords = [...WALLET_FIXTURES, ...addedRecords];
      const match = allRecords.find(
        (r) =>
          r.studentId === input.studentId &&
          r.detail.id === input.registrationId,
      );
      if (!match) {
        return { kind: "unavailable" };
      }

      const eligibility = evaluateCancellationEligibility(
        match.detail,
        WALLET_MOCK_NOW,
      );
      if (!eligibility.eligible) {
        return { kind: "rejected-transition", detail: { ...match.detail } };
      }

      match.detail.status = "CANCELED";
      match.detail.ticket = null;

      const result: CancelRegistrationResult = {
        kind: "ok",
        detail: { ...match.detail },
        refund: null,
      };
      cancelIdempotency.set(input.idempotencyKey, result);
      return result;
    },
  };
}
