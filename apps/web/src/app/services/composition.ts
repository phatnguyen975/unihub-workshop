import { createMockIdentity } from "@/features/identity/data/mock/index";
import type { MockIdentityService } from "@/features/identity/data/mock/index";
import { createHttpOnboarding } from "@/features/identity/data/http/index";
import { createHttpTransport } from "@/shared/transport/http";
import type { RuntimeConfig } from "../config/runtime";

export interface AccessComposition {
  /** Service consumed by `AccessController` and product views. */
  service: MockIdentityService;
  /** Untouched fake used by development review controls. */
  mock: MockIdentityService;
}

/**
 * Chooses the onboarding adapter without changing the accepted access adapter.
 *
 * In `http` mode only registration, activation and activation resend move to
 * the backend; login, session restore/logout and account recovery keep the
 * accepted MOCK implementation for `web-access` until it is integrated.
 */
export function createAccessComposition(
  config: RuntimeConfig,
): AccessComposition {
  const mock = createMockIdentity();
  if (config.onboardingAdapter === "mock") return { service: mock, mock };
  if (!config.apiBaseUrl)
    throw new Error("HTTP onboarding requires a validated API base URL.");

  const onboarding = createHttpOnboarding(
    createHttpTransport({ baseUrl: config.apiBaseUrl }),
  );

  // Prototype delegation keeps the mock session/review methods intact while
  // replacing only the onboarding operations.
  const service = Object.assign(Object.create(mock) as MockIdentityService, {
    registerStudent: onboarding.registerStudent,
    activateStudent: onboarding.activateStudent,
    resendStudentActivation: onboarding.resendStudentActivation,
  });

  return { service, mock };
}
