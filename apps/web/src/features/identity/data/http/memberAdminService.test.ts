import { describe, expect, it, vi } from "vitest";
import type { TransportResult } from "../../../../shared/transport/http";
import type { AuthorizedApi } from "./api";
import { createHttpMemberAdminService } from "./memberAdminService";

const MEMBER_ID = "550e8400-e29b-41d4-a716-446655440001";
const ORG_ID = "3fa85f64-5717-4562-b3fc-2c963f66afa6";

function makeApi(response: TransportResult): AuthorizedApi {
  return {
    request: vi.fn().mockResolvedValue(response),
    postForm: vi.fn(),
    refresh: vi.fn(),
    store: {} as AuthorizedApi["store"],
  };
}

function jsonResponse(
  status: number,
  body: Record<string, unknown>,
  retryAfterSeconds: number | null = null,
): TransportResult {
  const isSuccess = status >= 200 && status < 300;
  return {
    kind: "response",
    response: {
      status,
      retryAfterSeconds,
      bodyReadable: true,
      body,
      envelope: isSuccess
        ? {
            message:
              typeof body.message === "string" ? body.message : undefined,
            data: body.data as Record<string, unknown> | undefined,
          }
        : null,
      problem: isSuccess
        ? null
        : ((body.error as Record<string, unknown> | undefined) ?? null),
    },
  };
}

describe("createHttpMemberAdminService", () => {
  it("lists members with filters and cursor pagination", async () => {
    const api = makeApi(
      jsonResponse(200, {
        success: true,
        data: {
          items: [
            {
              id: MEMBER_ID,
              email: "alice@techclub.org",
              fullName: "Alice",
              role: "STAFF",
              isActive: true,
              isTemporaryPassword: false,
              createdAt: "2026-08-01T07:00:00Z",
            },
          ],
          cursor: { nextCursor: "abc", hasMore: true },
        },
      }),
    );
    const service = createHttpMemberAdminService(api);
    const result = await service.listMembers({
      role: "STAFF",
      isActive: true,
      q: "alice",
    });

    expect(api.request).toHaveBeenCalledWith(
      "GET",
      "/api/v1/admin/organizations/users?role=STAFF&isActive=true&q=alice",
      undefined,
      { auth: true, signal: undefined },
    );
    expect(result).toEqual({
      ok: true,
      items: [
        {
          id: MEMBER_ID,
          email: "alice@techclub.org",
          fullName: "Alice",
          role: "STAFF",
          phoneNumber: null,
          avatarUrl: null,
          isActive: true,
          isTemporaryPassword: false,
          lastLoginAt: null,
          createdAt: "2026-08-01T07:00:00Z",
        },
      ],
      nextCursor: "abc",
      hasMore: true,
    });
  });

  it("rejects malformed userId without calling the API", async () => {
    const api = makeApi(jsonResponse(200, { success: true }));
    const service = createHttpMemberAdminService(api);
    const result = await service.getMember("not-a-uuid");
    expect(result).toEqual({ ok: false, code: "invalid-id" });
    expect(api.request).not.toHaveBeenCalled();
  });

  it("parses enriched member detail fields", async () => {
    const api = makeApi(
      jsonResponse(200, {
        success: true,
        data: {
          id: MEMBER_ID,
          organizationId: ORG_ID,
          organizationName: "Tech Club",
          email: "student@techclub.org",
          fullName: "Student One",
          role: "STUDENT",
          isActive: true,
          isTemporaryPassword: false,
          studentRecordId: "660e8400-e29b-41d4-a716-446655440009",
          studentNumber: "SE123456",
          studentFaculty: "Software Engineering",
          createdAt: "2026-08-01T07:00:00Z",
          updatedAt: "2026-09-08T10:15:00Z",
        },
      }),
    );
    const service = createHttpMemberAdminService(api);
    const result = await service.getMember(MEMBER_ID);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.member.organizationName).toBe("Tech Club");
      expect(result.member.studentNumber).toBe("SE123456");
      expect(result.member.studentFaculty).toBe("Software Engineering");
    }
  });

  it("maps provision 409 conflict and 422 student-forbidden", async () => {
    const conflictService = createHttpMemberAdminService(
      makeApi(
        jsonResponse(409, {
          success: false,
          error: {
            type: "urn:unihub:error:conflict",
            detail: "An account with this email already exists.",
          },
        }),
      ),
    );
    expect(
      await conflictService.provisionMember({
        email: "dup@techclub.org",
        fullName: "Dup",
        role: "STAFF",
      }),
    ).toEqual({
      ok: false,
      code: "conflict",
      detail: "An account with this email already exists.",
    });

    const forbiddenStudentService = createHttpMemberAdminService(
      makeApi(
        jsonResponse(422, {
          success: false,
          error: {
            type: "urn:unihub:error:student-provisioning-forbidden",
            detail: "STUDENT forbidden",
            validationErrors: ["role: STUDENT role cannot be provisioned"],
          },
        }),
      ),
    );
    expect(
      await forbiddenStudentService.provisionMember({
        email: "s@techclub.org",
        fullName: "S",
        role: "STAFF",
      }),
    ).toEqual({
      ok: false,
      code: "student-forbidden",
      detail: "STUDENT forbidden",
      fieldErrors: ["role: STUDENT role cannot be provisioned"],
    });
  });

  it("maps status 403 self-forbidden and 503 with Retry-After", async () => {
    const selfService = createHttpMemberAdminService(
      makeApi(
        jsonResponse(403, {
          success: false,
          error: {
            type: "urn:unihub:error:self-status-modification-forbidden",
          },
        }),
      ),
    );
    expect(await selfService.updateMemberStatus(MEMBER_ID, false)).toEqual({
      ok: false,
      code: "self-forbidden",
    });

    const unavailableService = createHttpMemberAdminService(
      makeApi(
        jsonResponse(
          503,
          {
            success: false,
            error: { type: "urn:unihub:error:service-unavailable" },
          },
          30,
        ),
      ),
    );
    expect(
      await unavailableService.updateMemberStatus(MEMBER_ID, false),
    ).toEqual({
      ok: false,
      code: "service-unavailable",
      retryAfterSeconds: 30,
    });
  });
});
