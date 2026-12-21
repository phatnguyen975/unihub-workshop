import {
  createHttpTransport,
  type HttpTransport,
} from "../../../../shared/transport/http";
import type {
  AccountRecoveryService,
  IdentityService,
  StudentActivationService,
  StudentRegistrationService,
} from "../../services/contract";
import type { AccountSettingsService } from "../../services/settingsService";
import type { MemberAdminService } from "../../services/memberAdminService";
import { createAuthorizedApi, type AuthorizedApi } from "./api";
import { createHttpIdentityService } from "./identityService";
import { createHttpMemberAdminService } from "./memberAdminService";
import { createHttpOnboardingService } from "./onboardingService";
import { createHttpRecoveryService } from "./recoveryService";
import { createSessionStore, type SessionStore } from "./sessionStore";
import { createHttpSettingsService } from "./settingsService";

export interface HttpAccessComposition {
  service: IdentityService &
    StudentRegistrationService &
    StudentActivationService &
    AccountRecoveryService;
  settings: AccountSettingsService;
  memberAdmin: MemberAdminService;
  store: SessionStore;
  api: AuthorizedApi;
  transport: HttpTransport;
}

/**
 * Builds the complete real IAM client for one application instance.
 *
 * Every IAM capability shares one transport and one session store, so login,
 * onboarding, recovery and account settings all speak to the same backend.
 */
export function createHttpAccess(baseUrl: string): HttpAccessComposition {
  const transport = createHttpTransport({ baseUrl });
  const store = createSessionStore();
  const api = createAuthorizedApi(transport, store);

  const service = Object.assign(
    createHttpIdentityService(api, store),
    createHttpOnboardingService(transport),
    createHttpRecoveryService(api),
  );

  return {
    service,
    settings: createHttpSettingsService(api),
    memberAdmin: createHttpMemberAdminService(api),
    store,
    api,
    transport,
  };
}

export type { AuthorizedApi } from "./api";
export type { SessionStore } from "./sessionStore";
