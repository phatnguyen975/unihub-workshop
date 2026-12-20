export interface RuntimeEnvironment {
  VITE_API_BASE_URL?: string;
  VITE_STRIPE_PUBLISHABLE_KEY?: string;
  [key: string]: unknown;
}

export interface RuntimeConfig {
  apiBaseUrl: string;
  stripePublishableKey?: string | null;
}

/**
 * Reads the validated public API origin and optional Stripe publishable key.
 *
 * The web client always talks to the real backend; there is no per-feature
 * adapter switch. `VITE_API_BASE_URL` is the only required runtime setting and
 * fails fast when it is missing or not an absolute http(s) origin.
 */
export function readRuntimeConfig(
  env: RuntimeEnvironment = import.meta.env,
): RuntimeConfig {
  const configured = (env.VITE_API_BASE_URL ?? "").trim();
  if (configured === "")
    throw new Error(
      "VITE_API_BASE_URL is required. Copy apps/web/.env.example to apps/web/.env and set the API origin, for example http://localhost.",
    );

  const rawStripeKey =
    typeof env.VITE_STRIPE_PUBLISHABLE_KEY === "string"
      ? env.VITE_STRIPE_PUBLISHABLE_KEY.trim()
      : "";

  const apiBaseUrl = normalizeBaseUrl(configured);
  return rawStripeKey !== ""
    ? { apiBaseUrl, stripePublishableKey: rawStripeKey }
    : { apiBaseUrl };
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
