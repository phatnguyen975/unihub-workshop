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
