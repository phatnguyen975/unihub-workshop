import type { WalletService } from "../../services/contract";
import {
  createHttpWalletService,
  type HttpWalletServiceOptions,
} from "./walletService";

/**
 * HTTP registration/wallet composition entry for one application instance.
 *
 * Callers pass the shared authorized API/session store created with
 * `createHttpTransport` so registrations reuse the active student session.
 */
export function createHttpRegistrations(
  options: HttpWalletServiceOptions,
): WalletService {
  return createHttpWalletService(options);
}

export { createHttpWalletService } from "./walletService";
export type { HttpWalletServiceOptions } from "./walletService";
export { createHttpRegistrationRosterService } from "./rosterService";
export type { HttpRosterServiceOptions } from "./rosterService";
export type { RosterSseOptions } from "./rosterSse";
