export type PaymentStatus = "PENDING" | "COMPLETED" | "FAILED" | "REFUNDED";

export type PaymentFilterStatus = "ALL" | PaymentStatus;

export type LinkedRegistrationStatus =
  "PENDING" | "CONFIRMED" | "CANCELED" | "FAILED";

export interface PaymentRegistrationRef {
  id: string;
  workshopId: string;
  status: LinkedRegistrationStatus;
}

export interface PaymentRecord {
  paymentId: string;
  registration: PaymentRegistrationRef;
  workshopTitle: string;
  workshopSlug: string | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  providerReferenceMasked: string;
  statusOccurredAt: string;
  createdAt: string;
  updatedAt: string;
}

const PAYMENT_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isPaymentId(value: string): boolean {
  return PAYMENT_UUID_RE.test(value);
}

export function parsePaymentFilterStatus(
  value: string | null | undefined,
): PaymentFilterStatus {
  switch (value?.toUpperCase()) {
    case "PENDING":
      return "PENDING";
    case "COMPLETED":
      return "COMPLETED";
    case "FAILED":
      return "FAILED";
    case "REFUNDED":
      return "REFUNDED";
    default:
      return "ALL";
  }
}

export function maskProviderReference(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length < 4) return "••••";
  return `••••${trimmed.slice(-4)}`;
}

export function sortPaymentsNewestFirst<
  T extends Pick<PaymentRecord, "createdAt" | "paymentId">,
>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    const diff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
    if (diff !== 0) return diff;
    return a.paymentId.localeCompare(b.paymentId);
  });
}

export function mergePayments(
  existing: readonly PaymentRecord[],
  incoming: readonly PaymentRecord[],
): PaymentRecord[] {
  const seen = new Set(existing.map((item) => item.paymentId));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.paymentId)) {
      seen.add(item.paymentId);
      merged.push(item);
    }
  }
  return merged;
}

export function paymentStatusCopyKey(status: PaymentStatus): string {
  switch (status) {
    case "PENDING":
      return "paymentStatusPending";
    case "COMPLETED":
      return "paymentStatusCompleted";
    case "FAILED":
      return "paymentStatusFailed";
    case "REFUNDED":
      return "paymentStatusRefunded";
  }
}

export function paymentStatusExplanationKey(status: PaymentStatus): string {
  switch (status) {
    case "PENDING":
      return "paymentExplainPending";
    case "COMPLETED":
      return "paymentExplainCompleted";
    case "FAILED":
      return "paymentExplainFailed";
    case "REFUNDED":
      return "paymentExplainRefunded";
  }
}

export function formatPaymentMoney(
  amount: number,
  currency: string,
  locale: string,
): string {
  const tag = locale === "vi" ? "vi-VN" : "en-US";
  try {
    return new Intl.NumberFormat(tag, {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

export function formatPaymentDateTime(iso: string, locale: string): string {
  const tag = locale === "vi" ? "vi-VN" : "en-US";
  try {
    return new Intl.DateTimeFormat(tag, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
