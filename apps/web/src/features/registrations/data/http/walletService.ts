import {
  readRetryHint,
  type AuthorizedHttpClient,
  type TransportResponse,
  type TransportResult,
} from "../../../../shared/transport/http";
import {
  validateCancellationReason,
  type CancelRegistrationInput,
  type CancelRegistrationResult,
} from "../../model/cancellation";
import {
  createIdempotencyKey,
  type FreeRegistrationInput,
  type FreeRegistrationResult,
} from "../../model/freeRegistration";
import type {
  PaidPaymentInput,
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
  createWorkshopMetadataResolver,
  FALLBACK_WORKSHOP_METADATA,
  type WorkshopMetadata,
} from "./metadata";
import {
  parseCancelRegistration,
  parseFreeRegistration,
  parsePaidRegistration,
  parseRegistrationDetail,
  parseRegistrationListPage,
  toFreeRegistrationDetail,
  toRegistrationDetail,
  toRegistrationSummary,
  type WireRegistrationSummary,
} from "./wire";

const REGISTRATIONS_PATH = "/api/v1/registrations";
const LIST_PATH = `${REGISTRATIONS_PATH}/me`;
const WIRE_PAGE_SIZE = 100;
const MAX_WIRE_PAGES = 50;
const DEFAULT_CLIENT_PAGE_SIZE = 3;

export interface HttpWalletServiceOptions {
  api: AuthorizedHttpClient;
  now?: () => number;
}

type WireListResult =
  | { kind: "ok"; items: WireRegistrationSummary[] }
  | { kind: "error" }
  | { kind: "offline" }
  | { kind: "rate-limited"; retryAfterSeconds: number }
  | { kind: "session-expired" };

type TransportOutcome =
  | { kind: "ok"; response: TransportResponse }
  | { kind: "offline" }
  | { kind: "error"; status: number | null; retryAfterSeconds: number }
  | { kind: "session-expired" };

/**
 * HTTP adapter for the student wallet read surface, free registration, and
 * the shared registration composition used by later payment capabilities.
 *
 * Paid/cancel mutations are completed by their own approved integration
 * tasks; until then they return the same retryable unavailable outcome
 * rather than fabricating server state.
 */
export function createHttpWalletService(
  options: HttpWalletServiceOptions,
): WalletService {
  const { api } = options;
  const clock = options.now ?? (() => Date.now());
  const metadataResolver = createWorkshopMetadataResolver(api);
  const lastKnownDetails = new Map<string, RegistrationDetail>();
  let lastKnownStudentId: string | null = null;

  let summariesInFlight: Promise<WireListResult> | null = null;

  const fetchAllSummariesOnce = async (): Promise<WireListResult> => {
    const items: WireRegistrationSummary[] = [];
    let cursor: string | null = null;

    for (let page = 0; page < MAX_WIRE_PAGES; page++) {
      const params = new URLSearchParams({ size: String(WIRE_PAGE_SIZE) });
      if (cursor) params.set("cursor", cursor);

      const result = await api.request(
        "GET",
        `${LIST_PATH}?${params.toString()}`,
        undefined,
        { auth: true },
      );

      const outcome = classifyTransport(result);
      if (outcome.kind === "error" && outcome.status === 429) {
        return {
          kind: "rate-limited",
          retryAfterSeconds: outcome.retryAfterSeconds,
        };
      }
      if (outcome.kind !== "ok") return { kind: outcome.kind };

      const parsed = parseRegistrationListPage(outcome.response.envelope?.data);
      if (!parsed) return { kind: "error" };

      items.push(...parsed.items);
      if (!parsed.hasMore) return { kind: "ok", items };
      cursor = parsed.nextCursor;

      if (page === MAX_WIRE_PAGES - 1) {
        // Refuse to silently truncate totals or a tab when the wire keeps
        // advertising more pages beyond the bounded read.
        return { kind: "error" };
      }
    }

    return { kind: "error" };
  };

  /**
   * Concurrent readers (wallet list, active-lookup actions) share one
   * in-flight page sequence instead of downloading the same pages in
   * parallel; the slot frees as soon as that sequence settles. The
   * shared sequence deliberately runs without any caller's signal:
   * tying it to one subscriber lets that subscriber's abort (e.g. a
   * StrictMode remount cleanup, which runs before the next effect
   * subscribes) poison the result for every later caller. Callers
   * that no longer care already guard stale results by sequence, and
   * per-caller reads after the list (detail, metadata) still honor
   * their own signal.
   */
  const fetchAllSummaries = (): Promise<WireListResult> => {
    if (!summariesInFlight) {
      const pending = fetchAllSummariesOnce().finally(() => {
        if (summariesInFlight === pending) summariesInFlight = null;
      });
      summariesInFlight = pending;
    }
    return summariesInFlight;
  };

  const resolveMetadata = async (
    workshopIds: readonly string[],
    signal?: AbortSignal,
  ): Promise<Map<string, WorkshopMetadata>> => {
    const unique = [...new Set(workshopIds)];
    const entries = await Promise.all(
      unique.map(
        async (workshopId) =>
          [
            workshopId,
            await metadataResolver.resolve(workshopId, signal),
          ] as const,
      ),
    );
    return new Map(entries);
  };

  const listRegistrations = async (
    query: WalletListQuery,
    signal?: AbortSignal,
  ): Promise<WalletListResult> => {
    const raw = await fetchAllSummaries();
    if (raw.kind !== "ok") return raw;

    const metadata = await resolveMetadata(
      raw.items.map((item) => item.workshopId),
      signal,
    );
    const summaries: RegistrationSummary[] = raw.items.map((item) =>
      toRegistrationSummary(
        item,
        metadata.get(item.workshopId) ?? FALLBACK_WORKSHOP_METADATA,
      ),
    );

    const currentNow = clock();
    const totals = registrationTotals(summaries, currentNow);
    const grouped = splitRegistrations(summaries, currentNow);
    const list = query.tab === "past" ? grouped.past : grouped.upcoming;

    const limit = Math.max(1, query.limit ?? DEFAULT_CLIENT_PAGE_SIZE);
    const parsedOffset = query.cursor ? Number.parseInt(query.cursor, 10) : 0;
    const offset =
      Number.isFinite(parsedOffset) && parsedOffset >= 0 ? parsedOffset : 0;

    const items = list.slice(offset, offset + limit);
    const nextOffset = offset + items.length;
    const nextCursor = nextOffset < list.length ? String(nextOffset) : null;

    return {
      kind: "ok",
      items,
      nextCursor,
      totals,
    };
  };

  const getRegistration = async (
    studentId: string,
    registrationId: string,
    signal?: AbortSignal,
  ): Promise<WalletDetailResult> => {
    if (!isRegistrationId(registrationId)) {
      return { kind: "unavailable" };
    }

    const result = await api.request(
      "GET",
      `${REGISTRATIONS_PATH}/${registrationId}`,
      undefined,
      { auth: true, signal },
    );

    const outcome = classifyTransport(result);
    if (outcome.kind === "error" && outcome.status === 429) {
      return {
        kind: "rate-limited",
        retryAfterSeconds: outcome.retryAfterSeconds,
      };
    }
    if (outcome.kind === "error" && isUnavailableDetailStatus(outcome.status)) {
      return { kind: "unavailable" };
    }
    if (outcome.kind !== "ok") return { kind: outcome.kind };

    const wire = parseRegistrationDetail(outcome.response.envelope?.data);
    if (!wire || wire.studentId !== studentId) {
      return { kind: "unavailable" };
    }

    const metadata = await metadataResolver.resolve(wire.workshopId, signal);
    const detail = toRegistrationDetail(wire, metadata);
    if (lastKnownStudentId !== studentId) {
      lastKnownDetails.clear();
      lastKnownStudentId = studentId;
    }
    lastKnownDetails.set(detail.id, detail);
    return {
      kind: "ok",
      detail,
    };
  };

  const findActiveRegistrationForWorkshop = async (
    studentId: string,
    workshopId: string,
    signal?: AbortSignal,
  ) => {
    const raw = await fetchAllSummaries();
    if (raw.kind !== "ok") return null;

    const active = raw.items.find(
      (item) =>
        item.workshopId === workshopId &&
        (item.status === "CONFIRMED" || item.status === "PENDING"),
    );
    if (!active) return null;

    const detail = await getRegistration(studentId, active.id, signal);
    return detail.kind === "ok" ? detail.detail : null;
  };

  const registerFreeWorkshop = async (
    input: FreeRegistrationInput,
    signal?: AbortSignal,
  ): Promise<FreeRegistrationResult> => {
    if (!input.workshopId || !input.idempotencyKey) {
      return { kind: "unavailable" };
    }

    const sendRegistration = (
      idempotencyKey: string,
    ): Promise<TransportResult> =>
      api.request(
        "POST",
        REGISTRATIONS_PATH,
        { workshopId: input.workshopId },
        {
          auth: true,
          signal,
          headers: { "Idempotency-Key": idempotencyKey },
        },
      );

    let result: TransportResult;
    try {
      result = await sendRegistration(input.idempotencyKey);
    } catch {
      return { kind: "unavailable" };
    }

    // The provider marks a failed attempt's key FAILED and then rejects
    // its reuse with 409 ("previously failed; please generate a new
    // idempotency key"), unlike cancel/attendance flows that reclaim
    // failed keys. That outcome is definitive — no registration was
    // completed under the old key — so retry exactly once with a fresh
    // key, as the provider instructs, and classify that response.
    // Ambiguous outcomes (timeout/network/in-flight) never rotate keys.
    if (
      result.kind === "response" &&
      result.response.status === 409 &&
      problemText(result.response).toLowerCase().includes("previously failed")
    ) {
      try {
        result = await sendRegistration(createIdempotencyKey());
      } catch {
        return { kind: "unavailable" };
      }
    }

    if (result.kind === "network") return { kind: "offline" };
    if (result.kind === "timeout") return { kind: "unavailable" };

    const { response } = result;
    if (response.status === 401) return { kind: "session-expired" };

    if (response.status !== 201) {
      return mapFreeRegistrationFailure(
        response,
        input,
        findActiveRegistrationForWorkshop,
      );
    }

    const wire = parseFreeRegistration(response.envelope?.data, input);
    if (!wire) return { kind: "unavailable" };

    return {
      kind: "confirmed",
      registration: toFreeRegistrationDetail(wire, input),
      // Approved snapshot mapping: the create response carries no seat
      // count, so decrement the loaded advisory snapshot by this seat.
      advisorySeatsRemaining: Math.max(0, input.seats - 1),
    };
  };

  return {
    now: () => clock(),

    listRegistrations,

    getRegistration,

    async checkDownloadSession(studentId): Promise<WalletDownloadCheckResult> {
      const user = api.store.user();
      const locked = api.store.locked?.() ?? false;
      if (
        locked ||
        !user ||
        user.id !== studentId ||
        !api.store.accessToken() ||
        !api.store.refreshToken()
      ) {
        return { kind: "session-expired" };
      }
      return { kind: "ok" };
    },

    findActiveRegistrationForWorkshop,

    registerFreeWorkshop,

    async reservePaidWorkshop(
      input: PaidReservationInput,
      signal?: AbortSignal,
    ): Promise<PaidReservationResult> {
      if (!input.workshopId || !input.idempotencyKey) {
        return { kind: "unavailable" };
      }

      const sendReservation = (
        idempotencyKey: string,
      ): Promise<TransportResult> =>
        api.request(
          "POST",
          REGISTRATIONS_PATH,
          { workshopId: input.workshopId },
          {
            auth: true,
            signal,
            headers: { "Idempotency-Key": idempotencyKey },
          },
        );

      let result: TransportResult;
      try {
        result = await sendReservation(input.idempotencyKey);
      } catch {
        return { kind: "unavailable" };
      }

      if (
        result.kind === "response" &&
        result.response.status === 409 &&
        problemText(result.response).toLowerCase().includes("previously failed")
      ) {
        try {
          result = await sendReservation(createIdempotencyKey());
        } catch {
          return { kind: "unavailable" };
        }
      }

      if (result.kind === "network") return { kind: "offline" };
      if (result.kind === "timeout") return { kind: "unavailable" };

      const { response } = result;
      if (response.status === 401) return { kind: "session-expired" };

      if (response.status === 201 || response.status === 200) {
        const wire = parsePaidRegistration(response.envelope?.data);
        if (!wire || wire.studentId !== input.studentId) {
          return { kind: "unavailable" };
        }
        return {
          kind: "reserved",
          reservation: {
            registrationId: wire.id,
            workshopId: wire.workshopId,
            workshopSlug: input.workshopSlug,
            status: "PENDING",
            priceAtRegistration: wire.priceAtRegistration,
            currency: wire.currency,
            createdAt: wire.createdAt,
            paymentHandle: wire.paymentClientSecret,
          },
        };
      }

      const text = problemText(response).toLowerCase();
      if (response.status === 409) {
        if (text.includes("in progress") || text.includes("in-flight")) {
          return {
            kind: "in-flight",
            retryAfterSeconds: readRetryHint(
              response,
              RATE_LIMIT_FALLBACK_SECONDS,
            ),
          };
        }
        if (text.includes("already registered")) {
          const existing = await findActiveRegistrationForWorkshop(
            input.studentId,
            input.workshopId,
            signal,
          );
          if (existing) {
            return {
              kind: "already-registered",
              registrationStatus:
                existing.status === "PENDING" ? "PENDING" : "CONFIRMED",
              existingRegistrationId: existing.id,
            };
          }
          return {
            kind: "already-registered",
            registrationStatus: "CONFIRMED",
            existingRegistrationId: "",
          };
        }
        if (text.includes("no seats") || text.includes("capacity")) {
          return { kind: "capacity-full" };
        }
        return { kind: "unavailable" };
      }

      if (response.status === 422) {
        if (text.includes("overlap")) {
          return { kind: "schedule-overlap" };
        }
        if (text.includes("not published")) {
          return { kind: "not-eligible", reason: "not-published" };
        }
        if (text.includes("started")) {
          return { kind: "not-eligible", reason: "already-started" };
        }
        if (text.includes("free")) {
          return { kind: "not-eligible", reason: "free-workshop" };
        }
        return { kind: "unavailable" };
      }

      if (response.status === 403) {
        return { kind: "not-eligible", reason: "forbidden" };
      }

      if (response.status === 429) {
        return {
          kind: "rate-limited",
          retryAfterSeconds: readRetryHint(
            response,
            RATE_LIMIT_FALLBACK_SECONDS,
          ),
        };
      }

      return { kind: "unavailable" };
    },

    async payReservation(
      input: PaidPaymentInput,
      signal?: AbortSignal,
    ): Promise<PaymentAttemptResult> {
      const detail = await getRegistration(
        input.studentId,
        input.registrationId,
        signal,
      );
      if (detail.kind === "offline") return { kind: "offline" };
      if (detail.kind === "session-expired") return { kind: "session-expired" };
      if (detail.kind !== "ok") return { kind: "unavailable" };

      if (detail.detail.status === "CONFIRMED") {
        return {
          kind: "confirmed",
          registration: detail.detail,
          advisorySeatsRemaining: 0,
        };
      }
      if (detail.detail.status === "PENDING") {
        return { kind: "pending" };
      }
      return { kind: "failed" };
    },

    async cancelRegistration(
      input: CancelRegistrationInput,
      signal?: AbortSignal,
    ): Promise<CancelRegistrationResult> {
      if (
        !isRegistrationId(input.registrationId) ||
        !input.idempotencyKey
      ) {
        return { kind: "unavailable" };
      }

      const reasonCheck = validateCancellationReason(input.reason ?? "");
      if (!reasonCheck.valid) {
        return { kind: "validation-error" };
      }

      const body =
        reasonCheck.normalized !== undefined
          ? { reason: reasonCheck.normalized }
          : undefined;

      let result: TransportResult;
      try {
        result = await api.request(
          "POST",
          `${REGISTRATIONS_PATH}/${encodeURIComponent(input.registrationId)}/cancel`,
          body,
          {
            auth: true,
            signal,
            headers: { "Idempotency-Key": input.idempotencyKey },
          },
        );
      } catch {
        return { kind: "unavailable" };
      }

      if (result.kind === "network") return { kind: "offline" };
      if (result.kind === "timeout") return { kind: "unavailable" };

      const { response } = result;
      if (response.status === 401) return { kind: "session-expired" };
      if (isUnavailableDetailStatus(response.status)) {
        return { kind: "unavailable" };
      }

      if (response.status === 422) {
        const text = problemText(response).toLowerCase();
        if (text.includes("reason")) {
          return { kind: "validation-error" };
        }
        const reconciled = await getRegistration(
          input.studentId,
          input.registrationId,
          signal,
        );
        return {
          kind: "rejected-transition",
          detail: reconciled.kind === "ok" ? reconciled.detail : null,
        };
      }

      if (response.status === 409 || response.status === 429) {
        return { kind: "error" };
      }

      if (response.status !== 200) {
        return { kind: "unavailable" };
      }

      const parsed = parseCancelRegistration(response.envelope?.data);
      if (!parsed) {
        return { kind: "unavailable" };
      }

      const cached =
        lastKnownStudentId === input.studentId
          ? lastKnownDetails.get(parsed.id)
          : undefined;
      const canonical = await getRegistration(
        input.studentId,
        parsed.id,
        signal,
      );
      const baseDetail =
        canonical.kind === "ok" ? canonical.detail : cached;

      if (!baseDetail) {
        return { kind: "unavailable" };
      }

      const canceledDetail: RegistrationDetail = {
        ...baseDetail,
        status: "CANCELED",
        ticket: null,
      };
      if (lastKnownStudentId !== input.studentId) {
        lastKnownDetails.clear();
        lastKnownStudentId = input.studentId;
      }
      lastKnownDetails.set(canceledDetail.id, canceledDetail);

      return {
        kind: "ok",
        detail: canceledDetail,
        refund: parsed.refund,
      };
    },

    scenario() {
      // Runtime HTTP services have no DEV review scenarios.
    },
  };
}

function classifyTransport(result: TransportResult): TransportOutcome {
  if (result.kind === "network") return { kind: "offline" };
  if (result.kind === "timeout") {
    return {
      kind: "error",
      status: null,
      retryAfterSeconds: RATE_LIMIT_FALLBACK_SECONDS,
    };
  }

  const { response } = result;
  if (response.status === 401) return { kind: "session-expired" };
  if (response.status !== 200) {
    return {
      kind: "error",
      status: response.status,
      retryAfterSeconds: readRetryHint(response, RATE_LIMIT_FALLBACK_SECONDS),
    };
  }
  return { kind: "ok", response };
}

function isUnavailableDetailStatus(status: number | null): boolean {
  return status === 400 || status === 403 || status === 404;
}

const RATE_LIMIT_FALLBACK_SECONDS = 60;

/**
 * Classifies free-registration failures from the RFC 7807 problem payload.
 * Sub-conditions are distinguished by free-text `detail`/`validationErrors`,
 * so matching is defensive (case-insensitive keywords) and anything
 * ambiguous stays a non-success `unavailable` outcome.
 */
async function mapFreeRegistrationFailure(
  response: TransportResponse,
  input: FreeRegistrationInput,
  findActive: (
    studentId: string,
    workshopId: string,
  ) => Promise<{ id: string } | null>,
): Promise<FreeRegistrationResult> {
  const text = problemText(response).toLowerCase();

  switch (response.status) {
    case 403:
      return { kind: "not-eligible", reason: "forbidden" };
    case 404:
      return { kind: "not-eligible", reason: "not-published" };
    case 409: {
      if (text.includes("already registered")) {
        const existing = await findActive(input.studentId, input.workshopId);
        return {
          kind: "already-registered",
          existingRegistrationId: existing?.id ?? null,
        };
      }
      if (text.includes("no seats") || text.includes("capacity")) {
        return { kind: "capacity-full" };
      }
      return { kind: "unavailable" };
    }
    case 422: {
      if (text.includes("overlap") || text.includes("schedule conflict")) {
        return { kind: "schedule-overlap" };
      }
      if (
        text.includes("already started") ||
        text.includes("invalid schedule")
      ) {
        return { kind: "not-eligible", reason: "already-started" };
      }
      if (text.includes("not published")) {
        return { kind: "not-eligible", reason: "not-published" };
      }
      if (text.includes("paid") || text.includes("checkout")) {
        return { kind: "not-eligible", reason: "paid-workshop" };
      }
      return { kind: "unavailable" };
    }
    case 429:
      return {
        kind: "rate-limited",
        retryAfterSeconds: readRetryHint(response, RATE_LIMIT_FALLBACK_SECONDS),
      };
    default:
      return { kind: "unavailable" };
  }
}

function problemText(response: TransportResponse): string {
  const problem = response.problem;
  if (!problem) return "";
  return [
    problem.detail ?? "",
    problem.title ?? "",
    ...(problem.validationErrors ?? []),
  ].join(" ");
}
