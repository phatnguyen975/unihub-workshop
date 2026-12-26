import { z } from "zod";
import { SECURE_STORAGE_KEYS, type SecureStorage } from "@/shared/platform";
import type { AuthTokens, CachedStaffUser } from "../../model/authTypes";

const cachedStaffUserSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  fullName: z.string().min(1),
  role: z.literal("STAFF"),
  phoneNumber: z.string().optional(),
  avatarUrl: z.string().optional(),
  lastLoginAt: z.string().optional(),
  organizationId: z.string().optional(),
});

export interface AuthSessionStore {
  getAccessToken(): Promise<string | null>;
  getRefreshToken(): Promise<string | null>;
  getCachedUser(): Promise<CachedStaffUser | null>;
  saveTokens(
    tokens: Pick<AuthTokens, "accessToken" | "refreshToken">,
  ): Promise<void>;
  saveCachedUser(user: CachedStaffUser): Promise<void>;
  clearAuthSession(): Promise<void>;
}

export function createAuthSessionStore(
  storage: SecureStorage,
): AuthSessionStore {
  return {
    getAccessToken: () => storage.getItem(SECURE_STORAGE_KEYS.accessToken),
    getRefreshToken: () => storage.getItem(SECURE_STORAGE_KEYS.refreshToken),

    async getCachedUser(): Promise<CachedStaffUser | null> {
      const raw = await storage.getItem(SECURE_STORAGE_KEYS.cachedUser);
      if (!raw) {
        return null;
      }
      try {
        const parsed = cachedStaffUserSchema.safeParse(JSON.parse(raw));
        return parsed.success ? parsed.data : null;
      } catch {
        return null;
      }
    },

    async saveTokens(tokens): Promise<void> {
      await Promise.all([
        storage.setItem(SECURE_STORAGE_KEYS.accessToken, tokens.accessToken),
        storage.setItem(SECURE_STORAGE_KEYS.refreshToken, tokens.refreshToken),
      ]);
    },

    async saveCachedUser(user): Promise<void> {
      const minimal: CachedStaffUser = {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: "STAFF",
        ...(user.phoneNumber ? { phoneNumber: user.phoneNumber } : {}),
        ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
        ...(user.lastLoginAt ? { lastLoginAt: user.lastLoginAt } : {}),
        ...(user.organizationId ? { organizationId: user.organizationId } : {}),
      };
      await storage.setItem(
        SECURE_STORAGE_KEYS.cachedUser,
        JSON.stringify(minimal),
      );
    },

    async clearAuthSession(): Promise<void> {
      await Promise.all([
        storage.deleteItem(SECURE_STORAGE_KEYS.accessToken),
        storage.deleteItem(SECURE_STORAGE_KEYS.refreshToken),
        storage.deleteItem(SECURE_STORAGE_KEYS.cachedUser),
      ]);
    },
  };
}
