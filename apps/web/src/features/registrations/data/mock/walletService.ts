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
import { WALLET_FIXTURES, WALLET_MOCK_NOW } from "./fixtures";

const DEFAULT_PAGE_SIZE = 3;

function toSummary(detail: RegistrationDetail): RegistrationSummary {
  const { ticket: _ticket, ...summary } = detail;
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

  const ownedRecords = (studentId: string): RegistrationDetail[] => {
    const base = WALLET_FIXTURES.filter(
      (record) => record.studentId === studentId,
    ).map((record) => record.detail);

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

    async checkDownloadSession(
      _studentId: string,
    ): Promise<WalletDownloadCheckResult> {
      if (activeScenario === "session-expired") {
        return { kind: "session-expired" };
      }
      if (activeScenario === "download-fail") {
        return { kind: "download-failed" };
      }
      return { kind: "ok" };
    },
  };
}
