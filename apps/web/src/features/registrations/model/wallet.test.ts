import { describe, expect, it } from "vitest";
import {
  emptyStateFor,
  hasEnded,
  isRegistrationId,
  mergeRegistrations,
  parseWalletTab,
  registrationTotals,
  sortPast,
  sortUpcoming,
  splitRegistrations,
  statusCopyKey,
  statusHintKey,
  type RegistrationSummary,
} from "./wallet";

const now = Date.parse("2026-12-06T09:00:00Z");

function registration(
  id: string,
  overrides: Partial<RegistrationSummary> = {},
): RegistrationSummary {
  return {
    id,
    workshopId: "workshop-" + id,
    slug: "design-sprint",
    title: "Workshop " + id,
    startsAt: "2026-12-08T01:00:00Z",
    endsAt: "2026-12-08T04:00:00Z",
    timezone: "Asia/Ho_Chi_Minh",
    location: "Room 1",
    status: "CONFIRMED",
    createdAt: "2026-11-26T08:15:00Z",
    ...overrides,
  };
}

describe("wallet grouping", () => {
  it("keeps the exact end instant in Upcoming and ends one millisecond later", () => {
    const atBoundary = registration("a", {
      endsAt: new Date(now).toISOString(),
    });
    const justEnded = registration("b", {
      endsAt: new Date(now - 1).toISOString(),
    });
    expect(hasEnded(atBoundary, now)).toBe(false);
    expect(hasEnded(justEnded, now)).toBe(true);
    expect(splitRegistrations([atBoundary, justEnded], now)).toEqual({
      upcoming: [atBoundary],
      past: [justEnded],
    });
  });

  it("orders Upcoming by start then id and Past by end descending then id", () => {
    const later = registration("b", {
      startsAt: "2026-12-10T01:00:00Z",
      endsAt: "2026-12-10T04:00:00Z",
    });
    const earlierB = registration("b", {
      startsAt: "2026-12-08T01:00:00Z",
      endsAt: "2026-12-09T04:00:00Z",
    });
    const earlierA = registration("a", {
      startsAt: "2026-12-08T01:00:00Z",
      endsAt: "2026-12-09T02:00:00Z",
    });
    expect(
      sortUpcoming([later, earlierB, earlierA]).map((x) => [x.startsAt, x.id]),
    ).toEqual([
      ["2026-12-08T01:00:00Z", "a"],
      ["2026-12-08T01:00:00Z", "b"],
      ["2026-12-10T01:00:00Z", "b"],
    ]);
    const recent = registration("a", { endsAt: "2026-12-01T00:00:00Z" });
    const oldest = registration("z", { endsAt: "2026-11-01T00:00:00Z" });
    expect(sortPast([oldest, recent]).map((x) => x.endsAt)).toEqual([
      "2026-12-01T00:00:00Z",
      "2026-11-01T00:00:00Z",
    ]);
  });

  it("computes totals for both tabs and classifies empty states", () => {
    const upcoming = registration("a");
    const past = registration("b", { endsAt: "2026-11-20T00:00:00Z" });
    const totals = registrationTotals([upcoming, past], now);
    expect(totals).toEqual({ all: 2, upcoming: 1, past: 1 });
    expect(emptyStateFor("upcoming", totals)).toBeNull();
    expect(emptyStateFor("past", totals)).toBeNull();
    expect(emptyStateFor("upcoming", { all: 0, upcoming: 0, past: 0 })).toBe(
      "all",
    );
    expect(emptyStateFor("upcoming", { all: 1, upcoming: 0, past: 1 })).toBe(
      "upcoming",
    );
    expect(emptyStateFor("past", { all: 1, upcoming: 1, past: 0 })).toBe(
      "past",
    );
  });
});

describe("wallet status and identity helpers", () => {
  it("maps status and hint copy without relying on colour", () => {
    expect(statusCopyKey("PENDING")).toBe("statusPending");
    expect(statusCopyKey("CONFIRMED")).toBe("statusConfirmed");
    expect(statusCopyKey("CANCELED")).toBe("statusCanceled");
    expect(statusCopyKey("FAILED")).toBe("statusFailed");
    expect(statusHintKey("CONFIRMED", false)).toBe("walletHintReady");
    expect(statusHintKey("CONFIRMED", true)).toBe("walletHintEnded");
    expect(statusHintKey("PENDING", false)).toBe("walletHintPending");
    expect(statusHintKey("CANCELED", false)).toBe("walletHintNone");
    expect(statusHintKey("FAILED", true)).toBe("walletHintNone");
  });

  it("accepts only UUID-shaped registration ids", () => {
    expect(isRegistrationId("0f1e2d3c-1111-4a1b-8c2d-000000000001")).toBe(true);
    expect(isRegistrationId("0F1E2D3C-1111-4A1B-8C2D-000000000001")).toBe(true);
    expect(isRegistrationId("reg-free-confirmed")).toBe(false);
    expect(isRegistrationId("0f1e2d3c-1111-4a1b-8c2d-00000000000")).toBe(false);
    expect(isRegistrationId("0f1e2d3c11114a1b8c2d000000000001")).toBe(false);
    expect(isRegistrationId("../etc/passwd")).toBe(false);
  });

  it("normalizes tab input and merges pages without duplicates", () => {
    expect(parseWalletTab("past")).toBe("past");
    expect(parseWalletTab("upcoming")).toBe("upcoming");
    expect(parseWalletTab(null)).toBe("upcoming");
    expect(parseWalletTab("unknown")).toBe("upcoming");
    const first = registration("a");
    const replacement = registration("a", { title: "Updated" });
    const second = registration("b");
    expect(mergeRegistrations([first], [replacement, second])).toEqual([
      first,
      second,
    ]);
  });
});
