import { isRecord, readString } from "../../../../shared/lib/typeGuards";

function readBoolean(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
import {
  sortPaymentsNewestFirst,
  type LinkedRegistrationStatus,
  type PaymentRecord,
  type PaymentStatus,
} from "../../model/payment";

export interface PaymentWorkshopMetadata {
  title: string;
  slug: string | null;
}

export interface WirePaymentItem {
  paymentId: string;
  registration: {
    id: string;
    workshopId: string;
    status: LinkedRegistrationStatus;
  };
  amount: number;
  currency: string;
  status: PaymentStatus;
  providerReferenceMasked: string;
  statusOccurredAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface WirePaymentListPage {
  items: WirePaymentItem[];
  nextCursor: string | null;
  hasMore: boolean;
}

const VALID_PAYMENT_STATUSES = new Set<PaymentStatus>([
  "PENDING",
  "COMPLETED",
  "FAILED",
  "REFUNDED",
]);

const VALID_LINKED_STATUSES = new Set<LinkedRegistrationStatus>([
  "PENDING",
  "CONFIRMED",
  "CANCELED",
  "FAILED",
]);

export function parsePaymentItem(raw: unknown): WirePaymentItem | null {
  if (!isRecord(raw)) return null;
  // Reject organizer-shaped records that carry a student object.
  if (raw.student !== undefined && raw.student !== null) return null;

  const paymentId = readString(raw.paymentId);
  const currency = readString(raw.currency);
  const status = readString(raw.status) as PaymentStatus | null;
  const providerReferenceMasked = readString(raw.providerReferenceMasked);
  const statusOccurredAt = readString(raw.statusOccurredAt);
  const createdAt = readString(raw.createdAt);
  const updatedAt = readString(raw.updatedAt);
  const amount = readNumber(raw.amount);

  if (
    !paymentId ||
    !currency ||
    !status ||
    !VALID_PAYMENT_STATUSES.has(status) ||
    !providerReferenceMasked ||
    !statusOccurredAt ||
    !createdAt ||
    !updatedAt ||
    amount === null
  ) {
    return null;
  }

  if (!isRecord(raw.registration)) return null;
  const regId = readString(raw.registration.id);
  const workshopId = readString(raw.registration.workshopId);
  const regStatus = readString(
    raw.registration.status,
  ) as LinkedRegistrationStatus | null;

  if (
    !regId ||
    !workshopId ||
    !regStatus ||
    !VALID_LINKED_STATUSES.has(regStatus)
  ) {
    return null;
  }

  return {
    paymentId,
    registration: {
      id: regId,
      workshopId,
      status: regStatus,
    },
    amount,
    currency,
    status,
    providerReferenceMasked,
    statusOccurredAt,
    createdAt,
    updatedAt,
  };
}

export function parsePaymentListPage(raw: unknown): WirePaymentListPage | null {
  if (!isRecord(raw)) return null;
  if (!Array.isArray(raw.items)) return null;

  const items: WirePaymentItem[] = [];
  for (const entry of raw.items) {
    const parsed = parsePaymentItem(entry);
    if (!parsed) return null;
    items.push(parsed);
  }

  if (!isRecord(raw.cursor)) return null;
  const hasMore = readBoolean(raw.cursor.hasMore);
  if (hasMore === null) return null;

  const rawCursor = raw.cursor.nextCursor;
  if (
    rawCursor !== null &&
    rawCursor !== undefined &&
    typeof rawCursor !== "string"
  ) {
    return null;
  }
  const nextCursor =
    hasMore && typeof rawCursor === "string" && rawCursor.length > 0
      ? rawCursor
      : null;

  return { items, nextCursor, hasMore };
}

export function toPaymentRecord(
  item: WirePaymentItem,
  metadata: PaymentWorkshopMetadata,
): PaymentRecord {
  return {
    paymentId: item.paymentId,
    registration: item.registration,
    workshopTitle: metadata.title,
    workshopSlug: metadata.slug,
    amount: item.amount,
    currency: item.currency,
    status: item.status,
    providerReferenceMasked: item.providerReferenceMasked,
    statusOccurredAt: item.statusOccurredAt,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export function sortPaymentRecords(
  items: readonly PaymentRecord[],
): PaymentRecord[] {
  return sortPaymentsNewestFirst(items);
}
