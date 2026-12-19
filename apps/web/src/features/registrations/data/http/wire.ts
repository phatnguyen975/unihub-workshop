import { isRecord, readString } from "../../../../shared/lib/typeGuards";
import type { CancelRegistrationRefund } from "../../model/cancellation";
import type { FreeRegistrationInput } from "../../model/freeRegistration";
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

/** Wire shape of the `POST /api/v1/registrations` free-branch 201 response. */
export interface WireFreeRegistration {
  id: string;
  workshopId: string;
  studentId: string;
  createdAt: string;
  qrPayload: string;
  qrSignature: string;
  qrIssuedAt: string;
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
  if (!isRecord(data)) return null;
  const summary = parseSummary(data);
  if (!summary) return null;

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
  const summary = toRegistrationSummary(wire, {
    ...metadata,
    location: wire.location || metadata.location,
  });
  return {
    ...summary,
    ticket: toTicket(wire),
  };
}

/**
 * Parses the free-branch creation response. It only carries registration
 * identity and QR material, so the caller must verify it belongs to the
 * requested student/workshop before composing the client detail.
 */
export function parseFreeRegistration(
  data: unknown,
  input: Pick<FreeRegistrationInput, "studentId" | "workshopId">,
): WireFreeRegistration | null {
  if (!isRecord(data)) return null;

  const id = readString(data.id);
  const workshopId = readString(data.workshopId);
  const studentId = readString(data.studentId);
  const createdAt = readIso(data.createdAt);
  const qrPayload = readString(data.qrPayload);
  const qrSignature = readString(data.qrSignature);
  const qrIssuedAt = readIso(data.qrIssuedAt);

  if (
    !id ||
    !isRegistrationId(id) ||
    workshopId !== input.workshopId ||
    studentId !== input.studentId ||
    data.status !== "CONFIRMED" ||
    !createdAt ||
    !qrPayload ||
    !qrSignature ||
    !qrIssuedAt
  ) {
    return null;
  }

  return {
    id,
    workshopId,
    studentId,
    createdAt,
    qrPayload,
    qrSignature,
    qrIssuedAt,
  };
}

/**
 * Composes the accepted client detail from the creation response plus the
 * workshop snapshot loaded before registration (the wire response carries
 * no title/schedule/timezone/location fields).
 */
export function toFreeRegistrationDetail(
  wire: WireFreeRegistration,
  input: FreeRegistrationInput,
): RegistrationDetail {
  return {
    id: wire.id,
    workshopId: wire.workshopId,
    slug: input.workshopSlug,
    title: input.workshopTitle,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    timezone: input.timezone,
    location: input.location,
    status: "CONFIRMED",
    createdAt: wire.createdAt,
    priceAtRegistration: 0,
    ticket: {
      payload: wire.qrPayload,
      signature: wire.qrSignature,
      issuedAt: wire.qrIssuedAt,
    },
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

export interface WirePaidRegistration {
  id: string;
  workshopId: string;
  studentId: string;
  status: "PENDING";
  priceAtRegistration: number;
  currency: string;
  paymentClientSecret: string;
  createdAt: string;
}

export function parsePaidRegistration(
  raw: unknown,
): WirePaidRegistration | null {
  if (!isRecord(raw)) return null;

  const id = readString(raw.id);
  const workshopId = readString(raw.workshopId);
  const studentId = readString(raw.studentId);
  const status = readString(raw.status);
  const priceAtRegistration = readNumber(raw.priceAtRegistration);
  const currency = readString(raw.currency);
  const paymentClientSecret = readString(raw.paymentClientSecret);
  const createdAt = readIso(raw.createdAt);

  if (
    !id ||
    !isRegistrationId(id) ||
    !workshopId ||
    !studentId ||
    status !== "PENDING" ||
    priceAtRegistration === null ||
    !currency ||
    !paymentClientSecret ||
    !createdAt
  ) {
    return null;
  }

  return {
    id,
    workshopId,
    studentId,
    status: "PENDING",
    priceAtRegistration,
    currency,
    paymentClientSecret,
    createdAt,
  };
}

export interface WireCancelRegistration {
  id: string;
  workshopId: string;
  status: "CANCELED";
  priceAtRegistration: number | null;
  currency: string | null;
  createdAt: string;
  updatedAt: string;
  refund: CancelRegistrationRefund | null;
}

export function parseCancelRegistration(
  raw: unknown,
): WireCancelRegistration | null {
  if (!isRecord(raw)) return null;

  const id = readString(raw.id);
  const workshopId = readString(raw.workshopId);
  const status = readString(raw.status);
  const createdAt = readIso(raw.createdAt);
  const updatedAt = readIso(raw.updatedAt);

  if (
    !id ||
    !isRegistrationId(id) ||
    !workshopId ||
    status !== "CANCELED" ||
    !createdAt ||
    !updatedAt
  ) {
    return null;
  }

  let refund: CancelRegistrationRefund | null = null;
  if (raw.refund !== undefined && raw.refund !== null) {
    if (!isRecord(raw.refund)) return null;
    const amount = readNumber(raw.refund.amount);
    const currency = readString(raw.refund.currency);
    if (amount === null || !currency) return null;
    refund = { amount, currency };
  }

  return {
    id,
    workshopId,
    status: "CANCELED",
    priceAtRegistration: readNumber(raw.priceAtRegistration),
    currency: readString(raw.currency),
    createdAt,
    updatedAt,
    refund,
  };
}

function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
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
