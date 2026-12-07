import type { PaymentFilterStatus, PaymentRecord } from "./payment";

export interface PaymentViewCacheEntry {
  statusFilter: PaymentFilterStatus;
  items: PaymentRecord[];
  nextCursor: string | null;
  hasMore: boolean;
  loaded: boolean;
}

const cache = new Map<string, PaymentViewCacheEntry>();

export const paymentViewCache = {
  get(studentId: string): PaymentViewCacheEntry | undefined {
    return cache.get(studentId);
  },
  set(studentId: string, entry: PaymentViewCacheEntry): void {
    cache.set(studentId, entry);
  },
  clear(): void {
    cache.clear();
  },
};

export function clearPaymentViewCache(): void {
  cache.clear();
}
