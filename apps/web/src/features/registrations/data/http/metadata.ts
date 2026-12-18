import type {
  AuthorizedHttpClient,
  TransportResult,
} from "../../../../shared/transport/http";
import { isRecord, readString } from "../../../../shared/lib/typeGuards";

export interface WorkshopMetadata {
  slug: string | null;
  timezone: string;
  location: string;
}

export const FALLBACK_WORKSHOP_METADATA: WorkshopMetadata = {
  slug: null,
  timezone: "Asia/Ho_Chi_Minh",
  location: "",
};

export interface WorkshopMetadataResolver {
  resolve(workshopId: string, signal?: AbortSignal): Promise<WorkshopMetadata>;
}

const WORKSHOPS_PATH = "/api/v1/workshops";

/**
 * Resolves public workshop display metadata by workshop id with an in-memory
 * cache. Unpublished/removed workshops and transient lookup failures fall back
 * to documented defaults rather than failing the registration read.
 */
export function createWorkshopMetadataResolver(
  api: AuthorizedHttpClient,
): WorkshopMetadataResolver {
  const cache = new Map<string, WorkshopMetadata>();
  const inFlight = new Map<string, Promise<WorkshopMetadata>>();

  const fetchMetadata = async (
    workshopId: string,
    signal?: AbortSignal,
  ): Promise<WorkshopMetadata> => {
    let result: TransportResult;
    try {
      result = await api.request(
        "GET",
        `${WORKSHOPS_PATH}/${encodeURIComponent(workshopId)}`,
        undefined,
        { auth: false, signal },
      );
    } catch {
      return FALLBACK_WORKSHOP_METADATA;
    }

    if (result.kind !== "response") return FALLBACK_WORKSHOP_METADATA;
    if (result.response.status === 404) {
      cache.set(workshopId, FALLBACK_WORKSHOP_METADATA);
      return FALLBACK_WORKSHOP_METADATA;
    }
    if (result.response.status !== 200) return FALLBACK_WORKSHOP_METADATA;

    const data = result.response.envelope?.data;
    if (!isRecord(data)) return FALLBACK_WORKSHOP_METADATA;

    const metadata: WorkshopMetadata = {
      slug: readString(data.slug),
      timezone:
        readString(data.timezone) ?? FALLBACK_WORKSHOP_METADATA.timezone,
      location:
        readString(data.location) ?? FALLBACK_WORKSHOP_METADATA.location,
    };
    cache.set(workshopId, metadata);
    return metadata;
  };

  return {
    resolve(workshopId, signal) {
      const cached = cache.get(workshopId);
      if (cached) return Promise.resolve(cached);

      // Concurrent readers of the same workshop share one lookup instead
      // of bursting duplicate metadata requests on every view load.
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
