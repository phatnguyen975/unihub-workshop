import { z } from "zod";
import { evaluatePasswordPolicy } from "./authSchemas";
import type { UpdateProfileInput } from "./accountTypes";

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
export const ALLOWED_AVATAR_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

const ALLOWED_AVATAR_EXT_REGEX = /\.(jpe?g|png|webp)$/i;
const PHONE_REGEX = /^\+?[0-9]{8,15}$/;

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(200),
  phoneNumber: z
    .string()
    .trim()
    .refine(
      (value) =>
        value === "" || (value.length <= 20 && PHONE_REGEX.test(value)),
      { message: "invalid_phone" },
    ),
});

export type UpdateProfileFormValues = z.infer<typeof updateProfileSchema>;

export function buildUpdateProfilePayload(
  current: { readonly fullName: string; readonly phoneNumber?: string },
  next: UpdateProfileFormValues,
): UpdateProfileInput | null {
  const payload: { fullName?: string; phoneNumber?: string | null } = {};
  const trimmedName = next.fullName.trim();
  const trimmedPhone = next.phoneNumber.trim();
  const currentPhone = current.phoneNumber ?? "";

  if (trimmedName !== current.fullName) {
    payload.fullName = trimmedName;
  }

  if (trimmedPhone !== currentPhone) {
    payload.phoneNumber = trimmedPhone === "" ? null : trimmedPhone;
  }

  return Object.keys(payload).length > 0 ? payload : null;
}

export const avatarFileSchema = z.object({
  uri: z.string().min(1),
  fileName: z.string().min(1),
  mimeType: z
    .string()
    .transform((value) => value.toLowerCase())
    .refine(
      (value) =>
        (ALLOWED_AVATAR_MIME_TYPES as readonly string[]).includes(value),
      { message: "invalid_type" },
    ),
  fileSize: z.number().int().positive().max(MAX_AVATAR_BYTES).optional(),
});

export function validateAvatarAsset(input: {
  readonly uri: string;
  readonly fileName: string;
  readonly mimeType?: string | null;
  readonly fileSize?: number | null;
}): { ok: true } | { ok: false; reason: "too-large" | "invalid-type" } {
  const mime = (input.mimeType ?? "").toLowerCase();
  const validMime = (ALLOWED_AVATAR_MIME_TYPES as readonly string[]).includes(
    mime,
  );
  const validExt = ALLOWED_AVATAR_EXT_REGEX.test(input.fileName);

  if (!validMime && !validExt) {
    return { ok: false, reason: "invalid-type" };
  }

  if (typeof input.fileSize === "number" && input.fileSize > MAX_AVATAR_BYTES) {
    return { ok: false, reason: "too-large" };
  }

  return { ok: true };
}

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(255),
    newPassword: z.string().min(8).max(255),
    confirmPassword: z.string().min(1).max(255),
  })
  .superRefine((data, ctx) => {
    const policy = evaluatePasswordPolicy(
      data.newPassword,
      data.currentPassword,
    );
    if (!policy.differsFromCurrent) {
      ctx.addIssue({
        code: "custom",
        path: ["newPassword"],
        message: "same_as_current",
      });
    } else if (
      !policy.minLength ||
      !policy.hasUpper ||
      !policy.hasLower ||
      !policy.hasDigit ||
      !policy.hasSpecial
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["newPassword"],
        message: "weak_password",
      });
    }

    if (data.newPassword !== data.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "password_mismatch",
      });
    }
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;
