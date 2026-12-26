export type UserRole = "STUDENT" | "ORGANIZER" | "STAFF";

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly fullName: string;
  readonly role: UserRole;
  readonly phoneNumber?: string;
  readonly avatarUrl?: string;
  readonly lastLoginAt?: string;
  readonly organizationId?: string;
  readonly studentRecordId?: string;
}

export interface CachedStaffUser {
  readonly id: string;
  readonly email: string;
  readonly fullName: string;
  readonly role: "STAFF";
  readonly phoneNumber?: string;
  readonly avatarUrl?: string;
  readonly lastLoginAt?: string;
  readonly organizationId?: string;
}

export interface AuthTokens {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly tokenType: "Bearer";
  readonly expiresIn: number;
}

export interface AuthSessionResponse extends AuthTokens {
  readonly user: AuthUser;
}

export interface LoginCredentials {
  readonly email: string;
  readonly password: string;
}

export interface TemporaryPasswordChangeInput {
  readonly email: string;
  readonly currentPassword: string;
  readonly newPassword: string;
}

export interface PasswordResetInput {
  readonly email: string;
  readonly otp: string;
  readonly newPassword: string;
}

export type AuthNotice =
  | { readonly kind: "session-expired" }
  | { readonly kind: "unsupported-role" }
  | { readonly kind: "logout-server-failed" }
  | { readonly kind: "password-reset-success" };

export type AuthState =
  | { readonly status: "initializing" }
  | { readonly status: "unauthenticated"; readonly notice?: AuthNotice }
  | {
      readonly status: "temporary-password-required";
      readonly email: string;
      readonly currentPassword: string;
    }
  | {
      readonly status: "authenticated";
      readonly user: AuthUser | CachedStaffUser;
      readonly isOfflineRestored: boolean;
    };
