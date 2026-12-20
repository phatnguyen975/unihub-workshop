import type {
  AuthorizedHttpClient,
  TransportResult,
} from "../../../../shared/transport/http";
import { isRecord, readString } from "../../../../shared/lib/typeGuards";
import type { PaymentWorkshopMetadata } from "./wire";

export const FALLBACK_PAYMENT_WORKSHOP_METADATA: PaymentWorkshopMetadata = {
  title: "Workshop unavailable",
  slug: null,
};

export interface PaymentWorkshopMetadataResolver {
  resolve(
    workshopId: string,
    signal?: AbortSignal,
  ): Promise<PaymentWorkshopMetadata>;
}

const WORKSHOPS_PATH = "/api/v1/workshops";

/**
 * Resolves published workshop title and slug by workshop id with an in-memory
 * per-session cache. Unpublished/deleted workshops and transient lookup
 * failures fall back safely rather than failing payment history reads.
 */
export function createPaymentWorkshopMetadataResolver(
  api: AuthorizedHttpClient,
): PaymentWorkshopMetadataResolver {
  const cache = new Map<string, PaymentWorkshopMetadata>();
  const inFlight = new Map<string, Promise<PaymentWorkshopMetadata>>();

  const fetchMetadata = async (
    workshopId: string,
    signal?: AbortSignal,
  ): Promise<PaymentWorkshopMetadata> => {
    let result: TransportResult;
    try {
      result = await api.request(
        "GET",
        `${WORKSHOPS_PATH}/${encodeURIComponent(workshopId)}`,
        undefined,
        { auth: false, signal },
      );
    } catch {
      return FALLBACK_PAYMENT_WORKSHOP_METADATA;
    }

    if (result.kind !== "response") return FALLBACK_PAYMENT_WORKSHOP_METADATA;
    if (result.response.status === 404) {
      cache.set(workshopId, FALLBACK_PAYMENT_WORKSHOP_METADATA);
      return FALLBACK_PAYMENT_WORKSHOP_METADATA;
    }
    if (result.response.status !== 200)
      return FALLBACK_PAYMENT_WORKSHOP_METADATA;

    const data = result.response.envelope?.data;
    if (!isRecord(data)) return FALLBACK_PAYMENT_WORKSHOP_METADATA;

    const title = readString(data.title);
    if (!title) return FALLBACK_PAYMENT_WORKSHOP_METADATA;

    const metadata: PaymentWorkshopMetadata = {
      title,
      slug: readString(data.slug),
    };
    cache.set(workshopId, metadata);
    return metadata;
  };

  return {
    resolve(workshopId, signal) {
      const cached = cache.get(workshopId);
      if (cached) return Promise.resolve(cached);

      const pending = inFlight.get(workshopId);
      if (pending) return pending;

      const lookup = fetchMetadata(workshopId, signal).finally(() => {
        if (inFlight.get(workshopId) === lookup) {
          inFlight.delete(workshopId);
        }
      });
      inFlight.set(workshopId, lookup);
      return lookup;
    },
  };
}
