import { isRecord, readString } from "../../../../shared/lib/typeGuards";
import {
  isRegistrationId,
  type RegistrationDetail,
  type RegistrationStatus,
  type RegistrationSummary,
  type TicketCredential,
} from "../../model/wallet";
import type { WorkshopMetadata } from "./metadata";

export interface WireRegistrationSummary {
  id: string;
  workshopId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  status: RegistrationStatus;
  createdAt: string;
}

export interface WireRegistrationDetail extends WireRegistrationSummary {
  studentId: string;
  location: string;
  qrPayload: string | null;
  qrSignature: string | null;
  qrIssuedAt: string | null;
}

export interface WireRegistrationPage {
  items: WireRegistrationSummary[];
  nextCursor: string | null;
  hasMore: boolean;
}

export function readRegistrationStatus(
  value: unknown,
): RegistrationStatus | null {
  switch (value) {
    case "PENDING":
    case "CONFIRMED":
    case "CANCELED":
    case "FAILED":
      return value;
    default:
      return null;
  }
}

export function parseRegistrationListPage(
  data: unknown,
): WireRegistrationPage | null {
  if (!isRecord(data) || !Array.isArray(data.items)) return null;
  if (!isRecord(data.cursor) || typeof data.cursor.hasMore !== "boolean") {
    return null;
  }

  const nextCursor = readString(data.cursor.nextCursor);
  const hasMore = data.cursor.hasMore;
  if (hasMore && !nextCursor) return null;

  const items: WireRegistrationSummary[] = [];
  for (const raw of data.items) {
    const item = parseSummary(raw);
    if (!item) return null;
    items.push(item);
  }

  return {
    items,
    nextCursor: hasMore ? nextCursor : null,
    hasMore,
  };
}

export function parseRegistrationDetail(
  data: unknown,
): WireRegistrationDetail | null {
  const summary = parseSummary(data);
  if (!summary || !isRecord(data)) return null;

  const studentId = readString(data.studentId);
  if (!studentId) return null;

  return {
    ...summary,
    studentId,
    location: readString(data.workshopLocation) ?? "",
    qrPayload: readString(data.qrPayload),
    qrSignature: readString(data.qrSignature),
    qrIssuedAt: readString(data.qrIssuedAt),
  };
}

export function toRegistrationSummary(
  wire: WireRegistrationSummary,
  metadata: WorkshopMetadata,
): RegistrationSummary {
  return {
    id: wire.id,
    workshopId: wire.workshopId,
    slug: metadata.slug,
    title: wire.title,
    startsAt: wire.startsAt,
    endsAt: wire.endsAt,
    timezone: metadata.timezone,
    location: metadata.location,
    status: wire.status,
    createdAt: wire.createdAt,
  };
}

export function toRegistrationDetail(
  wire: WireRegistrationDetail,
  metadata: WorkshopMetadata,
): RegistrationDetail {
  return {
    id: wire.id,
    workshopId: wire.workshopId,
    slug: metadata.slug,
    title: wire.title,
    startsAt: wire.startsAt,
    endsAt: wire.endsAt,
    timezone: metadata.timezone,
    location: wire.location !== "" ? wire.location : metadata.location,
    status: wire.status,
    createdAt: wire.createdAt,
    ticket: toTicket(wire),
  };
}

function parseSummary(raw: unknown): WireRegistrationSummary | null {
  if (!isRecord(raw)) return null;

  const id = readString(raw.id);
  const workshopId = readString(raw.workshopId);
  const title = readString(raw.workshopTitle);
  const startsAt = readIso(raw.workshopStartsAt);
  const endsAt = readIso(raw.workshopEndsAt);
  const status = readRegistrationStatus(raw.status);
  const createdAt = readIso(raw.createdAt);

  if (
    !id ||
    !isRegistrationId(id) ||
    !workshopId ||
    !title ||
    !startsAt ||
    !endsAt ||
    !status ||
    !createdAt
  ) {
    return null;
  }

  return {
    id,
    workshopId,
    title,
    startsAt,
    endsAt,
    status,
    createdAt,
  };
}

function readIso(value: unknown): string | null {
  const text = readString(value);
  if (!text || Number.isNaN(Date.parse(text))) return null;
  return text;
}

function toTicket(detail: WireRegistrationDetail): TicketCredential | null {
  if (
    detail.status !== "CONFIRMED" ||
    !detail.qrPayload ||
    !detail.qrSignature ||
    !detail.qrIssuedAt
  ) {
    return null;
  }
  return {
    payload: detail.qrPayload,
    signature: detail.qrSignature,
    issuedAt: detail.qrIssuedAt,
  };
}
