import type {
  AuthorizedHttpClient,
  TransportResult,
} from "../../../../shared/transport/http";
import { isPaymentId } from "../../model/payment";
import type {
  PaymentDetailErrorKind,
  PaymentDetailResult,
  PaymentListErrorKind,
  PaymentListQuery,
  PaymentListResult,
  PaymentService,
} from "../../services/contract";
import { createPaymentWorkshopMetadataResolver } from "./metadata";
import {
  parsePaymentItem,
  parsePaymentListPage,
  sortPaymentRecords,
  toPaymentRecord,
} from "./wire";

const PAYMENTS_PATH = "/api/v1/payments";
const LIST_PATH = `${PAYMENTS_PATH}/me`;

export interface HttpPaymentServiceOptions {
  api: AuthorizedHttpClient;
}

function mapListHttpError(status: number | null): PaymentListErrorKind {
  switch (status) {
    case 401:
      return "unauthorized";
    case 403:
      return "forbidden";
    case 400:
    case 422:
      return "bad-request";
    case 429:
      return "rate-limited";
    default:
      return "unavailable";
  }
}

function mapDetailHttpError(status: number | null): PaymentDetailErrorKind {
  switch (status) {
    case 400:
    case 404:
      return "not-found";
    case 401:
      return "unauthorized";
    case 403:
      return "forbidden";
    case 429:
      return "rate-limited";
    default:
      return "unavailable";
  }
}

function buildListPath(query?: PaymentListQuery): string {
  const params = new URLSearchParams();
  if (query?.status) params.set("status", query.status);
  if (query?.cursor) params.set("cursor", query.cursor);
  if (typeof query?.size === "number") params.set("size", String(query.size));
  const qs = params.toString();
  return qs ? `${LIST_PATH}?${qs}` : LIST_PATH;
}

/**
 * HTTP adapter for student payment history and detail reads.
 */
export function createHttpPaymentService(
  options: HttpPaymentServiceOptions,
): PaymentService {
  const { api } = options;
  const metadataResolver = createPaymentWorkshopMetadataResolver(api);

  return {
    async listMyPayments(
      _studentId: string,
      query?: PaymentListQuery,
      signal?: AbortSignal,
    ): Promise<PaymentListResult> {
      const result: TransportResult = await api.request(
        "GET",
        buildListPath(query),
        undefined,
        { auth: true, signal },
      );

      if (result.kind === "network") {
        return { ok: false, kind: "offline" };
      }
      if (result.kind === "timeout") {
        return { ok: false, kind: "unavailable" };
      }

      const { response } = result;
      if (response.status !== 200) {
        return { ok: false, kind: mapListHttpError(response.status) };
      }

      const page = parsePaymentListPage(response.envelope?.data);
      if (!page) {
        return { ok: false, kind: "unavailable" };
      }

      const records = await Promise.all(
        page.items.map(async (item) => {
          const meta = await metadataResolver.resolve(
            item.registration.workshopId,
            signal,
          );
          return toPaymentRecord(item, meta);
        }),
      );

      return {
        ok: true,
        items: sortPaymentRecords(records),
        nextCursor: page.nextCursor,
        hasMore: page.hasMore,
      };
    },

    async getPaymentDetail(
      _studentId: string,
      paymentId: string,
      signal?: AbortSignal,
    ): Promise<PaymentDetailResult> {
      if (!isPaymentId(paymentId)) {
        return { ok: false, kind: "invalid-id" };
      }

      const result: TransportResult = await api.request(
        "GET",
        `${PAYMENTS_PATH}/${encodeURIComponent(paymentId)}`,
        undefined,
        { auth: true, signal },
      );

      if (result.kind === "network") {
        return { ok: false, kind: "offline" };
      }
      if (result.kind === "timeout") {
        return { ok: false, kind: "unavailable" };
      }

      const { response } = result;
      if (response.status !== 200) {
        return { ok: false, kind: mapDetailHttpError(response.status) };
      }

      const item = parsePaymentItem(response.envelope?.data);
      if (!item) {
        return { ok: false, kind: "unavailable" };
      }

      const meta = await metadataResolver.resolve(
        item.registration.workshopId,
        signal,
      );

      return {
        ok: true,
        payment: toPaymentRecord(item, meta),
      };
    },
  };
}
