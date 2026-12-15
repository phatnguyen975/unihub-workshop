import { describe, expect, it, vi } from "vitest";
import type {
  HttpTransport,
  TransportResult,
} from "../../../../shared/transport/http";
import { createHttpWorkshopService } from "./workshopService";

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

const card = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  slug: "design-sprint",
  title: "Design Sprint",
  coverImageUrl: "https://storage.example.test/cover.jpg",
  location: "Room A101",
  startsAt: "2026-11-15T08:00:00Z",
  endsAt: "2026-11-15T12:00:00Z",
  timezone: "Asia/Ho_Chi_Minh",
  price: "250000.00",
  currency: "VND",
  capacity: 80,
  availableSeats: 42,
  priceType: "PAID",
  organizationId: "org-uuid",
};

function transportFor(handler: (path: string) => TransportResult) {
  const get = vi.fn(async (path: string) => handler(path));
  return { transport: { get } as unknown as HttpTransport, get };
}

describe("HTTP workshop service", () => {
  it("maps cards, follows cursor pages and sends contract parameters", async () => {
    const { transport, get } = transportFor((path) => {
      if (path.includes("size=3")) {
        return ok({
          items: [card],
          cursor: { nextCursor: null, hasMore: false },
        });
      }
      if (path.includes("cursor=next-1")) {
        return ok({
          items: [{ ...card, id: "id-2", slug: "ai-lab", title: "AI Lab" }],
          cursor: { nextCursor: null, hasMore: false },
        });
      }
      return ok({
        items: [card],
        cursor: { nextCursor: "next-1", hasMore: true },
      });
    });
    const service = createHttpWorkshopService(transport);

    const result = await service.list(
      {
        query: " design ",
        price: "paid",
        from: "2026-11-20",
        to: "2026-11-01",
      },
      "en",
    );

    expect(result.items.map((item) => item.slug)).toEqual([
      "design-sprint",
      "ai-lab",
    ]);
    expect(result.items[0]).toMatchObject({
      workshopId: card.id,
      title: { en: "Design Sprint", vi: "Design Sprint" },
      price: 250000,
      currency: "VND",
      seats: 42,
      poster: "https://storage.example.test/cover.jpg",
      brochure: null,
      published: true,
    });
    expect(result.featured.map((item) => item.slug)).toEqual(["design-sprint"]);
    const firstPath = get.mock.calls[0][0];
    expect(firstPath).toContain("q=design");
    expect(firstPath).toContain("priceType=PAID");
    expect(firstPath).toContain("size=100");
    // Reversed calendar range normalized; bounds converted via Asia/Ho_Chi_Minh.
    expect(firstPath).toContain("from=2026-10-31T17%3A00%3A00.000Z");
    expect(firstPath).toContain("to=2026-11-20T16%3A59%3A59.999Z");
    expect(get.mock.calls[1][0]).toContain("cursor=next-1");
  });

  it("marks only the unfiltered zero-result list as catalog-empty", async () => {
    const { transport } = transportFor(() =>
      ok({ items: [], cursor: { nextCursor: null, hasMore: false } }),
    );
    const service = createHttpWorkshopService(transport);

    await expect(
      service.list({ query: "", price: "", from: "", to: "" }, "en"),
    ).resolves.toMatchObject({ empty: true, items: [] });
    await expect(
      service.list({ query: "nomatch", price: "", from: "", to: "" }, "en"),
    ).resolves.toMatchObject({ empty: false, items: [] });
  });

  it("degrades featured to empty when only the featured request fails", async () => {
    const { transport } = transportFor((path) =>
      path.includes("size=3")
        ? failure(500)
        : ok({
            items: [card],
            cursor: { nextCursor: null, hasMore: false },
          }),
    );
    const service = createHttpWorkshopService(transport);

    await expect(
      service.list({ query: "", price: "", from: "", to: "" }, "en"),
    ).resolves.toMatchObject({
      featured: [],
      items: [{ slug: "design-sprint" }],
    });
  });

  it("throws when the catalog list itself fails", async () => {
    const { transport } = transportFor(() => failure(429));
    const service = createHttpWorkshopService(transport);

    await expect(
      service.list({ query: "", price: "", from: "", to: "" }, "en"),
    ).rejects.toThrow("Workshop list unavailable");
  });

  it("maps detail speakers in sort order and returns null on 404", async () => {
    const detailData = {
      ...card,
      description: "A hands-on sprint.",
      speakers: [
        { id: "s2", name: "Second Speaker", sortOrder: 1 },
        { id: "s1", name: "First Speaker", sortOrder: 0 },
      ],
    };
    const { transport } = transportFor((path) =>
      path.endsWith("design-sprint") ? ok(detailData) : failure(404),
    );
    const service = createHttpWorkshopService(transport);

    await expect(service.detail("design-sprint")).resolves.toMatchObject({
      description: { en: "A hands-on sprint.", vi: "A hands-on sprint." },
      speakers: [{ name: "First Speaker" }, { name: "Second Speaker" }],
      brochure: null,
    });
    await expect(service.detail("missing")).resolves.toBeNull();
  });

  it("throws on transient detail failure instead of claiming unavailable", async () => {
    const { transport } = transportFor(() => failure(503));
    const service = createHttpWorkshopService(transport);

    await expect(service.detail("design-sprint")).rejects.toThrow(
      "Workshop unavailable",
    );
  });
});
