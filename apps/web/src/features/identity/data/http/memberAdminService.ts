import { isRecord, readString } from "../../../../shared/lib/typeGuards";
import type { TransportResult } from "../../../../shared/transport/http";
import {
  isValidUuid,
  type MemberDetail,
  type MemberListQuery,
  type MemberRole,
  type MemberSummary,
  type ProvisionMemberInput,
  type ProvisionableRole,
} from "../../model/members";
import type {
  MemberAdminService,
  MemberDetailResult,
  MemberListResult,
  ProvisionMemberResult,
  UpdateMemberStatusResult,
} from "../../services/memberAdminService";
import type { AuthorizedApi } from "./api";
import { problemType } from "./wire";

const membersPath = "/api/v1/admin/organizations/users";
const roles: readonly MemberRole[] = ["ORGANIZER", "STAFF", "STUDENT"];
const provisionableRoles: readonly ProvisionableRole[] = ["STAFF", "ORGANIZER"];

function parseRetryAfter(
  result: Extract<TransportResult, { kind: "response" }>,
): number | undefined {
  return result.response.retryAfterSeconds ?? undefined;
}

function toMemberSummary(value: unknown): MemberSummary | null {
  if (!isRecord(value)) return null;
  const id = readString(value.id);
  const email = readString(value.email);
  const fullName = readString(value.fullName);
  const role = roles.find((candidate) => candidate === value.role);
  const createdAt = readString(value.createdAt);
  if (!id || !email || !fullName || !role || !createdAt) return null;
  return {
    id,
    email,
    fullName,
    role,
    phoneNumber: readString(value.phoneNumber),
    avatarUrl: readString(value.avatarUrl),
    isActive: value.isActive === true,
    isTemporaryPassword: value.isTemporaryPassword === true,
    lastLoginAt: readString(value.lastLoginAt),
    createdAt,
  };
}

function toMemberDetail(value: unknown): MemberDetail | null {
  const summary = toMemberSummary(value);
  if (!summary || !isRecord(value)) return null;
  const organizationId = readString(value.organizationId);
  const updatedAt = readString(value.updatedAt);
  if (!organizationId || !updatedAt) return null;
  return {
    ...summary,
    organizationId,
    organizationName: readString(value.organizationName),
    studentRecordId: readString(value.studentRecordId),
    studentNumber: readString(value.studentNumber),
    studentFaculty: readString(value.studentFaculty),
    updatedAt,
  };
}

function buildListUrl(query: MemberListQuery): string {
  const params = new URLSearchParams();
  if (query.role) params.set("role", query.role);
  if (typeof query.isActive === "boolean") {
    params.set("isActive", String(query.isActive));
  }
  if (query.q && query.q.trim()) params.set("q", query.q.trim().slice(0, 200));
  if (query.cursor) params.set("cursor", query.cursor);
  if (query.size && query.size > 0) {
    params.set("size", String(Math.min(query.size, 100)));
  }
  const qs = params.toString();
  return qs ? `${membersPath}?${qs}` : membersPath;
}

export function createHttpMemberAdminService(
  api: AuthorizedApi,
): MemberAdminService {
  return {
    async listMembers(query, signal): Promise<MemberListResult> {
      const result = await api.request("GET", buildListUrl(query), undefined, {
        auth: true,
        signal,
      });
      if (result.kind !== "response") {
        return {
          ok: false,
          code:
            result.kind === "network" && !navigator.onLine
              ? "offline"
              : "unavailable",
        };
      }
      const { status, envelope } = result.response;
      if (status === 401) return { ok: false, code: "unauthorized" };
      if (status === 403) return { ok: false, code: "forbidden" };
      if (status === 400) return { ok: false, code: "bad-request" };
      if (status === 429) {
        return {
          ok: false,
          code: "rate-limited",
          retryAfterSeconds: parseRetryAfter(result),
        };
      }
      if (status !== 200 || !isRecord(envelope?.data)) {
        return { ok: false, code: "unavailable" };
      }

      const data = envelope.data;
      const items = Array.isArray(data.items)
        ? data.items
            .map(toMemberSummary)
            .filter((item): item is MemberSummary => item !== null)
        : [];
      const cursor = isRecord(data.cursor) ? data.cursor : null;
      return {
        ok: true,
        items,
        nextCursor: readString(cursor?.nextCursor),
        hasMore: cursor?.hasMore === true,
      };
    },

    async getMember(userId, signal): Promise<MemberDetailResult> {
      if (!isValidUuid(userId)) {
        return { ok: false, code: "invalid-id" };
      }
      const result = await api.request(
        "GET",
        `${membersPath}/${encodeURIComponent(userId)}`,
        undefined,
        { auth: true, signal },
      );
      if (result.kind !== "response") {
        return {
          ok: false,
          code:
            result.kind === "network" && !navigator.onLine
              ? "offline"
              : "unavailable",
        };
      }
      const { status, envelope } = result.response;
      if (status === 401) return { ok: false, code: "unauthorized" };
      if (status === 403) return { ok: false, code: "forbidden" };
      if (status === 400) return { ok: false, code: "invalid-id" };
      if (status === 404) return { ok: false, code: "not-found" };
      if (status === 429) {
        return {
          ok: false,
          code: "rate-limited",
          retryAfterSeconds: parseRetryAfter(result),
        };
      }
      if (status !== 200) return { ok: false, code: "unavailable" };
      const member = toMemberDetail(envelope?.data);
      if (!member) return { ok: false, code: "unavailable" };
      return { ok: true, member };
    },

    async provisionMember(
      input: ProvisionMemberInput,
    ): Promise<ProvisionMemberResult> {
      const payload: Record<string, string> = {
        email: input.email.trim().toLowerCase(),
        fullName: input.fullName.trim(),
        role: input.role,
      };
      const phone = input.phoneNumber?.trim();
      if (phone) payload.phoneNumber = phone;

      const result = await api.request("POST", membersPath, payload, {
        auth: true,
        retryOn401: false,
      });
      if (result.kind !== "response") {
        return {
          ok: false,
          code:
            result.kind === "network" && !navigator.onLine
              ? "offline"
              : "unavailable",
        };
      }
      const { status, problem, envelope } = result.response;
      if (status === 401) return { ok: false, code: "unauthorized" };
      if (status === 403) return { ok: false, code: "forbidden" };
      if (status === 409) {
        return {
          ok: false,
          code: "conflict",
          detail: readString(problem?.detail) ?? undefined,
        };
      }
      if (status === 422) {
        const type = problemType(problem);
        const fieldErrors = Array.isArray(problem?.validationErrors)
          ? problem.validationErrors
          : undefined;
        return {
          ok: false,
          code:
            type === "urn:unihub:error:student-provisioning-forbidden"
              ? "student-forbidden"
              : "validation",
          detail: readString(problem?.detail) ?? undefined,
          fieldErrors,
        };
      }
      if (status === 429) {
        return {
          ok: false,
          code: "rate-limited",
          retryAfterSeconds: parseRetryAfter(result),
        };
      }
      if (status !== 201 || !isRecord(envelope?.data)) {
        return { ok: false, code: "unavailable" };
      }

      const data = envelope.data;
      const userId = readString(data.userId);
      const email = readString(data.email);
      const fullName = readString(data.fullName);
      const organizationId = readString(data.organizationId);
      const role = provisionableRoles.find((r) => r === data.role);
      if (!userId || !email || !fullName || !organizationId || !role) {
        return { ok: false, code: "unavailable" };
      }
      return { ok: true, userId, email, fullName, role, organizationId };
    },

    async updateMemberStatus(
      userId: string,
      isActive: boolean,
    ): Promise<UpdateMemberStatusResult> {
      if (!isValidUuid(userId)) {
        return { ok: false, code: "not-found" };
      }
      const result = await api.request(
        "PATCH",
        `${membersPath}/${encodeURIComponent(userId)}/status`,
        { isActive },
        { auth: true, retryOn401: false },
      );
      if (result.kind !== "response") {
        return {
          ok: false,
          code:
            result.kind === "network" && !navigator.onLine
              ? "offline"
              : "unavailable",
        };
      }
      const { status, problem, envelope } = result.response;
      if (status === 401) return { ok: false, code: "unauthorized" };
      if (status === 403) {
        return {
          ok: false,
          code:
            problemType(problem) ===
            "urn:unihub:error:self-status-modification-forbidden"
              ? "self-forbidden"
              : "forbidden",
        };
      }
      if (status === 404) return { ok: false, code: "not-found" };
      if (status === 422) return { ok: false, code: "validation" };
      if (status === 429) {
        return {
          ok: false,
          code: "rate-limited",
          retryAfterSeconds: parseRetryAfter(result),
        };
      }
      if (status === 503) {
        return {
          ok: false,
          code: "service-unavailable",
          retryAfterSeconds: parseRetryAfter(result),
        };
      }
      if (status !== 200 || !isRecord(envelope?.data)) {
        return { ok: false, code: "unavailable" };
      }

      const data = envelope.data;
      const updatedUserId = readString(data.userId);
      const updatedAt = readString(data.updatedAt);
      if (
        !updatedUserId ||
        typeof data.isActive !== "boolean" ||
        !updatedAt
      ) {
        return { ok: false, code: "unavailable" };
      }
      return {
        ok: true,
        userId: updatedUserId,
        isActive: data.isActive,
        updatedAt,
      };
    },
  };
}
