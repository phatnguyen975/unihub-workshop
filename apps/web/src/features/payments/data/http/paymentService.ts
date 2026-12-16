import type { AuthorizedHttpClient } from "../../../../shared/transport/http";
import type { PaymentService } from "../../services/contract";

export interface HttpPaymentServiceOptions {
  api: AuthorizedHttpClient;
}

/**
 * Composition entry for the separate payment-history boundary. The concrete
 * HTTP payload mapping is delivered by PHI-T02; until then reads return the
 * retryable unavailable outcome and never fabricate payment data.
 */
export function createHttpPaymentService(
  options: HttpPaymentServiceOptions,
): PaymentService {
  void options.api;

  return {
    async listMyPayments() {
      return { ok: false, kind: "unavailable" };
    },
    async getPaymentDetail() {
      return { ok: false, kind: "unavailable" };
    },
  };
}
