import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider, type Metrics } from "react-native-safe-area-context";
import { I18nProvider, type Locale } from "@/shared/i18n";
import { ThemeProvider, type ThemePreference } from "@/shared/theme";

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

  return (
    <SafeAreaProvider initialMetrics={initialSafeAreaMetrics}>
      <ThemeProvider initialPreference={initialTheme}>
        <I18nProvider initialLocale={initialLocale}>
          <QueryClientProvider client={queryClient}>
            {children}
          </QueryClientProvider>
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
