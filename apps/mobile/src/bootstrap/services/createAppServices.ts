import * as Crypto from "expo-crypto";
import { createHttpClient, createSseStreamClient } from "@/shared/transport";
import {
  expoSecureStorage,
  getOrCreateDeviceId,
  type SecureStorage,
} from "@/shared/platform";
import {
  createAttendanceStreamService,
  createAttendanceSummaryHttpAdapter,
  createAttendanceSyncHttpAdapter,
  createPublicKeyHttpAdapter,
} from "@/features/attendance/data/http/index";
import {
  createAttendanceSummaryLocalStore,
  createPublicKeysLocalStore,
  createSyncQueueLocalStore,
  type AttendanceSummaryLocalStore,
  type PublicKeysLocalStore,
  type SyncQueueLocalStore,
} from "@/features/attendance/data/local/index";
import type {
  AttendanceStreamService,
  AttendanceSummaryService,
  AttendanceSyncService,
  PublicKeyService,
} from "@/features/attendance";
import { createAuthHttpAdapter } from "@/features/auth/data/http/index";
import {
  createAuthSessionStore,
  type AuthSessionStore,
} from "@/features/auth/data/local/index";
import type { AuthService } from "@/features/auth";
import {
  createNotificationsHttpAdapter,
  createNotificationsStreamService,
} from "@/features/notifications/data/http/index";
import {
  createNotificationsLocalStore,
  type NotificationsLocalStore,
} from "@/features/notifications/data/local/index";
import type {
  NotificationsService,
  NotificationsStreamService,
} from "@/features/notifications";
import { createWorkshopsHttpAdapter } from "@/features/workshops/data/http/index";
import {
  createWorkshopsLocalStore,
  type WorkshopsLocalStore,
} from "@/features/workshops/data/local/index";
import type { WorkshopsService } from "@/features/workshops";
import { publicEnv } from "../config/env";
import { getInitializedAppDatabase } from "../lifecycle/databaseMigrations";

export interface AppServices {
  readonly authService: AuthService;
  readonly sessionStore: AuthSessionStore;
  readonly workshopsService: WorkshopsService;
  readonly workshopsLocalStore: WorkshopsLocalStore;
  readonly publicKeyService: PublicKeyService;
  readonly publicKeysLocalStore: PublicKeysLocalStore;
  readonly syncQueueLocalStore: SyncQueueLocalStore;
  readonly attendanceSyncService: AttendanceSyncService;
  readonly attendanceSummaryService: AttendanceSummaryService;
  readonly attendanceSummaryLocalStore: AttendanceSummaryLocalStore;
  readonly attendanceStreamService: AttendanceStreamService;
  readonly notificationsService: NotificationsService;
  readonly notificationsLocalStore: NotificationsLocalStore;
  readonly notificationsStreamService: NotificationsStreamService;
  readonly getDeviceId: () => Promise<string>;
  readonly secureStorage: SecureStorage;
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
    createCorrelationId: () => Crypto.randomUUID(),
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

  const workshopsService = createWorkshopsHttpAdapter(httpClient);
  const workshopsLocalStore = createWorkshopsLocalStore(() =>
    getInitializedAppDatabase(),
  );
  const publicKeyService = createPublicKeyHttpAdapter(httpClient);
  const publicKeysLocalStore = createPublicKeysLocalStore(() =>
    getInitializedAppDatabase(),
  );
  const syncQueueLocalStore = createSyncQueueLocalStore(() =>
    getInitializedAppDatabase(),
  );
  const attendanceSyncService = createAttendanceSyncHttpAdapter(httpClient);
  const attendanceSummaryService =
    createAttendanceSummaryHttpAdapter(httpClient);
  const attendanceSummaryLocalStore = createAttendanceSummaryLocalStore(() =>
    getInitializedAppDatabase(),
  );
  const sseStreamClient = createSseStreamClient({
    baseUrl: publicEnv.apiBaseUrl,
    getAccessToken: () => sessionStore.getAccessToken(),
  });
  const attendanceStreamService =
    createAttendanceStreamService(sseStreamClient);
  const notificationsService = createNotificationsHttpAdapter(httpClient);
  const notificationsLocalStore = createNotificationsLocalStore(() =>
    getInitializedAppDatabase(),
  );
  const notificationsStreamService =
    createNotificationsStreamService(sseStreamClient);
  const getDeviceId = () => getOrCreateDeviceId(secureStorage);

  return {
    authService,
    sessionStore,
    workshopsService,
    workshopsLocalStore,
    publicKeyService,
    publicKeysLocalStore,
    syncQueueLocalStore,
    attendanceSyncService,
    attendanceSummaryService,
    attendanceSummaryLocalStore,
    attendanceStreamService,
    notificationsService,
    notificationsLocalStore,
    notificationsStreamService,
    getDeviceId,
    secureStorage,
    onSessionExpiredRef,
  };
}
