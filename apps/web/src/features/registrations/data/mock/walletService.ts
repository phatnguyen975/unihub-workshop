import type {
  FreeRegistrationInput,
  FreeRegistrationResult,
} from "../../model/freeRegistration";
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
  WALLET_FIXTURES,
  WALLET_MOCK_NOW,
  type OwnedRegistrationRecord,
} from "./fixtures";

const DEFAULT_PAGE_SIZE = 3;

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

export function createWalletService(initialScenario = "happy"): WalletService {
  let activeScenario = initialScenario;
  const addedRecords: OwnedRegistrationRecord[] = [];
  const idempotencyCache = new Map<string, FreeRegistrationResult>();
  let sequence = 100;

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
      if (activeScenario === "session-expired") {
        return { kind: "session-expired" };
      }

      const records = ownedRecords(studentId);
      const found = records.find((item) => item.id === registrationId);
      if (!found) {
        return { kind: "unavailable" };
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
      workshopSlug: string,
    ): Promise<RegistrationDetail | null> {
      const records = ownedRecords(studentId);
      return (
        records.find(
          (item) =>
            item.slug === workshopSlug &&
            (item.status === "CONFIRMED" || item.status === "PENDING"),
        ) ?? null
      );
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
            item.slug === input.workshopSlug &&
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
          item.slug === input.workshopSlug &&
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
        workshopId: `ws-${input.workshopSlug}`,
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
            workshopId: `ws-${input.workshopSlug}`,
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
  };
}
