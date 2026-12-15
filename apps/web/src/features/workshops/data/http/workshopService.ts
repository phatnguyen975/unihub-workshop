import type { HttpTransport } from "@/shared/transport/http";
import { isRecord, readString } from "@/shared/lib/typeGuards";
import { normalizeDateRange, normalizeSearch } from "../../model/discovery";
import type { Criteria, Workshop } from "../../model/discovery";
import type { WorkshopService } from "../../services/contract";

const LIST_PATH = "/api/v1/workshops";
const PAGE_SIZE = 100;
const MAX_PAGES = 50;

/** Wire DTOs for the public catalog contract; never exported from the feature. */
interface PublicWorkshopCard {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  coverImageUrl?: string | null;
  location: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  price: string;
  currency: string;
  availableSeats: number;
  speakers?: unknown;
}

export function createHttpWorkshopService(
  transport: HttpTransport,
): WorkshopService {
  return {
    async list(criteria) {
      const items = await fetchAllPages(transport, criteria);
      const featured = await fetchFeatured(transport).catch(() => []);
      return {
        empty: isUnfiltered(criteria) && items.length === 0,
        items,
        featured,
      };
    },

    async detail(slug) {
      const result = await transport.get(
        `${LIST_PATH}/${encodeURIComponent(slug)}`,
      );
      if (result.kind !== "response") throw new Error("Workshop unavailable");
      if (result.response.status === 404) return null;
      const data = result.response.envelope?.data;
      if (result.response.status !== 200 || !isRecord(data)) {
        throw new Error("Workshop unavailable");
      }
      return toWorkshop(data, true);
    },
  };
}

async function fetchAllPages(
  transport: HttpTransport,
  criteria: Criteria,
): Promise<Workshop[]> {
  const items: Workshop[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const params = listParams(criteria);
    if (cursor) params.set("cursor", cursor);
    const result = await transport.get(`${LIST_PATH}?${params.toString()}`);
    if (result.kind !== "response")
      throw new Error("Workshop list unavailable");
    if (result.response.status !== 200) {
      throw new Error("Workshop list unavailable");
    }
    const data = result.response.envelope?.data;
    if (!isRecord(data) || !Array.isArray(data.items)) {
      throw new Error("Workshop list unavailable");
    }
    for (const raw of data.items) {
      const workshop = toWorkshop(raw, false);
      if (workshop) items.push(workshop);
    }
    const pageCursor = isRecord(data.cursor) ? data.cursor : null;
    const nextCursor = readString(pageCursor?.nextCursor);
    if (pageCursor?.hasMore !== true || !nextCursor) break;
    cursor = nextCursor;
  }
  return items;
}

async function fetchFeatured(transport: HttpTransport): Promise<Workshop[]> {
  const params = new URLSearchParams({ size: "3", sort: "startsAt,asc" });
  const result = await transport.get(`${LIST_PATH}?${params.toString()}`);
  if (result.kind !== "response" || result.response.status !== 200) {
    throw new Error("Featured workshops unavailable");
  }
  const data = result.response.envelope?.data;
  if (!isRecord(data) || !Array.isArray(data.items)) {
    throw new Error("Featured workshops unavailable");
  }
  return data.items
    .map((raw) => toWorkshop(raw, false))
    .filter((item): item is Workshop => item !== null)
    .slice(0, 3);
}

function listParams(criteria: Criteria): URLSearchParams {
  const params = new URLSearchParams({ size: String(PAGE_SIZE) });
  const query = normalizeSearch(criteria.query);
  if (query) params.set("q", query);
  if (criteria.price === "free") params.set("priceType", "FREE");
  else if (criteria.price === "paid") params.set("priceType", "PAID");
  const range = normalizeDateRange(criteria.from, criteria.to);
  const from = range ? range[0] : criteria.from;
  const to = range ? range[1] : criteria.to;
  const fromBound = dayBound(from, false);
  const toBound = dayBound(to, true);
  if (fromBound) params.set("from", fromBound);
  if (toBound) params.set("to", toBound);
  return params;
}

function isUnfiltered(criteria: Criteria): boolean {
  return (
    normalizeSearch(criteria.query) === "" &&
    !criteria.price &&
    !criteria.from &&
    !criteria.to
  );
}

/**
 * Convert a calendar date in the catalog's event timezone (Asia/Ho_Chi_Minh,
 * used by every published fixture) to the UTC bound the contract accepts.
 */
function dayBound(date: string, endOfDay: boolean): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsed = new Date(
    `${date}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}+07:00`,
  );
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function toWorkshop(raw: unknown, detail: boolean): Workshop | null {
  if (!isRecord(raw)) return null;
  const card = raw as unknown as Partial<PublicWorkshopCard>;
  const id = readString(card.id);
  const slug = readString(card.slug);
  const title = readString(card.title);
  const startsAt = readString(card.startsAt);
  if (!id || !slug || !title || !startsAt) return null;
  const description = readString(card.description);
  return {
    workshopId: id,
    slug,
    poster: readString(card.coverImageUrl) ?? "design",
    title: { en: title, vi: title },
    startsAt,
    endsAt: readString(card.endsAt) ?? startsAt,
    timezone: readString(card.timezone) ?? "Asia/Ho_Chi_Minh",
    price: readPrice(card.price),
    currency: readString(card.currency) ?? "VND",
    seats:
      typeof card.availableSeats === "number" && card.availableSeats > 0
        ? Math.floor(card.availableSeats)
        : 0,
    location: readString(card.location) ?? "",
    published: true,
    speakers: detail ? toSpeakers(card.speakers) : [],
    description: description ? { en: description, vi: description } : null,
    brochure: null,
  };
}

function readPrice(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const text = readString(value);
  if (!text) return 0;
  const parsed = Number.parseFloat(text);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function toSpeakers(value: unknown): { name: string }[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((speaker) => ({
      name: readString(speaker.name) ?? "",
      sortOrder: typeof speaker.sortOrder === "number" ? speaker.sortOrder : 0,
    }))
    .filter((speaker) => speaker.name !== "")
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ name }) => ({ name }));
}
