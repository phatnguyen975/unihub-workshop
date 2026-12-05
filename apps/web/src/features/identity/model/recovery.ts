import { z } from "zod";

export const recoveryEmailSchema = z
  .string()
  .trim()
  .email("emailInvalid")
  .max(254, "emailInvalid");

export const recoveryCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "invalidCode");

export const recoveryPasswordSchema = z
  .string()
  .min(8, "passwordInvalid")
  .max(255, "passwordInvalid")
  .regex(/[A-Z]/, "passwordInvalid")
  .regex(/[a-z]/, "passwordInvalid")
  .regex(/[0-9]/, "passwordInvalid")
  .regex(/[!@#$%^&*(),.?":{}|<>]/, "passwordInvalid");

export const recoveryRequestSchema = z.object({
  email: recoveryEmailSchema,
});

export const recoveryResetSchema = z.object({
  code: recoveryCodeSchema,
  newPassword: recoveryPasswordSchema,
});

export type RecoveryRequest = z.infer<typeof recoveryRequestSchema>;
export type RecoveryReset = z.infer<typeof recoveryResetSchema>;
