import { createHttpClient } from "@/shared/transport";
import { expoSecureStorage, type SecureStorage } from "@/shared/platform";
import { createAuthHttpAdapter } from "@/features/auth/data/http/index";
import {
  createAuthSessionStore,
  type AuthSessionStore,
} from "@/features/auth/data/local/index";
import type { AuthService } from "@/features/auth";
import { publicEnv } from "../config/env";

export interface AppServices {
  readonly authService: AuthService;
  readonly sessionStore: AuthSessionStore;
  readonly secureStorage: SecureStorage;
  readonly webRecoveryUrl: string;
  readonly onSessionExpiredRef: { current: (() => void) | null };
}

export function createAppServices(
  getLocale: () => string = () => "en",
): AppServices {
  const secureStorage = expoSecureStorage;
  const sessionStore = createAuthSessionStore(secureStorage);
  const onSessionExpiredRef: { current: (() => void) | null } = {
    current: null,
  };

  let authServiceRef: AuthService | null = null;

  const httpClient = createHttpClient({
    baseUrl: publicEnv.apiBaseUrl,
    getLocale,
    getAccessToken: () => sessionStore.getAccessToken(),
    onUnauthorized: async () => {
      const refreshToken = await sessionStore.getRefreshToken();
      if (!refreshToken || !authServiceRef) {
        onSessionExpiredRef.current?.();
        return null;
      }
      try {
        const rotated = await authServiceRef.refresh(refreshToken);
        await sessionStore.saveTokens({
          accessToken: rotated.accessToken,
          refreshToken: rotated.refreshToken,
        });
        return rotated.accessToken;
      } catch {
        onSessionExpiredRef.current?.();
        return null;
      }
    },
  });

  const authService = createAuthHttpAdapter(httpClient);
  authServiceRef = authService;

  return {
    authService,
    sessionStore,
    secureStorage,
    webRecoveryUrl: publicEnv.webRecoveryUrl,
    onSessionExpiredRef,
  };
}
