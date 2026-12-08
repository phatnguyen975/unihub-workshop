export type OnboardingAdapter = "mock" | "http";

export interface RuntimeEnvironment {
  VITE_API_BASE_URL?: string;
  VITE_ONBOARDING_ADAPTER?: string;
  [key: string]: unknown;
}

export interface RuntimeConfig {
  onboardingAdapter: OnboardingAdapter;
  apiBaseUrl: string | null;
}

const supportedAdapters: readonly OnboardingAdapter[] = ["mock", "http"];

/**
 * Reads validated public runtime configuration.
 *
 * MOCK remains the default so the standard build and CI never need a backend.
 * HTTP mode is opt-in and fails fast when the base URL is missing or invalid;
 * the application never silently falls back to a live endpoint.
 */
export function readRuntimeConfig(
  env: RuntimeEnvironment = import.meta.env,
): RuntimeConfig {
  const configuredAdapter = (env.VITE_ONBOARDING_ADAPTER ?? "")
    .trim()
    .toLowerCase();
  const onboardingAdapter =
    configuredAdapter === "" ? "mock" : configuredAdapter;

  if (!isOnboardingAdapter(onboardingAdapter))
    throw new Error(
      `Unsupported VITE_ONBOARDING_ADAPTER "${configuredAdapter}". Expected "mock" or "http".`,
    );

  const configuredBase = (env.VITE_API_BASE_URL ?? "").trim();
  if (configuredBase === "") {
    if (onboardingAdapter === "http")
      throw new Error(
        "VITE_API_BASE_URL is required when VITE_ONBOARDING_ADAPTER is http.",
      );
    return { onboardingAdapter, apiBaseUrl: null };
  }

  const apiBaseUrl = normalizeBaseUrl(configuredBase);
  return { onboardingAdapter, apiBaseUrl };
}

function isOnboardingAdapter(value: string): value is OnboardingAdapter {
  return supportedAdapters.some((adapter) => adapter === value);
}

function normalizeBaseUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(
      "VITE_API_BASE_URL must be an absolute http(s) URL, for example http://localhost.",
    );
  }

  if (url.protocol !== "http:" && url.protocol !== "https:")
    throw new Error("VITE_API_BASE_URL must use the http or https protocol.");

  return url.toString().replace(/\/$/, "");
}
