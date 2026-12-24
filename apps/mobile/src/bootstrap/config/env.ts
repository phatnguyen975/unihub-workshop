import { z } from "zod";

const DEFAULT_API_BASE_URL = "http://localhost:80";
const DEFAULT_WEB_RECOVERY_URL = "http://localhost:5173/forgot-password";

const httpUrlSchema = z
  .string()
  .trim()
  .url()
  .refine(
    (value) => value.startsWith("http://") || value.startsWith("https://"),
    "URL must use http:// or https://",
  );

const rawEnvSchema = z.object({
  EXPO_PUBLIC_API_BASE_URL: httpUrlSchema.optional(),
  EXPO_PUBLIC_WEB_RECOVERY_URL: httpUrlSchema.optional(),
});

export interface PublicEnv {
  readonly apiBaseUrl: string;
  readonly webRecoveryUrl: string;
}

export function parsePublicEnv(
  raw: Record<string, string | undefined>,
): PublicEnv {
  const parsed = rawEnvSchema.parse({
    EXPO_PUBLIC_API_BASE_URL: raw.EXPO_PUBLIC_API_BASE_URL || undefined,
    EXPO_PUBLIC_WEB_RECOVERY_URL: raw.EXPO_PUBLIC_WEB_RECOVERY_URL || undefined,
  });

  return {
    apiBaseUrl: (
      parsed.EXPO_PUBLIC_API_BASE_URL ?? DEFAULT_API_BASE_URL
    ).replace(/\/+$/, ""),
    webRecoveryUrl: (
      parsed.EXPO_PUBLIC_WEB_RECOVERY_URL ?? DEFAULT_WEB_RECOVERY_URL
    ).replace(/\/+$/, ""),
  };
}

export const publicEnv: PublicEnv = parsePublicEnv({
  EXPO_PUBLIC_API_BASE_URL: process.env.EXPO_PUBLIC_API_BASE_URL,
  EXPO_PUBLIC_WEB_RECOVERY_URL: process.env.EXPO_PUBLIC_WEB_RECOVERY_URL,
});
