import { describe, expect, it } from "vitest";
import type {
  AuthorizedHttpClient,
  AuthorizedRequestOptions,
  HttpMethod,
  SessionReader,
  TransportResult,
} from "../../../../shared/transport/http";
import { createHttpWalletService } from "./walletService";

const STUDENT_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_STUDENT_ID = "22222222-2222-4222-8222-222222222222";
const WORKSHOP_ONE = "33333333-3333-4333-8333-333333333331";
const WORKSHOP_TWO = "33333333-3333-4333-8333-333333333332";
const WORKSHOP_THREE = "33333333-3333-4333-8333-333333333333";
const REG_ONE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const REG_TWO = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const REG_THREE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";
const REG_FOUR = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4";
const NOW = Date.parse("2026-12-06T09:00:00Z");

function ok(data: unknown, status = 200): TransportResult {
  return {
    kind: "response",
    response: {
      status,
      retryAfterSeconds: null,
      bodyReadable: true,
      body: { success: true, data },
      envelope: { message: "ok", data: data as Record<string, unknown> },
      problem: null,
    },
  };
}

function failure(status: number): TransportResult {
  return {
    kind: "response",
    response: {
      status,
      retryAfterSeconds: null,
      bodyReadable: false,
      body: undefined,
      envelope: null,
      problem: null,
    },
  };
}

interface RecordedRequest {
  method: HttpMethod;
  path: string;
  body: unknown;
  options?: AuthorizedRequestOptions;
}

function makeSession(overrides: Partial<SessionReader> = {}): SessionReader {
  return {
    user: () => ({ id: STUDENT_ID }),
    accessToken: () => "access-1",
    refreshToken: () => "refresh-1",
    locked: () => false,
    ...overrides,
  };
}

function makeService(
  handler: (
    method: HttpMethod,
    path: string,
    body: unknown,
    options?: AuthorizedRequestOptions,
  ) => TransportResult | Promise<TransportResult>,
  store: SessionReader = makeSession(),
) {
  const requests: RecordedRequest[] = [];
  const api: AuthorizedHttpClient = {
    store,
    async request(method, path, body, options) {
      requests.push({ method, path, body, options });
      return handler(method, path, body, options);
    },
  };
  const service = createHttpWalletService({ api, now: () => NOW });
  return { service, requests, store };
}

function listItem(
  id: string,
  workshopId: string,
  overrides: Record<string, unknown> = {},
) {
  return {
    id,
    workshopId,
    workshopTitle: "Workshop Title",
    workshopStartsAt: "2026-12-07T02:00:00Z",
    workshopEndsAt: "2026-12-07T05:00:00Z",
    status: "CONFIRMED",
    createdAt: "2026-11-26T08:15:00Z",
    ...overrides,
  };
}

function detailWire(overrides: Record<string, unknown> = {}) {
  return {
    id: REG_ONE,
    workshopId: WORKSHOP_ONE,
    workshopTitle: "Design Sprint",
    workshopStartsAt: "2026-12-07T02:00:00Z",
    workshopEndsAt: "2026-12-07T05:00:00Z",
    workshopLocation: "Room B4-101",
    studentId: STUDENT_ID,
    status: "CONFIRMED",
    createdAt: "2026-11-26T08:15:00Z",
    qrPayload: '{"registrationId":"reg-1"}',
    qrSignature: "signature-1",
    qrIssuedAt: "2026-11-26T08:15:05Z",
    ...overrides,
  };
}

function workshopDetail(overrides: Record<string, unknown> = {}) {
  return {
    id: WORKSHOP_ONE,
    slug: "design-sprint",
    title: "Design Sprint",
    timezone: "Asia/Ho_Chi_Minh",
    location: "Room A101",
    ...overrides,
  };
}

const pageOneItems = [
  listItem(REG_ONE, WORKSHOP_ONE, {
    workshopTitle: "Design Sprint",
    workshopStartsAt: "2026-12-07T02:00:00Z",
    workshopEndsAt: "2026-12-07T05:00:00Z",
    createdAt: "2026-11-26T08:15:00Z",
  }),
  listItem(REG_TWO, WORKSHOP_TWO, {
    workshopTitle: "Applied AI Lab",
    status: "PENDING",
    workshopStartsAt: "2026-12-08T02:00:00Z",
    workshopEndsAt: "2026-12-08T05:00:00Z",
    createdAt: "2026-11-25T08:15:00Z",
  }),
];

const pageTwoItems = [
  listItem(REG_THREE, WORKSHOP_ONE, {
    workshopTitle: "Past Design Sprint",
    workshopStartsAt: "2026-11-28T02:00:00Z",
    workshopEndsAt: "2026-11-28T05:00:00Z",
    createdAt: "2026-11-20T08:15:00Z",
  }),
  listItem(REG_FOUR, WORKSHOP_THREE, {
    workshopTitle: "Canceled Future Workshop",
    status: "CANCELED",
    workshopStartsAt: "2026-12-09T02:00:00Z",
    workshopEndsAt: "2026-12-09T05:00:00Z",
    createdAt: "2026-11-19T08:15:00Z",
  }),
];

function listHandler(
  calls: { listPages: number; workshopRequests: string[] },
  options: { workshopOneStatus?: number } = {},
): (
  method: HttpMethod,
  path: string,
  body: unknown,
  requestOptions?: AuthorizedRequestOptions,
) => TransportResult {
  return (_method, path) => {
    if (path.startsWith("/api/v1/registrations/me")) {
      const url = new URL(path, "http://localhost");
      const cursor = url.searchParams.get("cursor");
      calls.listPages += 1;
      if (!cursor) {
        return ok({
          items: pageOneItems,
          cursor: { nextCursor: "cursor-2", hasMore: true },
        });
      }
      return ok({
        items: pageTwoItems,
        cursor: { nextCursor: null, hasMore: false },
      });
    }
    if (path.startsWith("/api/v1/workshops/")) {
      calls.workshopRequests.push(path);
      const id = path.split("/").pop();
      if (id === WORKSHOP_ONE) {
        if (options.workshopOneStatus && options.workshopOneStatus !== 200) {
          return failure(options.workshopOneStatus);
        }
        return ok(workshopDetail());
      }
      return failure(404);
    }
    throw new Error(`Unexpected path ${path}`);
  };
}

describe("HTTP wallet service - list registrations", () => {
  it("follows bounded wire cursors, resolves metadata and applies local tab/totals/paging", async () => {
    const calls = { listPages: 0, workshopRequests: [] as string[] };
    const { service, requests } = makeService(listHandler(calls));

    const first = await service.listRegistrations({
      studentId: STUDENT_ID,
      tab: "upcoming",
      limit: 2,
    });

    expect(first.kind).toBe("ok");
    if (first.kind !== "ok") return;
    expect(first.totals).toEqual({ all: 4, upcoming: 3, past: 1 });
    expect(first.items.map((item) => item.id)).toEqual([REG_ONE, REG_TWO]);
    expect(first.items[0]).toMatchObject({
      id: REG_ONE,
      workshopId: WORKSHOP_ONE,
      slug: "design-sprint",
      title: "Design Sprint",
      timezone: "Asia/Ho_Chi_Minh",
      location: "Room A101",
    });
    // Unpublished/removed workshop falls back to documented defaults.
    expect(first.items[1]).toMatchObject({
      id: REG_TWO,
      workshopId: WORKSHOP_TWO,
      slug: null,
      timezone: "Asia/Ho_Chi_Minh",
      location: "",
    });
    expect(first.nextCursor).toBe("2");

    expect(calls.listPages).toBe(2);
    expect(calls.workshopRequests).toEqual([
      `/api/v1/workshops/${WORKSHOP_ONE}`,
      `/api/v1/workshops/${WORKSHOP_TWO}`,
      `/api/v1/workshops/${WORKSHOP_THREE}`,
    ]);
    const listRequests = requests.filter((request) =>
      request.path.startsWith("/api/v1/registrations/me"),
    );
    expect(listRequests).toHaveLength(2);
    expect(listRequests[0].options).toMatchObject({ auth: true });
    expect(listRequests[0].path).toBe("/api/v1/registrations/me?size=100");
    expect(listRequests[1].path).toBe(
      "/api/v1/registrations/me?size=100&cursor=cursor-2",
    );
    const workshopRequests = requests.filter((request) =>
      request.path.startsWith("/api/v1/workshops/"),
    );
    expect(
      workshopRequests.every((request) => request.options?.auth === false),
    ).toBe(true);

    const second = await service.listRegistrations({
      studentId: STUDENT_ID,
      tab: "upcoming",
      cursor: "2",
      limit: 2,
    });
    expect(second.kind).toBe("ok");
    if (second.kind !== "ok") return;
    expect(second.items.map((item) => item.id)).toEqual([REG_FOUR]);
    expect(second.nextCursor).toBeNull();

    const past = await service.listRegistrations({
      studentId: STUDENT_ID,
      tab: "past",
    });
    expect(past.kind).toBe("ok");
    if (past.kind !== "ok") return;
    expect(past.items.map((item) => item.id)).toEqual([REG_THREE]);
    expect(past.totals).toEqual({ all: 4, upcoming: 3, past: 1 });

    // Metadata requests are cached by workshopId across reads.
    expect(calls.workshopRequests).toEqual([
      `/api/v1/workshops/${WORKSHOP_ONE}`,
      `/api/v1/workshops/${WORKSHOP_TWO}`,
      `/api/v1/workshops/${WORKSHOP_THREE}`,
    ]);
  });

  it("uses the injected clock and falls back on failed metadata lookups", async () => {
    const calls = { listPages: 0, workshopRequests: [] as string[] };
    const { service } = makeService(
      listHandler(calls, { workshopOneStatus: 503 }),
    );

    const result = await service.listRegistrations({
      studentId: STUDENT_ID,
      tab: "upcoming",
    });
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    const one = result.items.find((item) => item.id === REG_ONE);
    expect(one).toMatchObject({
      slug: null,
      timezone: "Asia/Ho_Chi_Minh",
      location: "",
    });
    expect(service.now()).toBe(NOW);

    const before = Date.now();
    const defaultClockService = createHttpWalletService({
      api: {
        store: makeSession(),
        async request() {
          return failure(500);
        },
      },
    });
    expect(defaultClockService.now()).toBeGreaterThanOrEqual(before);
    expect(defaultClockService.now()).toBeLessThanOrEqual(Date.now());
  });

  it("maps list transport, status and malformed-body failures", async () => {
    const network = makeService(() => ({ kind: "network" }));
    await expect(
      network.service.listRegistrations({
        studentId: STUDENT_ID,
        tab: "upcoming",
      }),
    ).resolves.toEqual({ kind: "offline" });

    const timeout = makeService(() => ({ kind: "timeout" }));
    await expect(
      timeout.service.listRegistrations({
        studentId: STUDENT_ID,
        tab: "upcoming",
      }),
    ).resolves.toEqual({ kind: "error" });

    const unauthorized = makeService(() => failure(401));
    await expect(
      unauthorized.service.listRegistrations({
        studentId: STUDENT_ID,
        tab: "upcoming",
      }),
    ).resolves.toEqual({ kind: "session-expired" });

    const serverError = makeService(() => failure(503));
    await expect(
      serverError.service.listRegistrations({
        studentId: STUDENT_ID,
        tab: "upcoming",
      }),
    ).resolves.toEqual({ kind: "error" });

    const malformed = makeService(() => ok({ items: "nope" }));
    await expect(
      malformed.service.listRegistrations({
        studentId: STUDENT_ID,
        tab: "upcoming",
      }),
    ).resolves.toEqual({ kind: "error" });

    const missingNextCursor = makeService(() =>
      ok({
        items: [],
        cursor: { nextCursor: null, hasMore: true },
      }),
    );
    await expect(
      missingNextCursor.service.listRegistrations({
        studentId: STUDENT_ID,
        tab: "upcoming",
      }),
    ).resolves.toEqual({ kind: "error" });

    const malformedItem = makeService(() =>
      ok({
        items: [listItem(REG_ONE, WORKSHOP_ONE, { status: "UNKNOWN" })],
        cursor: { nextCursor: null, hasMore: false },
      }),
    );
    await expect(
      malformedItem.service.listRegistrations({
        studentId: STUDENT_ID,
        tab: "upcoming",
      }),
    ).resolves.toEqual({ kind: "error" });
  });

  it("does not call metadata for an empty successful page", async () => {
    const { service, requests } = makeService((_method, path) => {
      if (path.startsWith("/api/v1/registrations/me")) {
        return ok({
          items: [],
          cursor: { nextCursor: null, hasMore: false },
        });
      }
      throw new Error("unexpected workshop metadata call");
    });

    const result = await service.listRegistrations({
      studentId: STUDENT_ID,
      tab: "upcoming",
    });
    expect(result).toEqual({
      kind: "ok",
      items: [],
      nextCursor: null,
      totals: { all: 0, upcoming: 0, past: 0 },
    });
    expect(requests).toHaveLength(1);
  });

  it("forwards signals to list and metadata requests", async () => {
    const controller = new AbortController();
    const calls = { listPages: 0, workshopRequests: [] as string[] };
    const { service, requests } = makeService(listHandler(calls));

    const result = await service.listRegistrations(
      { studentId: STUDENT_ID, tab: "upcoming" },
      controller.signal,
    );
    expect(result.kind).toBe("ok");
    expect(requests.length).toBeGreaterThan(0);
    // The coalesced page sequence runs without any single caller's
    // signal so one caller aborting cannot poison it for the others;
    // metadata lookups keep the caller's own signal.
    expect(
      requests
        .filter((request) => request.path.startsWith("/api/v1/workshops/"))
        .every((request) => request.options?.signal === controller.signal),
    ).toBe(true);
    expect(
      requests
        .filter((request) =>
          request.path.startsWith("/api/v1/registrations/me"),
        )
        .every((request) => request.options?.signal === undefined),
    ).toBe(true);
  });
});

describe("HTTP wallet service - registration detail", () => {
  it("maps CONFIRMED detail with QR and metadata, without a fabricated price snapshot", async () => {
    const { service, requests } = makeService((_method, path) => {
      if (path === `/api/v1/registrations/${REG_ONE}`) {
        return ok(detailWire());
      }
      if (path === `/api/v1/workshops/${WORKSHOP_ONE}`) {
        return ok(workshopDetail({ location: "Current Public Location" }));
      }
      throw new Error(`Unexpected path ${path}`);
    });

    const result = await service.getRegistration(STUDENT_ID, REG_ONE);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    expect(result.detail).toMatchObject({
      id: REG_ONE,
      workshopId: WORKSHOP_ONE,
      slug: "design-sprint",
      title: "Design Sprint",
      timezone: "Asia/Ho_Chi_Minh",
      location: "Room B4-101",
      status: "CONFIRMED",
      ticket: {
        payload: '{"registrationId":"reg-1"}',
        signature: "signature-1",
        issuedAt: "2026-11-26T08:15:05Z",
      },
    });
    expect(result.detail.priceAtRegistration).toBeUndefined();
    expect(result.detail.currency).toBeUndefined();
    expect(requests[0].options).toMatchObject({ auth: true });
  });

  it("only exposes a ticket for CONFIRMED with all QR fields; falls back location/timezone", async () => {
    const responses = [
      detailWire({ status: "PENDING", workshopLocation: null }),
      detailWire({
        status: "CONFIRMED",
        workshopLocation: null,
        qrSignature: undefined,
      }),
      detailWire({
        status: "CANCELED",
        workshopLocation: null,
        qrPayload: undefined,
        qrSignature: undefined,
        qrIssuedAt: undefined,
      }),
    ];
    const { service } = makeService((_method, path) => {
      if (path.startsWith("/api/v1/registrations/")) {
        return ok(responses.shift());
      }
      return failure(404);
    });

    for (const expectedStatus of ["PENDING", "CONFIRMED", "CANCELED"]) {
      const result = await service.getRegistration(STUDENT_ID, REG_ONE);
      expect(result.kind).toBe("ok");
      if (result.kind !== "ok") return;
      expect(result.detail.status).toBe(expectedStatus);
      expect(result.detail.ticket).toBeNull();
      expect(result.detail).toMatchObject({
        slug: null,
        timezone: "Asia/Ho_Chi_Minh",
        location: "",
      });
    }
  });

  it("collapses malformed, unknown and foreign detail outcomes to unavailable", async () => {
    for (const response of [
      failure(400),
      failure(403),
      failure(404),
      ok({ id: REG_ONE }),
      ok(detailWire({ studentId: OTHER_STUDENT_ID })),
    ]) {
      const { service } = makeService(() => response);
      await expect(
        service.getRegistration(STUDENT_ID, REG_ONE),
      ).resolves.toEqual({ kind: "unavailable" });
    }

    // Malformed ids never reach the wire.
    const malformedIdService = makeService(() => failure(500));
    await expect(
      malformedIdService.service.getRegistration(STUDENT_ID, "bad"),
    ).resolves.toEqual({ kind: "unavailable" });
    expect(malformedIdService.requests).toHaveLength(0);
  });

  it("maps detail auth, offline, timeout and server failures", async () => {
    const cases: [TransportResult, string][] = [
      [{ kind: "network" }, "offline"],
      [{ kind: "timeout" }, "error"],
      [failure(401), "session-expired"],
      [failure(500), "error"],
      [failure(503), "error"],
    ];

    for (const [response, expected] of cases) {
      const { service } = makeService(() => response);
      await expect(
        service.getRegistration(STUDENT_ID, REG_ONE),
      ).resolves.toEqual({ kind: expected });
    }
  });

  it("forwards the detail signal to the detail and metadata requests", async () => {
    const controller = new AbortController();
    const { service, requests } = makeService((_method, path) => {
      if (path.startsWith("/api/v1/registrations/")) {
        return ok(detailWire());
      }
      return ok(workshopDetail());
    });

    await service.getRegistration(STUDENT_ID, REG_ONE, controller.signal);
    expect(requests).toHaveLength(2);
    expect(
      requests.every(
        (request) => request.options?.signal === controller.signal,
      ),
    ).toBe(true);
  });
});

describe("HTTP wallet service - download session and active lookup", () => {
  it("checks the active session state without a network call", async () => {
    let requests = 0;
    const make = (store: SessionReader) => {
      const api: AuthorizedHttpClient = {
        store,
        async request() {
          requests += 1;
          return failure(500);
        },
      };
      return createHttpWalletService({ api });
    };

    await expect(
      make(makeSession()).checkDownloadSession(STUDENT_ID),
    ).resolves.toEqual({ kind: "ok" });
    await expect(
      make(makeSession({ user: () => null })).checkDownloadSession(STUDENT_ID),
    ).resolves.toEqual({ kind: "session-expired" });
    await expect(
      make(makeSession({ refreshToken: () => null })).checkDownloadSession(
        STUDENT_ID,
      ),
    ).resolves.toEqual({ kind: "session-expired" });
    await expect(
      make(
        makeSession({ user: () => ({ id: OTHER_STUDENT_ID }) }),
      ).checkDownloadSession(STUDENT_ID),
    ).resolves.toEqual({ kind: "session-expired" });
    await expect(
      make(makeSession({ locked: () => true })).checkDownloadSession(
        STUDENT_ID,
      ),
    ).resolves.toEqual({ kind: "session-expired" });
    expect(requests).toBe(0);
  });

  it("finds the active registration by workshopId and fetches its detail", async () => {
    const { service, requests } = makeService((_method, path) => {
      if (path.startsWith("/api/v1/registrations/me")) {
        return ok({
          items: [
            listItem(REG_ONE, WORKSHOP_ONE, { status: "CANCELED" }),
            listItem(REG_TWO, WORKSHOP_TWO, {
              status: "PENDING",
              workshopTitle: "Pending Workshop",
            }),
          ],
          cursor: { nextCursor: null, hasMore: false },
        });
      }
      if (path === `/api/v1/registrations/${REG_TWO}`) {
        return ok(
          detailWire({
            id: REG_TWO,
            workshopId: WORKSHOP_TWO,
            workshopTitle: "Pending Workshop",
            status: "PENDING",
            qrPayload: undefined,
            qrSignature: undefined,
            qrIssuedAt: undefined,
          }),
        );
      }
      if (path.startsWith("/api/v1/workshops/")) return failure(404);
      throw new Error(`Unexpected path ${path}`);
    });

    const found = await service.findActiveRegistrationForWorkshop(
      STUDENT_ID,
      WORKSHOP_TWO,
    );
    expect(found).not.toBeNull();
    expect(found?.id).toBe(REG_TWO);
    expect(found?.status).toBe("PENDING");
    expect(found?.ticket).toBeNull();
    expect(
      requests.some(
        (request) => request.path === `/api/v1/registrations/${REG_TWO}`,
      ),
    ).toBe(true);

    await expect(
      service.findActiveRegistrationForWorkshop(STUDENT_ID, WORKSHOP_ONE),
    ).resolves.toBeNull();
    await expect(
      service.findActiveRegistrationForWorkshop(STUDENT_ID, "unknown-workshop"),
    ).resolves.toBeNull();
  });

  it("returns null for active lookup when the list or detail is unavailable", async () => {
    const offline = makeService(() => ({ kind: "network" }));
    await expect(
      offline.service.findActiveRegistrationForWorkshop(
        STUDENT_ID,
        WORKSHOP_ONE,
      ),
    ).resolves.toBeNull();

    const detailUnavailable = makeService((_method, path) => {
      if (path.startsWith("/api/v1/registrations/me")) {
        return ok({
          items: [listItem(REG_ONE, WORKSHOP_ONE)],
          cursor: { nextCursor: null, hasMore: false },
        });
      }
      return failure(404);
    });
    await expect(
      detailUnavailable.service.findActiveRegistrationForWorkshop(
        STUDENT_ID,
        WORKSHOP_ONE,
      ),
    ).resolves.toBeNull();
  });
});

describe("HTTP wallet service - free registration", () => {
  const IDEMPOTENCY_KEY = "55555555-5555-4555-8555-555555555555";

  const freeInput = (overrides: Record<string, unknown> = {}) => ({
    studentId: STUDENT_ID,
    workshopId: WORKSHOP_ONE,
    workshopSlug: "design-sprint",
    workshopTitle: "Design Sprint",
    startsAt: "2026-12-20T02:00:00Z",
    endsAt: "2026-12-20T05:00:00Z",
    timezone: "Asia/Ho_Chi_Minh",
    location: "Room A101",
    price: 0,
    seats: 12,
    idempotencyKey: IDEMPOTENCY_KEY,
    ...overrides,
  });

  const freeWire = (overrides: Record<string, unknown> = {}) => ({
    id: REG_ONE,
    workshopId: WORKSHOP_ONE,
    studentId: STUDENT_ID,
    status: "CONFIRMED",
    createdAt: "2026-12-06T08:15:00Z",
    qrPayload: '{"registrationId":"reg-1"}',
    qrSignature: "signature-1",
    qrIssuedAt: "2026-12-06T08:15:05Z",
    ...overrides,
  });

  const problem = (
    status: number,
    detail: string,
    options: {
      validationErrors?: string[];
      retryAfterSeconds?: number | null;
    } = {},
  ): TransportResult => ({
    kind: "response",
    response: {
      status,
      retryAfterSeconds: options.retryAfterSeconds ?? null,
      bodyReadable: true,
      body: { success: false },
      envelope: null,
      problem: {
        status,
        detail,
        title: detail,
        validationErrors: options.validationErrors,
      },
    },
  });

  it("posts workshopId with the verbatim idempotency key and maps 201 from the workshop snapshot", async () => {
    const { service, requests } = makeService((_method, path) => {
      if (path === "/api/v1/registrations") return ok(freeWire(), 201);
      throw new Error(`Unexpected path ${path}`);
    });

    const result = await service.registerFreeWorkshop(freeInput() as never);

    expect(result.kind).toBe("confirmed");
    if (result.kind !== "confirmed") return;
    expect(result.advisorySeatsRemaining).toBe(11);
    expect(result.registration).toMatchObject({
      id: REG_ONE,
      workshopId: WORKSHOP_ONE,
      slug: "design-sprint",
      title: "Design Sprint",
      startsAt: "2026-12-20T02:00:00Z",
      endsAt: "2026-12-20T05:00:00Z",
      timezone: "Asia/Ho_Chi_Minh",
      location: "Room A101",
      status: "CONFIRMED",
      createdAt: "2026-12-06T08:15:00Z",
      priceAtRegistration: 0,
      ticket: {
        payload: '{"registrationId":"reg-1"}',
        signature: "signature-1",
        issuedAt: "2026-12-06T08:15:05Z",
      },
    });
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      method: "POST",
      path: "/api/v1/registrations",
      body: { workshopId: WORKSHOP_ONE },
    });
    expect(requests[0]?.options).toMatchObject({
      auth: true,
      headers: { "Idempotency-Key": IDEMPOTENCY_KEY },
    });
  });

  it("maps malformed or mismatched 201 bodies to unavailable without fabricating a ticket", async () => {
    for (const wire of [
      freeWire({ qrSignature: undefined }),
      freeWire({ studentId: OTHER_STUDENT_ID }),
      freeWire({ workshopId: WORKSHOP_TWO }),
      freeWire({ status: "PENDING" }),
      { id: REG_ONE },
    ]) {
      const { service } = makeService(() => ok(wire, 201));
      await expect(
        service.registerFreeWorkshop(freeInput() as never),
      ).resolves.toEqual({ kind: "unavailable" });
    }
  });

  it("resolves an already-registered 409 through the active lookup", async () => {
    const { service, requests } = makeService((method, path) => {
      if (method === "POST") {
        return problem(409, "Student is already registered for this workshop.");
      }
      if (path.startsWith("/api/v1/registrations/me")) {
        return ok({
          items: [listItem(REG_TWO, WORKSHOP_ONE)],
          cursor: { nextCursor: null, hasMore: false },
        });
      }
      if (path === `/api/v1/registrations/${REG_TWO}`) {
        return ok(detailWire({ id: REG_TWO }));
      }
      if (path.startsWith("/api/v1/workshops/")) return failure(404);
      throw new Error(`Unexpected path ${path}`);
    });

    await expect(
      service.registerFreeWorkshop(freeInput() as never),
    ).resolves.toEqual({
      kind: "already-registered",
      existingRegistrationId: REG_TWO,
    });
    expect(
      requests.filter((request) => request.method === "POST"),
    ).toHaveLength(1);
  });

  it("classifies 409/422/403/404/429 problem details defensively", async () => {
    const cases: [TransportResult, Record<string, unknown>][] = [
      [
        problem(409, "No seats remaining for this workshop."),
        { kind: "capacity-full" },
      ],
      [
        problem(409, "Request is currently in progress", {
          retryAfterSeconds: 2,
        }),
        { kind: "unavailable" },
      ],
      [problem(409, "Conflicting condition"), { kind: "unavailable" }],
      [
        problem(
          422,
          "Schedule conflict: you have an overlapping active registration",
        ),
        { kind: "schedule-overlap" },
      ],
      [
        problem(422, "Validation failed", {
          validationErrors: ["workshopId: Workshop is not published"],
        }),
        { kind: "not-eligible", reason: "not-published" },
      ],
      [
        problem(422, "Workshop has already started or invalid schedule", {
          validationErrors: ["startsAt: Workshop has already started"],
        }),
        { kind: "not-eligible", reason: "already-started" },
      ],
      [
        problem(422, "Paid workshop registration requires checkout flow"),
        { kind: "not-eligible", reason: "paid-workshop" },
      ],
      [problem(422, "Something else"), { kind: "unavailable" }],
      [
        problem(403, "Student university profile is not linked"),
        { kind: "not-eligible", reason: "forbidden" },
      ],
      [
        problem(404, `Workshop not found: ${WORKSHOP_ONE}`),
        { kind: "not-eligible", reason: "not-published" },
      ],
      [
        problem(429, "Rate limited", { retryAfterSeconds: 7 }),
        { kind: "rate-limited", retryAfterSeconds: 7 },
      ],
      [problem(400, "Bad request"), { kind: "unavailable" }],
      [problem(500, "Internal error"), { kind: "unavailable" }],
      [problem(503, "Unavailable"), { kind: "unavailable" }],
    ];

    for (const [response, expected] of cases) {
      const { service, requests } = makeService(() => response);
      await expect(
        service.registerFreeWorkshop(freeInput() as never),
      ).resolves.toEqual(expected);
      expect(requests).toHaveLength(1);
    }
  });

  it("maps session, offline and timeout outcomes and never retries the mutation itself", async () => {
    const cases: [TransportResult, Record<string, unknown>][] = [
      [{ kind: "network" }, { kind: "offline" }],
      [{ kind: "timeout" }, { kind: "unavailable" }],
      [failure(401), { kind: "session-expired" }],
    ];

    for (const [response, expected] of cases) {
      const { service, requests } = makeService(() => response);
      await expect(
        service.registerFreeWorkshop(freeInput() as never),
      ).resolves.toEqual(expected);
      expect(requests).toHaveLength(1);
    }
  });

  it("forwards the abort signal to the registration request", async () => {
    const controller = new AbortController();
    const { service, requests } = makeService(() => ok(freeWire(), 201));

    await service.registerFreeWorkshop(freeInput() as never, controller.signal);

    expect(requests).toHaveLength(1);
    expect(requests[0]?.options?.signal).toBe(controller.signal);
  });

  it("retries once with a fresh key only when the supplied key previously failed", async () => {
    let posts = 0;
    const { service, requests } = makeService((method, path) => {
      if (method === "POST" && path === "/api/v1/registrations") {
        posts += 1;
        if (posts === 1) {
          return problem(
            409,
            "Idempotency key previously failed; please generate a new idempotency key",
          );
        }
        return ok(freeWire(), 201);
      }
      throw new Error(`Unexpected path ${path}`);
    });

    const result = await service.registerFreeWorkshop(freeInput() as never);

    expect(result.kind).toBe("confirmed");
    const postRequests = requests.filter(
      (request) => request.method === "POST",
    );
    expect(postRequests).toHaveLength(2);
    expect(postRequests[0]?.options?.headers?.["Idempotency-Key"]).toBe(
      IDEMPOTENCY_KEY,
    );
    expect(postRequests[1]?.options?.headers?.["Idempotency-Key"]).not.toBe(
      IDEMPOTENCY_KEY,
    );
    expect(postRequests[1]?.body).toEqual({ workshopId: WORKSHOP_ONE });
  });

  it("surfaces unavailable after one fresh-key retry instead of looping", async () => {
    const { service, requests } = makeService((method, path) => {
      if (method === "POST" && path === "/api/v1/registrations") {
        return problem(
          409,
          "Idempotency key previously failed; please generate a new idempotency key",
        );
      }
      throw new Error(`Unexpected path ${path}`);
    });

    await expect(
      service.registerFreeWorkshop(freeInput() as never),
    ).resolves.toEqual({ kind: "unavailable" });
    expect(
      requests.filter((request) => request.method === "POST"),
    ).toHaveLength(2);
  });

  it("returns the real 422 outcome when the fresh-key retry reaches the use case", async () => {
    let posts = 0;
    const { service } = makeService((method, path) => {
      if (method === "POST" && path === "/api/v1/registrations") {
        posts += 1;
        if (posts === 1) {
          return problem(
            409,
            "Idempotency key previously failed; please generate a new idempotency key",
          );
        }
        return problem(422, "Workshop has already started or invalid schedule");
      }
      throw new Error(`Unexpected path ${path}`);
    });

    await expect(
      service.registerFreeWorkshop(freeInput() as never),
    ).resolves.toEqual({ kind: "not-eligible", reason: "already-started" });
    expect(posts).toBe(2);
  });
});

describe("HTTP wallet service - rate limiting and coalescing", () => {
  const rateLimited = (retryAfterSeconds: number): TransportResult => {
    const result = failure(429);
    if (result.kind === "response") {
      result.response.retryAfterSeconds = retryAfterSeconds;
    }
    return result;
  };

  it("maps list and detail 429 responses to rate-limited with the retry hint", async () => {
    const list = makeService(() => rateLimited(7));
    await expect(
      list.service.listRegistrations({
        studentId: STUDENT_ID,
        tab: "upcoming",
      }),
    ).resolves.toEqual({ kind: "rate-limited", retryAfterSeconds: 7 });

    const detail = makeService(() => rateLimited(3));
    await expect(
      detail.service.getRegistration(STUDENT_ID, REG_ONE),
    ).resolves.toEqual({ kind: "rate-limited", retryAfterSeconds: 3 });
  });

  it("coalesces concurrent registration list reads into one wire sequence", async () => {
    const { service, requests } = makeService((_method, path) => {
      if (path.startsWith("/api/v1/registrations/me")) {
        return ok({
          items: [listItem(REG_ONE, WORKSHOP_ONE)],
          cursor: { nextCursor: null, hasMore: false },
        });
      }
      if (path.startsWith("/api/v1/workshops/")) return failure(404);
      throw new Error(`Unexpected path ${path}`);
    });

    const [first, second] = await Promise.all([
      service.listRegistrations({ studentId: STUDENT_ID, tab: "upcoming" }),
      service.listRegistrations({ studentId: STUDENT_ID, tab: "past" }),
    ]);

    expect(first.kind).toBe("ok");
    expect(second.kind).toBe("ok");
    expect(
      requests.filter((request) =>
        request.path.startsWith("/api/v1/registrations/me"),
      ),
    ).toHaveLength(1);
  });

  it("coalesces concurrent workshop metadata lookups for the same workshop", async () => {
    const { service, requests } = makeService((_method, path) => {
      if (path.startsWith("/api/v1/registrations/")) return ok(detailWire());
      if (path.startsWith("/api/v1/workshops/")) return ok(workshopDetail());
      throw new Error(`Unexpected path ${path}`);
    });

    const [first, second] = await Promise.all([
      service.getRegistration(STUDENT_ID, REG_ONE),
      service.getRegistration(STUDENT_ID, REG_ONE),
    ]);

    expect(first.kind).toBe("ok");
    expect(second.kind).toBe("ok");
    expect(
      requests.filter((request) =>
        request.path.startsWith("/api/v1/workshops/"),
      ),
    ).toHaveLength(1);
  });

  it("does not abort the shared sequence when its only caller aborts", async () => {
    const controller = new AbortController();
    const release: { list?: () => void } = {};
    let listSignal: AbortSignal | undefined;
    const { service } = makeService((_method, path, _body, options) => {
      if (path.startsWith("/api/v1/registrations/me")) {
        return new Promise<TransportResult>((resolve) => {
          listSignal = options?.signal;
          release.list = () =>
            resolve(
              listSignal?.aborted
                ? { kind: "network" }
                : ok({
                    items: [listItem(REG_ONE, WORKSHOP_ONE)],
                    cursor: { nextCursor: null, hasMore: false },
                  }),
            );
        });
      }
      if (path === `/api/v1/registrations/${REG_ONE}`) {
        return options?.signal?.aborted
          ? { kind: "network" }
          : ok(detailWire());
      }
      if (path.startsWith("/api/v1/workshops/")) return failure(404);
      throw new Error(`Unexpected path ${path}`);
    });

    const pending = service.findActiveRegistrationForWorkshop(
      STUDENT_ID,
      WORKSHOP_ONE,
      controller.signal,
    );
    controller.abort();
    release.list?.();

    await expect(pending).resolves.toBeNull();
    expect(listSignal?.aborted ?? false).toBe(false);
  });

  it("survives a StrictMode-style abort followed by a remount subscription", async () => {
    const first = new AbortController();
    const second = new AbortController();
    const release: { list?: () => void } = {};
    let listSignal: AbortSignal | undefined;
    const { service } = makeService((_method, path, _body, options) => {
      if (path.startsWith("/api/v1/registrations/me")) {
        return new Promise<TransportResult>((resolve) => {
          listSignal = options?.signal;
          release.list = () =>
            resolve(
              listSignal?.aborted
                ? { kind: "network" }
                : ok({
                    items: [listItem(REG_ONE, WORKSHOP_ONE)],
                    cursor: { nextCursor: null, hasMore: false },
                  }),
            );
        });
      }
      if (path === `/api/v1/registrations/${REG_ONE}`) {
        return options?.signal?.aborted
          ? { kind: "network" }
          : ok(detailWire());
      }
      if (path.startsWith("/api/v1/workshops/")) return failure(404);
      throw new Error(`Unexpected path ${path}`);
    });

    const firstPending = service.findActiveRegistrationForWorkshop(
      STUDENT_ID,
      WORKSHOP_ONE,
      first.signal,
    );
    first.abort();
    const secondPending = service.findActiveRegistrationForWorkshop(
      STUDENT_ID,
      WORKSHOP_ONE,
      second.signal,
    );
    release.list?.();

    await expect(secondPending).resolves.toMatchObject({ id: REG_ONE });
    await expect(firstPending).resolves.toBeNull();
    expect(listSignal?.aborted ?? false).toBe(false);
  });

  it("keeps the shared sequence alive for other callers when one aborts", async () => {
    const first = new AbortController();
    const second = new AbortController();
    const release: { list?: () => void } = {};
    let listSignal: AbortSignal | undefined;
    const { service } = makeService((_method, path, _body, options) => {
      if (path.startsWith("/api/v1/registrations/me")) {
        return new Promise<TransportResult>((resolve) => {
          listSignal = options?.signal;
          release.list = () =>
            resolve(
              listSignal?.aborted
                ? { kind: "network" }
                : ok({
                    items: [listItem(REG_ONE, WORKSHOP_ONE)],
                    cursor: { nextCursor: null, hasMore: false },
                  }),
            );
        });
      }
      if (path === `/api/v1/registrations/${REG_ONE}`) {
        return options?.signal?.aborted
          ? { kind: "network" }
          : ok(detailWire());
      }
      if (path.startsWith("/api/v1/workshops/")) return failure(404);
      throw new Error(`Unexpected path ${path}`);
    });

    const firstPending = service.findActiveRegistrationForWorkshop(
      STUDENT_ID,
      WORKSHOP_ONE,
      first.signal,
    );
    const secondPending = service.findActiveRegistrationForWorkshop(
      STUDENT_ID,
      WORKSHOP_ONE,
      second.signal,
    );
    first.abort();
    release.list?.();

    await expect(secondPending).resolves.toMatchObject({ id: REG_ONE });
    await expect(firstPending).resolves.toBeNull();
    expect(listSignal?.aborted ?? false).toBe(false);
  });

  describe("cancelRegistration", () => {
    it("sends trimmed reason and Idempotency-Key, strips QR, and maps refund", async () => {
      const { service, requests } = makeService((method, path) => {
        if (
          method === "POST" &&
          path === `/api/v1/registrations/${REG_ONE}/cancel`
        ) {
          return ok({
            id: REG_ONE,
            workshopId: WORKSHOP_ONE,
            studentId: STUDENT_ID,
            status: "CANCELED",
            priceAtRegistration: 150000,
            currency: "VND",
            createdAt: "2026-12-01T10:00:00Z",
            updatedAt: "2026-12-02T10:00:00Z",
            refund: { amount: 150000, currency: "VND" },
          });
        }
        if (method === "GET" && path === `/api/v1/registrations/${REG_ONE}`) {
          return ok({
            ...detailWire({
              status: "CANCELED",
              qrPayload: null,
              qrSignature: null,
              qrIssuedAt: null,
            }),
          });
        }
        if (path.startsWith("/api/v1/workshops/")) return failure(404);
        throw new Error(`Unexpected ${method} ${path}`);
      });

      const result = await service.cancelRegistration({
        studentId: STUDENT_ID,
        registrationId: REG_ONE,
        reason: "  Schedule conflict  ",
        idempotencyKey: "idem-cancel-1",
      });

      expect(requests[0]).toMatchObject({
        method: "POST",
        path: `/api/v1/registrations/${REG_ONE}/cancel`,
        body: { reason: "Schedule conflict" },
        options: {
          auth: true,
          headers: { "Idempotency-Key": "idem-cancel-1" },
        },
      });
      expect(result).toEqual({
        kind: "ok",
        detail: expect.objectContaining({
          id: REG_ONE,
          status: "CANCELED",
          ticket: null,
        }),
        refund: { amount: 150000, currency: "VND" },
      });
    });

    it("reconciles canonical detail on 422 transition rejection", async () => {
      const { service } = makeService((method, path) => {
        if (
          method === "POST" &&
          path === `/api/v1/registrations/${REG_ONE}/cancel`
        ) {
          return {
            kind: "response",
            response: {
              status: 422,
              retryAfterSeconds: null,
              bodyReadable: true,
              body: { detail: "Registration already canceled" },
              envelope: null,
              problem: { detail: "Registration already canceled" },
            },
          };
        }
        if (method === "GET" && path === `/api/v1/registrations/${REG_ONE}`) {
          return ok(
            detailWire({
              status: "CANCELED",
              qrPayload: null,
              qrSignature: null,
              qrIssuedAt: null,
            }),
          );
        }
        if (path.startsWith("/api/v1/workshops/")) return failure(404);
        throw new Error(`Unexpected ${method} ${path}`);
      });

      const result = await service.cancelRegistration({
        studentId: STUDENT_ID,
        registrationId: REG_ONE,
        idempotencyKey: "idem-cancel-2",
      });

      expect(result).toEqual({
        kind: "rejected-transition",
        detail: expect.objectContaining({
          id: REG_ONE,
          status: "CANCELED",
          ticket: null,
        }),
      });
    });

    it("maps 403/404, 409/429, 401, and network errors accurately", async () => {
      let step = 0;
      const responses: TransportResult[] = [
        failure(403),
        failure(404),
        failure(409),
        failure(429),
        failure(401),
        { kind: "network" },
      ];
      const { service } = makeService(() => responses[step++]);

      const input = {
        studentId: STUDENT_ID,
        registrationId: REG_ONE,
        idempotencyKey: "idem-cancel-3",
      };

      expect(await service.cancelRegistration(input)).toEqual({
        kind: "unavailable",
      });
      expect(await service.cancelRegistration(input)).toEqual({
        kind: "unavailable",
      });
      expect(await service.cancelRegistration(input)).toEqual({
        kind: "error",
      });
      expect(await service.cancelRegistration(input)).toEqual({
        kind: "error",
      });
      expect(await service.cancelRegistration(input)).toEqual({
        kind: "session-expired",
      });
      expect(await service.cancelRegistration(input)).toEqual({
        kind: "offline",
      });
    });
  });

  describe("reservePaidWorkshop & payReservation", () => {
    const paidInput = {
      studentId: STUDENT_ID,
      workshopId: WORKSHOP_ONE,
      workshopSlug: "design-sprint",
      workshopTitle: "Design Sprint",
      startsAt: "2026-12-10T09:00:00Z",
      endsAt: "2026-12-10T11:00:00Z",
      timezone: "Asia/Ho_Chi_Minh",
      location: "Room A1",
      price: 150000,
      currency: "VND",
      seats: 10,
      idempotencyKey: "idem-paid-1",
    };

    it("maps 201 PENDING with paymentClientSecret into PaidReservation", async () => {
      const { service, requests } = makeService((method, path) => {
        if (method === "POST" && path === "/api/v1/registrations") {
          return ok(
            {
              id: REG_ONE,
              workshopId: WORKSHOP_ONE,
              studentId: STUDENT_ID,
              status: "PENDING",
              priceAtRegistration: 150000,
              currency: "VND",
              paymentClientSecret: "test-client-secret-handle",
              createdAt: "2026-12-06T08:00:00Z",
            },
            201,
          );
        }
        throw new Error(`Unexpected ${method} ${path}`);
      });

      const result = await service.reservePaidWorkshop(paidInput);

      expect(requests[0]).toMatchObject({
        method: "POST",
        path: "/api/v1/registrations",
        body: { workshopId: WORKSHOP_ONE },
        options: { headers: { "Idempotency-Key": "idem-paid-1" } },
      });
      expect(result).toEqual({
        kind: "reserved",
        reservation: {
          registrationId: REG_ONE,
          workshopId: WORKSHOP_ONE,
          workshopSlug: "design-sprint",
          status: "PENDING",
          priceAtRegistration: 150000,
          currency: "VND",
          createdAt: "2026-12-06T08:00:00Z",
          paymentHandle: "test-client-secret-handle",
        },
      });
    });

    it("maps 409 capacity-full, 422 overlap, 403 forbidden, and 429 rate-limited", async () => {
      let step = 0;
      const problem = (status: number, detail: string): TransportResult => ({
        kind: "response",
        response: {
          status,
          retryAfterSeconds: 30,
          bodyReadable: true,
          body: { detail },
          envelope: null,
          problem: { detail },
        },
      });
      const responses: TransportResult[] = [
        problem(409, "No seats remaining"),
        problem(422, "Schedule overlap detected"),
        problem(403, "Forbidden"),
        problem(429, "Too many requests"),
      ];
      const { service } = makeService(() => responses[step++]);

      expect(await service.reservePaidWorkshop(paidInput)).toEqual({
        kind: "capacity-full",
      });
      expect(await service.reservePaidWorkshop(paidInput)).toEqual({
        kind: "schedule-overlap",
      });
      expect(await service.reservePaidWorkshop(paidInput)).toEqual({
        kind: "not-eligible",
        reason: "forbidden",
      });
      expect(await service.reservePaidWorkshop(paidInput)).toEqual({
        kind: "rate-limited",
        retryAfterSeconds: 30,
      });
    });

    it("reconciles canonical registration status in payReservation", async () => {
      const { service } = makeService((method, path) => {
        if (method === "GET" && path === `/api/v1/registrations/${REG_ONE}`) {
          return ok(detailWire({ status: "CONFIRMED" }));
        }
        if (path.startsWith("/api/v1/workshops/")) return failure(404);
        throw new Error(`Unexpected ${method} ${path}`);
      });

      const result = await service.payReservation({
        studentId: STUDENT_ID,
        registrationId: REG_ONE,
        amount: 150000,
        currency: "VND",
      });

      expect(result).toEqual({
        kind: "confirmed",
        registration: expect.objectContaining({
          id: REG_ONE,
          status: "CONFIRMED",
        }),
        advisorySeatsRemaining: 0,
      });
    });
  });
});
