import { z } from "zod";

const SPECIAL_CHAR_REGEX = /[!@#$%^&*(),.?":{}|<>]/;

export interface PasswordPolicyStatus {
  readonly minLength: boolean;
  readonly hasUpper: boolean;
  readonly hasLower: boolean;
  readonly hasDigit: boolean;
  readonly hasSpecial: boolean;
  readonly differsFromCurrent: boolean;
}

export function evaluatePasswordPolicy(
  password: string,
  currentPassword?: string,
): PasswordPolicyStatus {
  return {
    minLength: password.length >= 8 && password.length <= 255,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasDigit: /[0-9]/.test(password),
    hasSpecial: SPECIAL_CHAR_REGEX.test(password),
    differsFromCurrent:
      password.length > 0 &&
      (currentPassword === undefined ? true : password !== currentPassword),
  };
}

export const loginSchema = z.object({
  email: z.string().trim().min(1).max(254).email(),
  password: z.string().min(1).max(255),
});

export function temporaryPasswordSchema(currentPassword: string) {
  return z
    .object({
      newPassword: z
        .string()
        .min(8)
        .max(255)
        .refine((value) => /[A-Z]/.test(value))
        .refine((value) => /[a-z]/.test(value))
        .refine((value) => /[0-9]/.test(value))
        .refine((value) => SPECIAL_CHAR_REGEX.test(value))
        .refine((value) => value !== currentPassword),
      confirmPassword: z.string().min(1),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
      path: ["confirmPassword"],
    });
}

export const forgotPasswordEmailSchema = z.object({
  email: z.string().trim().min(1).max(254).email(),
});

export const resetPasswordSchema = z
  .object({
    email: z.string().trim().min(1).max(254).email(),
    otp: z
      .string()
      .trim()
      .regex(/^[0-9]{6}$/),
    newPassword: z
      .string()
      .min(8)
      .max(255)
      .refine((value) => /[A-Z]/.test(value))
      .refine((value) => /[a-z]/.test(value))
      .refine((value) => /[0-9]/.test(value))
      .refine((value) => SPECIAL_CHAR_REGEX.test(value)),
    confirmPassword: z.string().min(1),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
  });
