import { describe, expect, it } from "vitest";
import type { RegistrationDetail } from "./wallet";
import {
  statusExplanationKeys,
  ticketCode,
  ticketFilename,
  ticketVisible,
} from "./ticket";

const now = Date.parse("2026-12-06T09:00:00Z");

function detail(
  overrides: Partial<RegistrationDetail> = {},
): RegistrationDetail {
  return {
    id: "0f1e2d3c-1111-4a1b-8c2d-000000000001",
    workshopId: "workshop-design-sprint",
    slug: "design-sprint",
    title: "Design Sprint",
    startsAt: "2026-12-08T01:00:00Z",
    endsAt: "2026-12-08T04:00:00Z",
    timezone: "Asia/Ho_Chi_Minh",
    location: "Studio C2-205",
    status: "CONFIRMED",
    createdAt: "2026-11-26T08:15:00Z",
    ticket: {
      payload: '{"registrationId":"0f1e2d3c-1111-4a1b-8c2d-000000000001"}',
      signature: "synthetic-signature",
      issuedAt: "2026-11-26T08:15:00Z",
    },
    ...overrides,
  };
}

describe("ticket visibility", () => {
  it("requires a confirmed unended registration with ticket data", () => {
    expect(ticketVisible(detail(), now)).toBe(true);
    expect(
      ticketVisible(detail({ endsAt: new Date(now).toISOString() }), now),
    ).toBe(true);
    expect(
      ticketVisible(detail({ endsAt: new Date(now - 1).toISOString() }), now),
    ).toBe(false);
    expect(ticketVisible(detail({ status: "PENDING" }), now)).toBe(false);
    expect(ticketVisible(detail({ status: "CANCELED" }), now)).toBe(false);
    expect(ticketVisible(detail({ status: "FAILED" }), now)).toBe(false);
    expect(ticketVisible(detail({ ticket: null }), now)).toBe(false);
  });

  it("builds a safe deterministic download filename", () => {
    expect(ticketFilename("0f1e2d3c-1111-4a1b-8c2d-000000000001")).toBe(
      "unihub-ticket-0f1e2d3c-1111-4a1b-8c2d-000000000001.png",
    );
    expect(ticketFilename("../unsafe id")).toBe("unihub-ticket-unsafeid.png");
  });

  it("encodes the unmodified payload and signature", () => {
    const code = ticketCode(detail().ticket!);
    expect(code).toContain(
      '{"registrationId":"0f1e2d3c-1111-4a1b-8c2d-000000000001"}',
    );
    expect(code).toContain("synthetic-signature");
  });
});

describe("status explanations", () => {
  it("explains pending, canceled and failed registrations", () => {
    expect(statusExplanationKeys(detail({ status: "PENDING" }), false)).toEqual(
      { title: "walletPendingTitle", text: "walletPendingText" },
    );
    expect(
      statusExplanationKeys(detail({ status: "CANCELED" }), false),
    ).toEqual({ title: "walletCanceledTitle", text: "walletCanceledText" });
    expect(statusExplanationKeys(detail({ status: "FAILED" }), false)).toEqual({
      title: "walletFailedTitle",
      text: "walletFailedText",
    });
  });

  it("explains an ended confirmed registration without a check-in claim", () => {
    const message = statusExplanationKeys(detail(), true);
    expect(message).toEqual({
      title: "walletEndedTitle",
      text: "walletEndedText",
    });
    expect(message?.text).not.toMatch(/valid|check-in|scan/i);
    expect(statusExplanationKeys(detail(), false)).toBeNull();
  });
});
