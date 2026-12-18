import type {
  AuthorizedHttpClient,
  TransportResponse,
  TransportResult,
} from "../../../../shared/transport/http";
import {
  isRegistrationId,
  registrationTotals,
  splitRegistrations,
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
  parseRegistrationDetail,
  parseRegistrationListPage,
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
  | { kind: "session-expired" };

type TransportOutcome =
  | { kind: "ok"; response: TransportResponse }
  | { kind: "offline" }
  | { kind: "error"; status: number | null }
  | { kind: "session-expired" };

/**
 * HTTP adapter for the student wallet read surface plus the shared
 * registration composition used by later registration/payment capabilities.
 *
 * Mutations are completed by their own approved integration tasks; until then
 * they return the same retryable unavailable outcome rather than fabricating
 * server state.
 */
export function createHttpWalletService(
  options: HttpWalletServiceOptions,
): WalletService {
  const { api } = options;
  const clock = options.now ?? (() => Date.now());
  const metadataResolver = createWorkshopMetadataResolver(api);

  const fetchAllSummaries = async (
    signal?: AbortSignal,
  ): Promise<WireListResult> => {
    const items: WireRegistrationSummary[] = [];
    let cursor: string | null = null;

    for (let page = 0; page < MAX_WIRE_PAGES; page++) {
      const params = new URLSearchParams({ size: String(WIRE_PAGE_SIZE) });
      if (cursor) params.set("cursor", cursor);

      const result = await api.request(
        "GET",
        `${LIST_PATH}?${params.toString()}`,
        undefined,
        { auth: true, signal },
      );

      const outcome = classifyTransport(result);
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
    const raw = await fetchAllSummaries(signal);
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
    if (outcome.kind === "error" && isUnavailableDetailStatus(outcome.status)) {
      return { kind: "unavailable" };
    }
    if (outcome.kind !== "ok") return { kind: outcome.kind };

    const wire = parseRegistrationDetail(outcome.response.envelope?.data);
    if (!wire || wire.studentId !== studentId) {
      return { kind: "unavailable" };
    }

    const metadata = await metadataResolver.resolve(wire.workshopId, signal);
    return {
      kind: "ok",
      detail: toRegistrationDetail(wire, metadata),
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

    async findActiveRegistrationForWorkshop(studentId, workshopId) {
      const raw = await fetchAllSummaries();
      if (raw.kind !== "ok") return null;

      const active = raw.items.find(
        (item) =>
          item.workshopId === workshopId &&
          (item.status === "CONFIRMED" || item.status === "PENDING"),
      );
      if (!active) return null;

      const detail = await getRegistration(studentId, active.id);
      return detail.kind === "ok" ? detail.detail : null;
    },

    async registerFreeWorkshop() {
      // Replaced by WFRI-T02; never fabricate a ticket before that mapping.
      return { kind: "unavailable" };
    },

    async reservePaidWorkshop() {
      // Replaced by WPRI-T02; never fabricate a reservation.
      return { kind: "unavailable" };
    },

    async payReservation() {
      // Replaced by WPRI-T03; never confirm payment locally.
      return { kind: "unavailable" };
    },

    async cancelRegistration() {
      // Replaced by WCRI-T02; never fabricate cancellation/refund state.
      return { kind: "unavailable" };
    },

    scenario() {
      // Runtime HTTP services have no DEV review scenarios.
    },
  };
}

function classifyTransport(result: TransportResult): TransportOutcome {
  if (result.kind === "network") return { kind: "offline" };
  if (result.kind === "timeout") return { kind: "error", status: null };

  const { response } = result;
  if (response.status === 401) return { kind: "session-expired" };
  if (response.status !== 200) {
    return { kind: "error", status: response.status };
  }
  return { kind: "ok", response };
}

function isUnavailableDetailStatus(status: number | null): boolean {
  return status === 400 || status === 403 || status === 404;
}
