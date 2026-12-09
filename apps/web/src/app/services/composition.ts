import {
  createMockIdentity,
  MockAccountSettingsService,
} from "@/features/identity/data/mock/index";
import type { MockIdentityService } from "@/features/identity/data/mock/index";
import { createHttpAccess } from "@/features/identity/data/http/index";
import type {
  AccountRecoveryService,
  AccountSettingsService,
  IdentityService,
  StudentActivationService,
  StudentRegistrationService,
} from "@/features/identity";
import type { RuntimeConfig } from "../config/runtime";

export interface AccessComposition {
  service: IdentityService &
    StudentRegistrationService &
    StudentActivationService &
    AccountRecoveryService;
  settings: AccountSettingsService;
  /** Test-only fixture exposed to the development review controls. */
  mock: MockIdentityService | null;
}

/** Real IAM composition used by the application. */
export function createAccessComposition(
  config: RuntimeConfig,
): AccessComposition {
  const http = createHttpAccess(config.apiBaseUrl);
  return { service: http.service, settings: http.settings, mock: null };
}

/**
 * Deterministic fixture composition used only by component tests and the
 * development review tools. Production code never selects it.
 */
export function createMockAccessComposition(): AccessComposition {
  const mock = createMockIdentity();
  return {
    service: mock,
    settings: new MockAccountSettingsService(),
    mock,
  };
}
