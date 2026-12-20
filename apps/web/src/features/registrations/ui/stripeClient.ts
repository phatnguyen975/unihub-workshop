import { loadStripe, type Stripe } from "@stripe/stripe-js";

let cachedKey: string | null = null;
let cachedPromise: Promise<Stripe | null> | null = null;

export function getStripePublishableKey(): string | null {
  if (import.meta.env.MODE === "test") return null;
  const raw = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed !== "" ? trimmed : null;
}

export function getStripePromise(
  publishableKey: string,
): Promise<Stripe | null> {
  if (cachedPromise && cachedKey === publishableKey) {
    return cachedPromise;
  }
  cachedKey = publishableKey;
  cachedPromise = loadStripe(publishableKey);
  return cachedPromise;
}
