import type { PaymentService } from "../../services/contract";
import {
  createHttpPaymentService,
  type HttpPaymentServiceOptions,
} from "./paymentService";

/**
 * HTTP payment composition entry for one application instance. Callers pass
 * the shared authorized API/session store from the IAM HTTP composition.
 */
export function createHttpPayments(
  options: HttpPaymentServiceOptions,
): PaymentService {
  return createHttpPaymentService(options);
}

export { createHttpPaymentService } from "./paymentService";
export type { HttpPaymentServiceOptions } from "./paymentService";
