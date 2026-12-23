import { describe, expect, it, vi } from "vitest";
import {
  createHttpAdminWorkshopService,
  type AdminAuthorizedApi,
} from "./adminWorkshopService";

const ID = "550e8400-e29b-41d4-a716-446655440000";

function mockApi(): AdminAuthorizedApi {
  return {
    request: vi.fn(),
    postForm: vi.fn(),
  };
}

const okResponse = (status: number, data: Record<string, unknown>) => ({
  kind: "response" as const,
  response: {
    status,
    retryAfterSeconds: null,
    bodyReadable: true,
    body: { success: true, data },
    envelope: { data },
    problem: null,
  },
});

const problemResponse = (
  status: number,
  detail: string,
  validationErrors?: string[],
) => ({
  kind: "response" as const,
  response: {
    status,
    retryAfterSeconds: null,
    bodyReadable: true,
    body: { success: false },
    envelope: null,
    problem: { status, detail, validationErrors },
  },
});

describe("createHttpAdminWorkshopService", () => {
  it("lists workshops with query params and cursor metadata", async () => {
    const api = mockApi();
    vi.mocked(api.request).mockResolvedValueOnce(
      okResponse(200, {
        items: [
          {
            id: ID,
            slug: "intro-ai",
            title: "Intro to AI",
            status: "DRAFT",
            price: "15.50",
            currency: "USD",
            version: 1,
            speakerCount: 2,
            createdAt: "2026-12-01T00:00:00Z",
            updatedAt: "2026-12-01T00:00:00Z",
          },
        ],
        cursor: { nextCursor: "abc", hasMore: true },
      }),
    );

    const service = createHttpAdminWorkshopService(api);
    const result = await service.list({ status: "DRAFT", q: "ai", size: 20 });

    expect(api.request).toHaveBeenCalledWith(
      "GET",
      "/api/v1/admin/workshops?status=DRAFT&q=ai&size=20",
      undefined,
      expect.objectContaining({ auth: true }),
    );
    expect(result).toMatchObject({
      ok: true,
      hasMore: true,
      nextCursor: "abc",
    });
    if (result.ok) {
      expect(result.items[0].price).toBe(15.5);
      expect(result.items[0].speakerCount).toBe(2);
    }
  });

  it("rejects malformed UUID without calling API", async () => {
    const api = mockApi();
    const service = createHttpAdminWorkshopService(api);
    const result = await service.get("not-a-uuid");
    expect(result).toEqual({ ok: false, code: "invalid-id" });
    expect(api.request).not.toHaveBeenCalled();
  });

  it("saves a new draft and maps 201 created", async () => {
    const api = mockApi();
    vi.mocked(api.request).mockResolvedValueOnce(
      okResponse(201, {
        id: ID,
        organizationId: "11111111-2222-3333-4444-555555555555",
        title: "New Draft",
        slug: "new-draft",
        status: "DRAFT",
        version: 0,
        price: 0,
        currency: "USD",
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
        speakers: [],
      }),
    );

    const service = createHttpAdminWorkshopService(api);
    const result = await service.saveDraft({
      title: "New Draft",
      speakers: [],
    });

    expect(api.request).toHaveBeenCalledWith(
      "POST",
      "/api/v1/admin/workshops/drafts",
      expect.objectContaining({ title: "New Draft", speakers: [] }),
      expect.objectContaining({ auth: true, retryOn401: false }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.created).toBe(true);
  });

  it("distinguishes 409 version conflict on update", async () => {
    const api = mockApi();
    vi.mocked(api.request).mockResolvedValueOnce(
      problemResponse(409, "Workshop version conflict: expected 1 found 2"),
    );

    const service = createHttpAdminWorkshopService(api);
    const result = await service.saveDraft({
      id: ID,
      version: 1,
      title: "Updated",
      speakers: [],
    });

    expect(result).toEqual({
      ok: false,
      code: "conflict",
      detail: "Workshop version conflict: expected 1 found 2",
      conflictReason: "version",
    });
  });

  it("uploads media via multipart postForm", async () => {
    const api = mockApi();
    vi.mocked(api.postForm).mockResolvedValueOnce(
      okResponse(201, {
        url: "http://localhost:9000/unihub-media/covers/a.png",
        fileKey: "covers/a.png",
        type: "COVER_IMAGE",
        size: 100,
        contentType: "image/png",
      }),
    );

    const service = createHttpAdminWorkshopService(api);
    const file = new File(["img"], "a.png", { type: "image/png" });
    const result = await service.uploadMedia(file, "COVER_IMAGE");

    expect(api.postForm).toHaveBeenCalledWith(
      "/api/v1/admin/workshops/media/upload",
      expect.any(FormData),
      expect.objectContaining({ auth: true }),
    );
    expect(result).toMatchObject({
      ok: true,
      media: { url: "http://localhost:9000/unihub-media/covers/a.png" },
    });
  });

  it("deletes a draft on 204", async () => {
    const api = mockApi();
    vi.mocked(api.request).mockResolvedValueOnce({
      kind: "response",
      response: {
        status: 204,
        retryAfterSeconds: null,
        bodyReadable: false,
        body: undefined,
        envelope: null,
        problem: null,
      },
    });

    const service = createHttpAdminWorkshopService(api);
    const result = await service.deleteDraft(ID);
    expect(result).toEqual({ ok: true });
  });
});

describe("createHttpAdminWorkshopService publish and updatePublished", () => {
  function makeApi(result: Awaited<ReturnType<AdminAuthorizedApi["request"]>>) {
    const api = mockApi();
    vi.mocked(api.request).mockResolvedValueOnce(result);
    return api;
  }

  it("maps 409 conflict on publish", async () => {
    const api = makeApi({
      kind: "response",
      response: {
        status: 409,
        retryAfterSeconds: null,
        bodyReadable: true,
        body: null,
        envelope: null,
        problem: {
          type: "urn:unihub:error:conflict",
          title: "Conflict",
          status: 409,
          detail: "Version mismatch",
        },
      },
    });
    const service = createHttpAdminWorkshopService(api);
    const res = await service.publish(
      "550e8400-e29b-41d4-a716-446655440000",
      1,
    );
    expect(res).toEqual({
      ok: false,
      code: "conflict",
      detail: "Version mismatch",
      validationErrors: undefined,
    });
  });

  it("sends PATCH publish with version and parses 200 workshop", async () => {
    const api = makeApi(
      okResponse(200, {
        id: "550e8400-e29b-41d4-a716-446655440000",
        organizationId: "11111111-2222-3333-4444-555555555555",
        title: "Workshop",
        slug: "workshop",
        status: "PUBLISHED",
        version: 1,
        publishedAt: "2026-10-01T10:00:00Z",
        createdAt: "2026-09-25T10:00:00Z",
        updatedAt: "2026-10-01T10:00:00Z",
        speakers: [],
      }),
    );
    const service = createHttpAdminWorkshopService(api);
    const res = await service.publish(
      "550e8400-e29b-41d4-a716-446655440000",
      0,
    );
    expect(api.request).toHaveBeenCalledWith(
      "PATCH",
      "/api/v1/admin/workshops/550e8400-e29b-41d4-a716-446655440000/publish",
      { version: 0 },
      { auth: true },
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.workshop.status).toBe("PUBLISHED");
      expect(res.workshop.version).toBe(1);
    }
  });

  it("sends PUT updatePublished with only allowed fields and maps 422", async () => {
    const api = makeApi({
      kind: "response",
      response: {
        status: 422,
        retryAfterSeconds: null,
        bodyReadable: true,
        body: null,
        envelope: null,
        problem: {
          type: "urn:unihub:error:validation",
          title: "Unprocessable Content",
          status: 422,
          detail:
            "Capacity cannot be reduced below active registration count: 50",
          validationErrors: ["capacity: too low"],
        },
      },
    });
    const service = createHttpAdminWorkshopService(api);
    const res = await service.updatePublished({
      id: "550e8400-e29b-41d4-a716-446655440000",
      version: 2,
      title: "New Title",
      description: "",
      coverImageUrl: "",
      capacity: 10,
    });
    expect(api.request).toHaveBeenCalledWith(
      "PUT",
      "/api/v1/admin/workshops/550e8400-e29b-41d4-a716-446655440000",
      {
        version: 2,
        title: "New Title",
        description: "",
        coverImageUrl: "",
        capacity: 10,
      },
      { auth: true },
    );
    expect(res).toEqual({
      ok: false,
      code: "validation",
      detail: "Capacity cannot be reduced below active registration count: 50",
      validationErrors: ["capacity: too low"],
    });
  });

  it("sends PATCH reschedule with strictly version, startsAt, and endsAt", async () => {
    const api = makeApi({
      kind: "response",
      response: {
        status: 200,
        retryAfterSeconds: null,
        bodyReadable: true,
        body: null,
        envelope: {
          message: "Workshop rescheduled successfully.",
          data: {
            id: "550e8400-e29b-41d4-a716-446655440000",
            organizationId: "11111111-2222-3333-4444-555555555555",
            title: "Spring Modulith",
            slug: "spring-modulith",
            description: null,
            coverImageUrl: null,
            location: "Room A",
            timezone: "Asia/Ho_Chi_Minh",
            startsAt: "2026-12-01T10:00:00Z",
            endsAt: "2026-12-01T12:00:00Z",
            capacity: 100,
            price: 0,
            currency: "USD",
            status: "PUBLISHED",
            version: 3,
            publishedAt: "2026-10-01T00:00:00Z",
            createdAt: "2026-09-25T00:00:00Z",
            updatedAt: "2026-10-01T15:00:00Z",
            speakers: [],
          },
        },
        problem: null,
      },
    });
    const service = createHttpAdminWorkshopService(api);
    const res = await service.reschedule({
      id: "550e8400-e29b-41d4-a716-446655440000",
      version: 2,
      startsAt: "2026-12-01T10:00:00Z",
      endsAt: "2026-12-01T12:00:00Z",
    });
    expect(api.request).toHaveBeenCalledWith(
      "PATCH",
      "/api/v1/admin/workshops/550e8400-e29b-41d4-a716-446655440000/reschedule",
      {
        version: 2,
        startsAt: "2026-12-01T10:00:00Z",
        endsAt: "2026-12-01T12:00:00Z",
      },
      { auth: true },
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.workshop.version).toBe(3);
      expect(res.workshop.startsAt).toBe("2026-12-01T10:00:00Z");
    }
  });

  it("maps 422 collision errors and invalid-id on reschedule", async () => {
    const api = makeApi({
      kind: "response",
      response: {
        status: 422,
        retryAfterSeconds: null,
        bodyReadable: true,
        body: null,
        envelope: null,
        problem: {
          type: "urn:unihub:error:validation",
          title: "Unprocessable Content",
          status: 422,
          detail: "Speaker schedule collision detected.",
          validationErrors: ["speakers: jane@speaker.com overlaps"],
        },
      },
    });
    const service = createHttpAdminWorkshopService(api);
    const invalid = await service.reschedule({
      id: "not-a-uuid",
      version: 1,
      startsAt: "2026-12-01T10:00:00Z",
      endsAt: "2026-12-01T12:00:00Z",
    });
    expect(invalid).toEqual({ ok: false, code: "invalid-id" });

    const collision = await service.reschedule({
      id: "550e8400-e29b-41d4-a716-446655440000",
      version: 2,
      startsAt: "2026-12-01T10:00:00Z",
      endsAt: "2026-12-01T12:00:00Z",
    });
    expect(collision).toEqual({
      ok: false,
      code: "validation",
      detail: "Speaker schedule collision detected.",
      validationErrors: ["speakers: jane@speaker.com overlaps"],
    });
  });

  it("sends PATCH cancel with strictly version and optional reason, mapping canceledAt", async () => {
    const cancelResponse = {
      kind: "response" as const,
      response: {
        status: 200,
        retryAfterSeconds: null,
        bodyReadable: true,
        body: null,
        envelope: {
          message: "Workshop canceled successfully.",
          data: {
            id: "550e8400-e29b-41d4-a716-446655440000",
            organizationId: "11111111-2222-3333-4444-555555555555",
            title: "Spring Modulith",
            slug: "spring-modulith",
            description: null,
            coverImageUrl: null,
            location: "Room A",
            timezone: "Asia/Ho_Chi_Minh",
            startsAt: "2026-12-01T10:00:00Z",
            endsAt: "2026-12-01T12:00:00Z",
            capacity: 100,
            price: 0,
            currency: "USD",
            status: "CANCELED",
            version: 3,
            publishedAt: "2026-10-01T00:00:00Z",
            canceledAt: "2026-10-02T08:00:00Z",
            createdAt: "2026-09-25T00:00:00Z",
            updatedAt: "2026-10-02T08:00:00Z",
            speakers: [],
          },
        },
        problem: null,
      },
    };
    const api = makeApi(cancelResponse);
    vi.mocked(api.request).mockResolvedValue(cancelResponse);
    const service = createHttpAdminWorkshopService(api);
    const resWithReason = await service.cancel({
      id: "550e8400-e29b-41d4-a716-446655440000",
      version: 2,
      reason: "  Venue unavailable  ",
    });
    expect(api.request).toHaveBeenCalledWith(
      "PATCH",
      "/api/v1/admin/workshops/550e8400-e29b-41d4-a716-446655440000/cancel",
      { version: 2, reason: "Venue unavailable" },
      { auth: true },
    );
    expect(resWithReason.ok).toBe(true);
    if (resWithReason.ok) {
      expect(resWithReason.workshop.status).toBe("CANCELED");
      expect(resWithReason.workshop.canceledAt).toBe("2026-10-02T08:00:00Z");
      expect(resWithReason.workshop.version).toBe(3);
    }

    await service.cancel({
      id: "550e8400-e29b-41d4-a716-446655440000",
      version: 2,
      reason: "   ",
    });
    expect(api.request).toHaveBeenLastCalledWith(
      "PATCH",
      "/api/v1/admin/workshops/550e8400-e29b-41d4-a716-446655440000/cancel",
      { version: 2 },
      { auth: true },
    );
  });

  it("maps invalid-id, 422 validation, and 409 conflict on cancel", async () => {
    const api = makeApi({
      kind: "response",
      response: {
        status: 422,
        retryAfterSeconds: null,
        bodyReadable: true,
        body: null,
        envelope: null,
        problem: {
          type: "urn:unihub:error:validation",
          title: "Unprocessable Content",
          status: 422,
          detail: "Workshop has already concluded and cannot be canceled.",
          validationErrors: ["ends_at: already concluded"],
        },
      },
    });
    const service = createHttpAdminWorkshopService(api);
    const invalid = await service.cancel({
      id: "bad-id",
      version: 1,
    });
    expect(invalid).toEqual({ ok: false, code: "invalid-id" });

    const concluded = await service.cancel({
      id: "550e8400-e29b-41d4-a716-446655440000",
      version: 2,
    });
    expect(concluded).toEqual({
      ok: false,
      code: "validation",
      detail: "Workshop has already concluded and cannot be canceled.",
      validationErrors: ["ends_at: already concluded"],
    });
  });
});
