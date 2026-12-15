import type { Role } from "./access";

export interface UserProfile {
  email: string;
  role: Role;
  fullName: string;
  phoneNumber: string | null;
  avatarUrl: string | null;
}

export interface ActiveSession {
  id: string;
  deviceInfo: string;
  ipAddress: string;
  createdAt: string;
  isCurrentSession: boolean;
}

export interface SessionPage {
  items: ActiveSession[];
  hasMore: boolean;
  nextCursor: string | null;
}

export type SettingsErrorCode =
  "VALIDATION" | "WRONG_CURRENT_PASSWORD" | "SESSION_EXPIRED" | "UNAVAILABLE";

export class SettingsServiceError extends Error {
  readonly code: SettingsErrorCode;

  constructor(code: SettingsErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = "SettingsServiceError";
  }
}

const PHONE_RE = /^\+?[0-9]{8,15}$/;
const PASSWORD_RE =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>]).{8,255}$/;
const ALLOWED_AVATAR_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const MAX_FULL_NAME_LENGTH = 200;

export function validateProfileInput(fullName: string, phoneNumber: string) {
  const trimmedName = fullName.trim();
  const trimmedPhone = phoneNumber.trim();
  const errors: { fullName?: string; phoneNumber?: string } = {};

  if (!trimmedName) {
    errors.fullName = "settingsFullNameRequired";
  } else if (trimmedName.length > MAX_FULL_NAME_LENGTH) {
    errors.fullName = "settingsFullNameTooLong";
  }
  if (trimmedPhone && !PHONE_RE.test(trimmedPhone)) {
    errors.phoneNumber = "settingsPhoneInvalid";
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    fullName: trimmedName,
    phoneNumber: trimmedPhone || null,
  };
}

export function validateAvatarFile(file: { type: string; size: number }) {
  if (!ALLOWED_AVATAR_TYPES.has(file.type) || file.size > MAX_AVATAR_BYTES) {
    return "settingsAvatarInvalid";
  }
  return null;
}

export function validatePasswordChange(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string,
) {
  const errors: {
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  } = {};

  if (!currentPassword) {
    errors.currentPassword = "settingsCurrentPasswordRequired";
  }
  if (!PASSWORD_RE.test(newPassword) || newPassword === currentPassword) {
    errors.newPassword = "settingsNewPasswordInvalid";
  }
  if (newPassword !== confirmPassword) {
    errors.confirmPassword = "settingsConfirmPasswordMismatch";
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
