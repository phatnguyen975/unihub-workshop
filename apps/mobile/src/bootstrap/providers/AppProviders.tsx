import { useCallback, useEffect, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider, type Metrics } from "react-native-safe-area-context";
import { I18nProvider, type Locale } from "@/shared/i18n";
import { SECURE_STORAGE_KEYS } from "@/shared/platform";
import { ThemeProvider, type ThemePreference } from "@/shared/theme";
import { AttendanceProvider } from "@/features/attendance";
import { AuthProvider } from "@/features/auth";
import { NotificationsProvider } from "@/features/notifications";
import { WorkshopsProvider } from "@/features/workshops";
import { createAppServices } from "../services/createAppServices";

export interface AppProvidersProps {
  readonly children: ReactNode;
  readonly initialLocale?: Locale;
  readonly initialTheme?: ThemePreference;
  readonly initialSafeAreaMetrics?: Metrics;
}

function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export function AppProviders({
  children,
  initialLocale = "en",
  initialTheme = "system",
  initialSafeAreaMetrics,
}: AppProvidersProps) {
  const [queryClient] = useState(createQueryClient);
  const [appRuntime] = useState(() => {
    let activeLocale: Locale = initialLocale;
    return {
      services: createAppServices(() => activeLocale),
      setActiveLocale(next: Locale) {
        activeLocale = next;
      },
    };
  });
  const { services } = appRuntime;
  const [hydratedLocale, setHydratedLocale] = useState<Locale>(initialLocale);
  const [hydratedTheme, setHydratedTheme] =
    useState<ThemePreference>(initialTheme);

  const handleLocaleChange = useCallback(
    (next: Locale) => {
      appRuntime.setActiveLocale(next);
      setHydratedLocale(next);
      void services.secureStorage
        .setItem(SECURE_STORAGE_KEYS.locale, next)
        .catch(() => undefined);
    },
    [appRuntime, services],
  );

  const handleThemeChange = useCallback(
    (next: ThemePreference) => {
      setHydratedTheme(next);
      void services.secureStorage
        .setItem(SECURE_STORAGE_KEYS.theme, next)
        .catch(() => undefined);
    },
    [services],
  );

  useEffect(() => {
    let active = true;
    void Promise.all([
      services.secureStorage.getItem(SECURE_STORAGE_KEYS.locale),
      services.secureStorage.getItem(SECURE_STORAGE_KEYS.theme),
    ]).then(([storedLocale, storedTheme]) => {
      if (!active) {
        return;
      }
      if (storedLocale === "en" || storedLocale === "vi") {
        appRuntime.setActiveLocale(storedLocale);
        setHydratedLocale(storedLocale);
      }
      if (
        storedTheme === "system" ||
        storedTheme === "light" ||
        storedTheme === "dark"
      ) {
        setHydratedTheme(storedTheme);
      }
    });
    return () => {
      active = false;
    };
  }, [appRuntime, services]);

  return (
    <SafeAreaProvider initialMetrics={initialSafeAreaMetrics}>
      <ThemeProvider
        initialPreference={hydratedTheme}
        onPreferenceChange={handleThemeChange}
      >
        <I18nProvider
          initialLocale={hydratedLocale}
          onLocaleChange={handleLocaleChange}
        >
          <QueryClientProvider client={queryClient}>
            <AuthProvider
              authService={services.authService}
              sessionStore={services.sessionStore}
              onSessionExpiredRef={services.onSessionExpiredRef}
            >
              <AttendanceProvider
                publicKeyService={services.publicKeyService}
                publicKeysLocalStore={services.publicKeysLocalStore}
                syncQueueLocalStore={services.syncQueueLocalStore}
                attendanceSyncService={services.attendanceSyncService}
                attendanceSummaryService={services.attendanceSummaryService}
                attendanceSummaryLocalStore={
                  services.attendanceSummaryLocalStore
                }
                attendanceStreamService={services.attendanceStreamService}
                getDeviceId={services.getDeviceId}
              >
                <WorkshopsProvider
                  workshopsService={services.workshopsService}
                  localStore={services.workshopsLocalStore}
                >
                  <NotificationsProvider
                    notificationsService={services.notificationsService}
                    notificationsLocalStore={services.notificationsLocalStore}
                    notificationsStreamService={
                      services.notificationsStreamService
                    }
                  >
                    {children}
                  </NotificationsProvider>
                </WorkshopsProvider>
              </AttendanceProvider>
            </AuthProvider>
          </QueryClientProvider>
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
