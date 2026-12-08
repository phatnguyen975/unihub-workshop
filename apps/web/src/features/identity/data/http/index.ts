import type { JsonTransport } from "../../../../shared/transport/http";
import {
  createHttpOnboardingService,
  type OnboardingService,
} from "./onboardingService";

export function createHttpOnboarding(
  transport: JsonTransport,
): OnboardingService {
  return createHttpOnboardingService(transport);
}

export type { OnboardingService } from "./onboardingService";
