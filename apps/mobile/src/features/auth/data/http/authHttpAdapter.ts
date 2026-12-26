import { z } from "zod";
import type { HttpClient } from "@/shared/transport";
import type {
  AvatarFileInput,
  ChangePasswordInput,
  ListSessionsParams,
  SessionsPage,
  UpdateProfileInput,
} from "../../model/accountTypes";
import type {
  AuthSessionResponse,
  AuthTokens,
  AuthUser,
  LoginCredentials,
  PasswordResetInput,
  TemporaryPasswordChangeInput,
} from "../../model/authTypes";
import type { AuthService } from "../../services/authService";

const userRoleSchema = z.enum(["STUDENT", "ORGANIZER", "STAFF"]);

const authUserSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  fullName: z.string().min(1),
  role: userRoleSchema,
  phoneNumber: z.string().optional(),
  avatarUrl: z.string().optional(),
  lastLoginAt: z.string().optional(),
  organizationId: z.string().optional(),
  studentRecordId: z.string().optional(),
});

const authTokensSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  tokenType: z.literal("Bearer"),
  expiresIn: z.number().int().positive(),
});

const authSessionResponseSchema = authTokensSchema.extend({
  user: authUserSchema,
});

const activeSessionSchema = z.object({
  id: z.string().min(1),
  deviceInfo: z.string().optional(),
  ipAddress: z.string().optional(),
  createdAt: z.string().min(1),
  isCurrentSession: z.boolean(),
});

const sessionsPageSchema = z.object({
  items: z.array(activeSessionSchema),
  cursor: z.object({
    nextCursor: z.string().optional(),
    hasMore: z.boolean(),
  }),
});

export function createAuthHttpAdapter(httpClient: HttpClient): AuthService {
  return {
    async login(credentials: LoginCredentials): Promise<AuthSessionResponse> {
      const data = await httpClient.request<unknown>("/api/v1/auth/login", {
        method: "POST",
        body: credentials,
        skipAuth: true,
        skipAuthRefresh: true,
      });
      return authSessionResponseSchema.parse(data);
    },

    async changeTemporaryPassword(
      input: TemporaryPasswordChangeInput,
    ): Promise<AuthSessionResponse> {
      const data = await httpClient.request<unknown>(
        "/api/v1/auth/password/temporary",
        {
          method: "POST",
          body: input,
          skipAuth: true,
          skipAuthRefresh: true,
        },
      );
      return authSessionResponseSchema.parse(data);
    },

    async requestPasswordResetOtp(email: string): Promise<void> {
      await httpClient.request<void>("/api/v1/auth/otp/resend", {
        method: "POST",
        body: { email, purpose: "PASSWORD_RESET" },
        skipAuth: true,
        skipAuthRefresh: true,
      });
    },

    async resetPassword(input: PasswordResetInput): Promise<void> {
      await httpClient.request<void>("/api/v1/auth/password/reset", {
        method: "POST",
        body: input,
        skipAuth: true,
        skipAuthRefresh: true,
      });
    },

    async refresh(refreshToken: string): Promise<AuthTokens> {
      const data = await httpClient.request<unknown>("/api/v1/auth/refresh", {
        method: "POST",
        body: { refreshToken },
        skipAuth: true,
        skipAuthRefresh: true,
      });
      return authTokensSchema.parse(data);
    },

    async logout(
      refreshToken: string,
      accessToken?: string | null,
    ): Promise<void> {
      await httpClient.request<void>("/api/v1/auth/logout", {
        method: "POST",
        body: { refreshToken },
        skipAuth: Boolean(accessToken),
        skipAuthRefresh: true,
        headers: accessToken
          ? { Authorization: `Bearer ${accessToken}` }
          : undefined,
      });
    },

    async getMe(): Promise<AuthUser> {
      const data = await httpClient.request<unknown>("/api/v1/users/me", {
        method: "GET",
      });
      return authUserSchema.parse(data);
    },

    async updateProfile(input: UpdateProfileInput): Promise<AuthUser> {
      const data = await httpClient.request<unknown>("/api/v1/users/me", {
        method: "PATCH",
        body: input,
      });
      return authUserSchema.parse(data);
    },

    async uploadAvatar(file: AvatarFileInput): Promise<AuthUser> {
      const normalizedMime =
        file.mimeType.toLowerCase() === "image/jpg"
          ? "image/jpeg"
          : file.mimeType.toLowerCase();
      const formData = new FormData();
      formData.append("file", {
        uri: file.uri,
        name: file.fileName,
        type: normalizedMime,
      } as unknown as Blob);
      const data = await httpClient.request<unknown>(
        "/api/v1/users/me/avatar",
        {
          method: "POST",
          body: formData,
        },
      );
      return authUserSchema.parse(data);
    },

    async changePassword(input: ChangePasswordInput): Promise<void> {
      await httpClient.request<void>("/api/v1/users/me/password", {
        method: "POST",
        body: input,
      });
    },

    async listSessions(params: ListSessionsParams = {}): Promise<SessionsPage> {
      const query = new URLSearchParams();
      query.set("size", String(params.size ?? 20));
      if (params.cursor) {
        query.set("cursor", params.cursor);
      }
      const data = await httpClient.request<unknown>(
        `/api/v1/auth/sessions?${query.toString()}`,
        { method: "GET" },
      );
      return sessionsPageSchema.parse(data);
    },

    async revokeSession(sessionId: string): Promise<void> {
      await httpClient.request<void>(
        `/api/v1/auth/sessions/${encodeURIComponent(sessionId)}`,
        { method: "DELETE" },
      );
    },

    async revokeOtherSessions(): Promise<void> {
      await httpClient.request<void>("/api/v1/auth/sessions", {
        method: "DELETE",
      });
    },
  };
}
