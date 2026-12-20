import { describe, expect, it, vi } from "vitest";
import type {
  AuthorizedHttpClient,
  SessionReader,
  TransportResult,
} from "../../../../shared/transport/http";
import { createHttpPaymentService } from "./paymentService";

const PAYMENT_ID_1 = "11111111-1111-4111-8111-111111111111";
const PAYMENT_ID_2 = "22222222-2222-4222-8222-222222222222";
const REG_ID_1 = "33333333-3333-4333-8333-333333333333";
const WORKSHOP_ID_1 = "44444444-4444-4444-8444-444444444444";

const stubStore: SessionReader = {
  user: () => ({ id: "student-1" }),
  accessToken: () => "token",
  refreshToken: () => null,
};

function response(status: number, data: unknown): TransportResult {
  return {
    kind: "response",
    response: {
      status,
      retryAfterSeconds: null,
      bodyReadable: true,
      body: { success: status >= 200 && status < 300, data },
      envelope:
        status >= 200 && status < 300
          ? { message: "ok", data: data as Record<string, unknown> }
          : null,
      problem: null,
    },
  };
}

function makeWireItem(overrides: Record<string, unknown> = {}) {
  return {
    paymentId: PAYMENT_ID_1,
    registration: {
      id: REG_ID_1,
      workshopId: WORKSHOP_ID_1,
      status: "CONFIRMED",
    },
    amount: 150000,
    currency: "VND",
    status: "COMPLETED",
    providerReferenceMasked: "••••4242",
    statusOccurredAt: "2026-12-01T10:05:00Z",
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-01T10:05:00Z",
    ...overrides,
  };
}

function makeClient(
  request: AuthorizedHttpClient["request"],
): AuthorizedHttpClient {
  return { request, store: stubStore };
}

describe("createHttpPaymentService", () => {
  it("lists payments with filter/cursor/size and resolves workshop metadata", async () => {
    const request = vi.fn(
      async (_method: string, path: string): Promise<TransportResult> => {
        if (path.startsWith("/api/v1/payments/me")) {
          return response(200, {
            items: [
              makeWireItem({
                paymentId: PAYMENT_ID_1,
                createdAt: "2026-12-01T10:00:00Z",
              }),
              makeWireItem({
                paymentId: PAYMENT_ID_2,
                createdAt: "2026-12-02T10:00:00Z",
              }),
            ],
            cursor: { nextCursor: "cur-2", hasMore: true },
          });
        }
        if (path === `/api/v1/workshops/${WORKSHOP_ID_1}`) {
          return response(200, {
            id: WORKSHOP_ID_1,
            title: "Design Sprint",
            slug: "design-sprint",
          });
        }
        throw new Error(`Unexpected path: ${path}`);
      },
    );

    const service = createHttpPaymentService({ api: makeClient(request) });

    const result = await service.listMyPayments("student-1", {
      status: "COMPLETED",
      cursor: "cur-1",
      size: 10,
    });

    expect(request).toHaveBeenCalledWith(
      "GET",
      "/api/v1/payments/me?status=COMPLETED&cursor=cur-1&size=10",
      undefined,
      { auth: true, signal: undefined },
    );
    expect(result).toEqual({
      ok: true,
      items: [
        expect.objectContaining({
          paymentId: PAYMENT_ID_2,
          workshopTitle: "Design Sprint",
          workshopSlug: "design-sprint",
          providerReferenceMasked: "••••4242",
        }),
        expect.objectContaining({
          paymentId: PAYMENT_ID_1,
          workshopTitle: "Design Sprint",
          workshopSlug: "design-sprint",
        }),
      ],
      nextCursor: "cur-2",
      hasMore: true,
    });
  });

  it("falls back safely when workshop metadata returns 404", async () => {
    const request = vi.fn(
      async (_method: string, path: string): Promise<TransportResult> => {
        if (path.startsWith("/api/v1/payments/")) {
          return response(200, makeWireItem());
        }
        return response(404, null);
      },
    );

    const service = createHttpPaymentService({ api: makeClient(request) });
    const result = await service.getPaymentDetail("student-1", PAYMENT_ID_1);

    expect(result).toEqual({
      ok: true,
      payment: expect.objectContaining({
        paymentId: PAYMENT_ID_1,
        workshopTitle: "Workshop unavailable",
        workshopSlug: null,
      }),
    });
  });

  it("rejects malformed payment ids locally without calling the API", async () => {
    const request = vi.fn();
    const service = createHttpPaymentService({ api: makeClient(request) });

    const result = await service.getPaymentDetail("student-1", "not-a-uuid");

    expect(result).toEqual({ ok: false, kind: "invalid-id" });
    expect(request).not.toHaveBeenCalled();
  });

  it("maps 400 and 404 detail responses to not-found and rejects organizer shape", async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce(response(404, null))
      .mockResolvedValueOnce(response(400, null))
      .mockResolvedValueOnce(
        response(200, makeWireItem({ student: { id: "s1", name: "Alice" } })),
      );

    const service = createHttpPaymentService({ api: makeClient(request) });

    expect(await service.getPaymentDetail("student-1", PAYMENT_ID_1)).toEqual({
      ok: false,
      kind: "not-found",
    });
    expect(await service.getPaymentDetail("student-1", PAYMENT_ID_1)).toEqual({
      ok: false,
      kind: "not-found",
    });
    expect(await service.getPaymentDetail("student-1", PAYMENT_ID_1)).toEqual({
      ok: false,
      kind: "unavailable",
    });
  });

  it("maps list error codes, network, timeout, and 401 states", async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce(response(401, null))
      .mockResolvedValueOnce({ kind: "network" } as TransportResult)
      .mockResolvedValueOnce({ kind: "timeout" } as TransportResult)
      .mockResolvedValueOnce(response(403, null))
      .mockResolvedValueOnce(response(400, null))
      .mockResolvedValueOnce(response(429, null));

    const service = createHttpPaymentService({ api: makeClient(request) });

    expect(await service.listMyPayments("s1")).toEqual({
      ok: false,
      kind: "unauthorized",
    });
    expect(await service.listMyPayments("s1")).toEqual({
      ok: false,
      kind: "offline",
    });
    expect(await service.listMyPayments("s1")).toEqual({
      ok: false,
      kind: "unavailable",
    });
    expect(await service.listMyPayments("s1")).toEqual({
      ok: false,
      kind: "forbidden",
    });
    expect(await service.listMyPayments("s1")).toEqual({
      ok: false,
      kind: "bad-request",
    });
    expect(await service.listMyPayments("s1")).toEqual({
      ok: false,
      kind: "rate-limited",
    });
  });
});
