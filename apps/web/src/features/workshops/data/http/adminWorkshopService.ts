import { isRecord, readString } from "@/shared/lib/typeGuards";
import type {
  HttpMethod,
  RequestOptions,
  TransportResult,
} from "@/shared/transport/http";
import {
  ADMIN_WORKSHOP_STATUSES,
  MAX_STAFF_BATCH_SIZE,
  isValidUuid,
  type AdminSpeaker,
  type AdminWorkshopDetail,
  type AdminWorkshopListQuery,
  type AdminWorkshopStatus,
  type AdminWorkshopSummary,
  type AssignedStaffItem,
  type AvailableStaffItem,
  type CancelWorkshopInput,
  type ListAssignedStaffQuery,
  type ListAvailableStaffQuery,
  type MediaAssetType,
  type RescheduleWorkshopInput,
  type UpdatePublishedWorkshopInput,
  type UploadedMedia,
} from "../../model/admin";
import {
  BROCHURE_SUMMARY_STATUSES,
  type BrochureSummaryJob,
  type BrochureSummaryStatus,
} from "../../model/brochure";
import type {
  AdminWorkshopErrorCode,
  AdminWorkshopService,
} from "../../services/adminContract";

const ADMIN_BASE = "/api/v1/admin/workshops";

export interface AdminAuthorizedApi {
  request(
    method: HttpMethod,
    path: string,
    body?: unknown,
    options?: RequestOptions & { auth?: boolean; retryOn401?: boolean },
  ): Promise<TransportResult>;
  postForm(
    path: string,
    formData: FormData,
    options?: RequestOptions & { auth?: boolean; retryOn401?: boolean },
  ): Promise<TransportResult>;
}

export function createHttpAdminWorkshopService(
  api: AdminAuthorizedApi,
): AdminWorkshopService {
  return {
    async list(query: AdminWorkshopListQuery, signal?: AbortSignal) {
      const params = buildListParams(query);
      const path = params.toString()
        ? `${ADMIN_BASE}?${params.toString()}`
        : ADMIN_BASE;
      const result = await api.request("GET", path, undefined, {
        auth: true,
        signal,
      });
      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }
      const { status, envelope, problem } = result.response;
      if (status !== 200) {
        return {
          ok: false,
          code: mapHttpStatus(status),
          detail: problem?.detail,
        };
      }
      const data = envelope?.data;
      if (!isRecord(data) || !Array.isArray(data.items)) {
        return { ok: false, code: "unavailable" };
      }
      const items = data.items
        .map(parseSummary)
        .filter((item): item is AdminWorkshopSummary => item !== null);
      const cursor = isRecord(data.cursor) ? data.cursor : null;
      return {
        ok: true,
        items,
        nextCursor: readString(cursor?.nextCursor) ?? null,
        hasMore: cursor?.hasMore === true,
      };
    },

    async get(id: string, signal?: AbortSignal) {
      if (!isValidUuid(id)) {
        return { ok: false, code: "invalid-id" };
      }
      const result = await api.request(
        "GET",
        `${ADMIN_BASE}/${encodeURIComponent(id.trim())}`,
        undefined,
        { auth: true, signal },
      );
      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }
      const { status, envelope, problem } = result.response;
      if (status !== 200) {
        return {
          ok: false,
          code: mapHttpStatus(status),
          detail: problem?.detail,
        };
      }
      const workshop = parseDetail(envelope?.data);
      if (!workshop) return { ok: false, code: "unavailable" };
      return { ok: true, workshop };
    },

    async saveDraft(input) {
      const payload = {
        ...(input.id ? { id: input.id, version: input.version } : {}),
        title: input.title,
        description: input.description ?? null,
        coverImageUrl: input.coverImageUrl ?? null,
        location: input.location ?? null,
        timezone: input.timezone ?? "Asia/Ho_Chi_Minh",
        startsAt: input.startsAt ?? null,
        endsAt: input.endsAt ?? null,
        capacity: input.capacity ?? null,
        price: input.price ?? 0,
        currency: input.currency ?? "USD",
        speakers: input.speakers.map((s, index) => ({
          name: s.name,
          email: s.email,
          bio: s.bio ?? null,
          avatarUrl: s.avatarUrl ?? null,
          linkedinUrl: s.linkedinUrl ?? null,
          sortOrder: Number.isInteger(s.sortOrder) ? s.sortOrder : index,
        })),
      };
      const result = await api.request(
        "POST",
        `${ADMIN_BASE}/drafts`,
        payload,
        {
          auth: true,
          retryOn401: false,
        },
      );
      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }
      const { status, envelope, problem } = result.response;
      if (status === 200 || status === 201) {
        const workshop = parseDetail(envelope?.data);
        if (!workshop) return { ok: false, code: "unavailable" };
        return { ok: true, workshop, created: status === 201 };
      }
      if (status === 409) {
        const detail = problem?.detail ?? "";
        const lower = detail.toLowerCase();
        const conflictReason = lower.includes("version")
          ? "version"
          : lower.includes("draft") || lower.includes("status")
            ? "status"
            : "unknown";
        return {
          ok: false,
          code: "conflict",
          detail: problem?.detail,
          conflictReason,
        };
      }
      return {
        ok: false,
        code: mapHttpStatus(status),
        detail: problem?.detail,
        validationErrors: problem?.validationErrors,
      };
    },

    async deleteDraft(id: string) {
      if (!isValidUuid(id)) {
        return { ok: false, code: "invalid-id" };
      }
      const result = await api.request(
        "DELETE",
        `${ADMIN_BASE}/${encodeURIComponent(id.trim())}`,
        undefined,
        { auth: true, retryOn401: false },
      );
      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }
      const { status, problem } = result.response;
      if (status === 204 || status === 200) {
        return { ok: true };
      }
      return {
        ok: false,
        code: mapHttpStatus(status),
        detail: problem?.detail,
      };
    },

    async uploadMedia(file: File, type: MediaAssetType, signal?: AbortSignal) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", type);
      const result = await api.postForm(
        `${ADMIN_BASE}/media/upload`,
        formData,
        {
          auth: true,
          signal,
        },
      );
      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }
      const { status, envelope, problem } = result.response;
      if (status !== 200 && status !== 201) {
        return {
          ok: false,
          code: mapHttpStatus(status),
          detail: problem?.detail,
        };
      }
      const media = parseMedia(envelope?.data, type);
      if (!media) return { ok: false, code: "unavailable" };
      return { ok: true, media };
    },

    async publish(id: string, version: number) {
      if (!isValidUuid(id)) {
        return { ok: false, code: "invalid-id" };
      }
      const result = await api.request(
        "PATCH",
        `${ADMIN_BASE}/${encodeURIComponent(id.trim())}/publish`,
        { version },
        { auth: true },
      );
      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }
      const { status, envelope, problem } = result.response;
      if (status !== 200) {
        return {
          ok: false,
          code: mapHttpStatus(status),
          detail: problem?.detail,
          validationErrors: problem?.validationErrors,
        };
      }
      const workshop = parseDetail(envelope?.data);
      if (!workshop) {
        return { ok: false, code: "unavailable" };
      }
      return { ok: true, workshop };
    },

    async updatePublished(input: UpdatePublishedWorkshopInput) {
      if (!isValidUuid(input.id)) {
        return { ok: false, code: "invalid-id" };
      }
      const payload: Record<string, unknown> = {
        version: input.version,
      };
      if (input.title !== undefined) payload.title = input.title;
      if (input.description !== undefined)
        payload.description = input.description;
      if (input.coverImageUrl !== undefined)
        payload.coverImageUrl = input.coverImageUrl;
      if (input.capacity !== undefined) payload.capacity = input.capacity;

      const result = await api.request(
        "PUT",
        `${ADMIN_BASE}/${encodeURIComponent(input.id.trim())}`,
        payload,
        { auth: true },
      );
      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }
      const { status, envelope, problem } = result.response;
      if (status !== 200) {
        return {
          ok: false,
          code: mapHttpStatus(status),
          detail: problem?.detail,
          validationErrors: problem?.validationErrors,
        };
      }
      const workshop = parseDetail(envelope?.data);
      if (!workshop) {
        return { ok: false, code: "unavailable" };
      }
      return { ok: true, workshop };
    },

    async reschedule(input: RescheduleWorkshopInput) {
      if (!isValidUuid(input.id)) {
        return { ok: false, code: "invalid-id" };
      }
      const payload = {
        version: input.version,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
      };
      const result = await api.request(
        "PATCH",
        `${ADMIN_BASE}/${encodeURIComponent(input.id.trim())}/reschedule`,
        payload,
        { auth: true },
      );
      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }
      const { status, envelope, problem } = result.response;
      if (status !== 200) {
        return {
          ok: false,
          code: mapHttpStatus(status),
          detail: problem?.detail,
          validationErrors: problem?.validationErrors,
        };
      }
      const workshop = parseDetail(envelope?.data);
      if (!workshop) {
        return { ok: false, code: "unavailable" };
      }
      return { ok: true, workshop };
    },

    async cancel(input: CancelWorkshopInput) {
      if (!isValidUuid(input.id)) {
        return { ok: false, code: "invalid-id" };
      }
      const trimmedReason = input.reason?.trim();
      const payload: { version: number; reason?: string } = trimmedReason
        ? { version: input.version, reason: trimmedReason }
        : { version: input.version };
      const result = await api.request(
        "PATCH",
        `${ADMIN_BASE}/${encodeURIComponent(input.id.trim())}/cancel`,
        payload,
        { auth: true },
      );
      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }
      const { status, envelope, problem } = result.response;
      if (status !== 200) {
        return {
          ok: false,
          code: mapHttpStatus(status),
          detail: problem?.detail,
          validationErrors: problem?.validationErrors,
        };
      }
      const workshop = parseDetail(envelope?.data);
      if (!workshop) {
        return { ok: false, code: "unavailable" };
      }
      return { ok: true, workshop };
    },

    async listAssignedStaff(
      workshopId: string,
      query?: ListAssignedStaffQuery,
      signal?: AbortSignal,
    ) {
      if (!isValidUuid(workshopId)) {
        return { ok: false, code: "invalid-id" };
      }
      const params = new URLSearchParams();
      if (query?.cursor) params.set("cursor", query.cursor);
      if (typeof query?.size === "number" && query.size > 0) {
        params.set("size", String(Math.min(100, Math.floor(query.size))));
      }
      const base = `${ADMIN_BASE}/${encodeURIComponent(workshopId.trim())}/staff`;
      const path = params.toString() ? `${base}?${params.toString()}` : base;
      const result = await api.request("GET", path, undefined, {
        auth: true,
        signal,
      });
      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }
      const { status, envelope, problem } = result.response;
      if (status !== 200) {
        return {
          ok: false,
          code: mapHttpStatus(status),
          detail: problem?.detail,
        };
      }
      const data = envelope?.data;
      if (!isRecord(data) || !Array.isArray(data.items)) {
        return { ok: false, code: "unavailable" };
      }
      const items = data.items
        .map(parseAssignedStaff)
        .filter((item): item is AssignedStaffItem => item !== null);
      const cursor = isRecord(data.cursor) ? data.cursor : null;
      return {
        ok: true,
        items,
        nextCursor: readString(cursor?.nextCursor) ?? null,
        hasMore: cursor?.hasMore === true,
      };
    },

    async listAvailableStaff(
      workshopId: string,
      query?: ListAvailableStaffQuery,
      signal?: AbortSignal,
    ) {
      if (!isValidUuid(workshopId)) {
        return { ok: false, code: "invalid-id" };
      }
      const params = new URLSearchParams();
      if (query?.q?.trim()) params.set("q", query.q.trim());
      if (query?.cursor) params.set("cursor", query.cursor);
      if (typeof query?.size === "number" && query.size > 0) {
        params.set("size", String(Math.min(100, Math.floor(query.size))));
      }
      const base = `${ADMIN_BASE}/${encodeURIComponent(workshopId.trim())}/staff/available`;
      const path = params.toString() ? `${base}?${params.toString()}` : base;
      const result = await api.request("GET", path, undefined, {
        auth: true,
        signal,
      });
      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }
      const { status, envelope, problem } = result.response;
      if (status !== 200) {
        return {
          ok: false,
          code: mapHttpStatus(status),
          detail: problem?.detail,
          validationErrors: problem?.validationErrors,
        };
      }
      const data = envelope?.data;
      if (!isRecord(data) || !Array.isArray(data.items)) {
        return { ok: false, code: "unavailable" };
      }
      const items = data.items
        .map(parseAvailableStaff)
        .filter((item): item is AvailableStaffItem => item !== null);
      const cursor = isRecord(data.cursor) ? data.cursor : null;
      return {
        ok: true,
        items,
        nextCursor: readString(cursor?.nextCursor) ?? null,
        hasMore: cursor?.hasMore === true,
      };
    },

    async assignStaff(workshopId: string, staffUserIds: string[]) {
      if (!isValidUuid(workshopId)) {
        return { ok: false, code: "invalid-id" };
      }
      const deduped = Array.from(
        new Set(staffUserIds.map((id) => id.trim()).filter(isValidUuid)),
      );
      if (deduped.length === 0 || deduped.length > MAX_STAFF_BATCH_SIZE) {
        return { ok: false, code: "bad-request" };
      }
      const result = await api.request(
        "POST",
        `${ADMIN_BASE}/${encodeURIComponent(workshopId.trim())}/staff`,
        { staffUserIds: deduped },
        { auth: true },
      );
      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }
      const { status, envelope, problem } = result.response;
      if (status !== 201 && status !== 200) {
        return {
          ok: false,
          code: mapHttpStatus(status),
          detail: problem?.detail,
          validationErrors: problem?.validationErrors,
        };
      }
      const data = envelope?.data;
      if (!isRecord(data) || !Array.isArray(data.assignedStaffs)) {
        return { ok: false, code: "unavailable" };
      }
      const assignedStaffs = data.assignedStaffs
        .map(parseAssignedStaff)
        .filter((item): item is AssignedStaffItem => item !== null);
      return {
        ok: true,
        workshopId: readString(data.workshopId) ?? workshopId.trim(),
        assignedStaffs,
      };
    },

    async revokeStaff(workshopId: string, userId: string) {
      if (!isValidUuid(workshopId) || !isValidUuid(userId)) {
        return { ok: false, code: "invalid-id" };
      }
      const result = await api.request(
        "DELETE",
        `${ADMIN_BASE}/${encodeURIComponent(workshopId.trim())}/staff/${encodeURIComponent(userId.trim())}`,
        undefined,
        { auth: true },
      );
      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }
      const { status, problem } = result.response;
      if (status === 204 || status === 200) {
        return { ok: true };
      }
      return {
        ok: false,
        code: mapHttpStatus(status),
        detail: problem?.detail,
        validationErrors: problem?.validationErrors,
      };
    },

    async uploadBrochure(
      workshopId: string,
      file: File,
      signal?: AbortSignal,
    ) {
      if (!isValidUuid(workshopId)) {
        return { ok: false, code: "invalid-id" };
      }
      const formData = new FormData();
      formData.append("file", file);
      const result = await api.postForm(
        `${ADMIN_BASE}/${encodeURIComponent(workshopId.trim())}/brochure`,
        formData,
        { auth: true, signal },
      );
      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }
      const { status, envelope, problem } = result.response;
      if (status !== 202 && status !== 200) {
        return {
          ok: false,
          code: status === 413 ? "validation" : mapHttpStatus(status),
          detail: problem?.detail,
          validationErrors: problem?.validationErrors,
        };
      }
      const data = envelope?.data;
      if (!isRecord(data)) {
        return { ok: false, code: "unavailable" };
      }
      const jobId = readString(data.jobId);
      const brochureId = readString(data.brochureId);
      const createdAt = readString(data.createdAt);
      if (!jobId || !brochureId || !createdAt) {
        return { ok: false, code: "unavailable" };
      }
      return {
        ok: true,
        job: {
          jobId,
          brochureId,
          status: "PROCESSING",
          createdAt,
        },
      };
    },

    async getBrochureSummaryJob(workshopId: string, signal?: AbortSignal) {
      if (!isValidUuid(workshopId)) {
        return { ok: false, code: "invalid-id" };
      }
      const result = await api.request(
        "GET",
        `${ADMIN_BASE}/${encodeURIComponent(workshopId.trim())}/brochure/summary-job`,
        undefined,
        { auth: true, signal },
      );
      if (result.kind !== "response") {
        return {
          ok: false,
          code: result.kind === "network" ? "offline" : "unavailable",
        };
      }
      const { status, envelope, problem } = result.response;
      if (status !== 200) {
        return {
          ok: false,
          code: mapHttpStatus(status),
          detail: problem?.detail,
        };
      }
      const job = parseBrochureSummaryJob(envelope?.data);
      if (!job) {
        return { ok: false, code: "unavailable" };
      }
      return { ok: true, job };
    },
  };
}

function parseBrochureSummaryJob(raw: unknown): BrochureSummaryJob | null {
  if (!isRecord(raw)) return null;
  const jobId = readString(raw.jobId);
  const brochureId = readString(raw.brochureId);
  const workshopId = readString(raw.workshopId);
  const statusText = readString(raw.status)?.toUpperCase();
  const createdAt = readString(raw.createdAt);
  if (
    !jobId ||
    !brochureId ||
    !workshopId ||
    !statusText ||
    !createdAt ||
    !(BROCHURE_SUMMARY_STATUSES as readonly string[]).includes(statusText)
  ) {
    return null;
  }
  const attempts =
    typeof raw.attempts === "number" && Number.isFinite(raw.attempts)
      ? raw.attempts
      : 0;
  const byteSize =
    typeof raw.byteSize === "number" && Number.isFinite(raw.byteSize)
      ? raw.byteSize
      : null;

  return {
    jobId,
    brochureId,
    workshopId,
    status: statusText as BrochureSummaryStatus,
    resultText: readString(raw.resultText) ?? null,
    errorMessage: readString(raw.errorMessage) ?? null,
    attempts,
    completedAt: readString(raw.completedAt) ?? null,
    createdAt,
    fileName: readString(raw.fileName) ?? null,
    byteSize,
    uploadedAt: readString(raw.uploadedAt) ?? null,
  };
}

function buildListParams(query: AdminWorkshopListQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.priceType) params.set("priceType", query.priceType);
  if (query.q?.trim()) params.set("q", query.q.trim());
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.sort) params.set("sort", query.sort);
  if (query.cursor) params.set("cursor", query.cursor);
  if (typeof query.size === "number" && query.size > 0) {
    params.set("size", String(Math.min(100, Math.floor(query.size))));
  }
  return params;
}

function mapHttpStatus(status: number): AdminWorkshopErrorCode {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not-found";
  if (status === 400) return "bad-request";
  if (status === 409) return "conflict";
  if (status === 422) return "validation";
  if (status === 429) return "rate-limited";
  return "unavailable";
}

function readStatus(value: unknown): AdminWorkshopStatus | null {
  const text = readString(value)?.toUpperCase();
  if (!text) return null;
  return (ADMIN_WORKSHOP_STATUSES as readonly string[]).includes(text)
    ? (text as AdminWorkshopStatus)
    : null;
}

function readPrice(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const text = readString(value);
  if (!text) return 0;
  const parsed = Number.parseFloat(text);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function readNullableNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseSummary(raw: unknown): AdminWorkshopSummary | null {
  if (!isRecord(raw)) return null;
  const id = readString(raw.id);
  const title = readString(raw.title);
  const status = readStatus(raw.status);
  const createdAt = readString(raw.createdAt);
  const updatedAt = readString(raw.updatedAt);
  if (!id || !title || !status || !createdAt || !updatedAt) return null;
  return {
    id,
    slug: readString(raw.slug) ?? "",
    title,
    description: readString(raw.description) ?? null,
    coverImageUrl: readString(raw.coverImageUrl) ?? null,
    location: readString(raw.location) ?? null,
    timezone: readString(raw.timezone) ?? "Asia/Ho_Chi_Minh",
    startsAt: readString(raw.startsAt) ?? null,
    endsAt: readString(raw.endsAt) ?? null,
    capacity: readNullableNumber(raw.capacity),
    price: readPrice(raw.price),
    currency: readString(raw.currency) ?? "USD",
    status,
    version: typeof raw.version === "number" ? raw.version : 0,
    speakerCount: typeof raw.speakerCount === "number" ? raw.speakerCount : 0,
    createdAt,
    updatedAt,
  };
}

function parseSpeakers(raw: unknown): AdminSpeaker[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .map((item, idx): AdminSpeaker | null => {
      const name = readString(item.name);
      const email = readString(item.email);
      if (!name || !email) return null;
      return {
        id: readString(item.id) ?? undefined,
        name,
        email,
        bio: readString(item.bio) ?? null,
        avatarUrl: readString(item.avatarUrl) ?? null,
        linkedinUrl: readString(item.linkedinUrl) ?? null,
        sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : idx,
      };
    })
    .filter((item): item is AdminSpeaker => item !== null)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function parseDetail(raw: unknown): AdminWorkshopDetail | null {
  if (!isRecord(raw)) return null;
  const id = readString(raw.id);
  const title = readString(raw.title);
  const status = readStatus(raw.status);
  const createdAt = readString(raw.createdAt);
  const updatedAt = readString(raw.updatedAt);
  if (!id || !title || !status || !createdAt || !updatedAt) return null;
  return {
    id,
    organizationId: readString(raw.organizationId) ?? "",
    title,
    slug: readString(raw.slug) ?? "",
    description: readString(raw.description) ?? null,
    coverImageUrl: readString(raw.coverImageUrl) ?? null,
    location: readString(raw.location) ?? null,
    timezone: readString(raw.timezone) ?? "Asia/Ho_Chi_Minh",
    startsAt: readString(raw.startsAt) ?? null,
    endsAt: readString(raw.endsAt) ?? null,
    capacity: readNullableNumber(raw.capacity),
    price: readPrice(raw.price),
    currency: readString(raw.currency) ?? "USD",
    status,
    version: typeof raw.version === "number" ? raw.version : 0,
    publishedAt: readString(raw.publishedAt) ?? null,
    canceledAt: readString(raw.canceledAt) ?? null,
    createdAt,
    updatedAt,
    speakers: parseSpeakers(raw.speakers),
  };
}

function parseAssignedStaff(raw: unknown): AssignedStaffItem | null {
  if (!isRecord(raw)) return null;
  const userId = readString(raw.userId);
  const fullName = readString(raw.fullName);
  const email = readString(raw.email);
  const assignedAt = readString(raw.assignedAt);
  if (!userId || !fullName || !email || !assignedAt) return null;
  return {
    userId,
    fullName,
    email,
    avatarUrl: readString(raw.avatarUrl) ?? null,
    phoneNumber: readString(raw.phoneNumber) ?? null,
    assignedAt,
  };
}

function parseAvailableStaff(raw: unknown): AvailableStaffItem | null {
  if (!isRecord(raw)) return null;
  const userId = readString(raw.userId);
  const fullName = readString(raw.fullName);
  const email = readString(raw.email);
  if (!userId || !fullName || !email) return null;
  const count =
    typeof raw.activeAssignmentsCount === "number" &&
    Number.isFinite(raw.activeAssignmentsCount)
      ? Math.max(0, Math.floor(raw.activeAssignmentsCount))
      : 0;
  return {
    userId,
    fullName,
    email,
    avatarUrl: readString(raw.avatarUrl) ?? null,
    phoneNumber: readString(raw.phoneNumber) ?? null,
    activeAssignmentsCount: count,
  };
}

function parseMedia(
  raw: unknown,
  fallbackType: MediaAssetType,
): UploadedMedia | null {
  if (!isRecord(raw)) return null;
  const url = readString(raw.url);
  if (!url) return null;
  const rawType = readString(raw.type);
  const type: MediaAssetType =
    rawType === "COVER_IMAGE" || rawType === "SPEAKER_AVATAR"
      ? rawType
      : fallbackType;
  return {
    url,
    fileKey: readString(raw.fileKey) ?? "",
    type,
    size: typeof raw.size === "number" ? raw.size : 0,
    contentType: readString(raw.contentType) ?? "",
  };
}
