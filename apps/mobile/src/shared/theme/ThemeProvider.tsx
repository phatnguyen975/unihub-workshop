import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useColorScheme } from "react-native";
import {
  resolvePalette,
  resolveThemeMode,
  type ResolvedThemeMode,
  type ThemeColors,
  type ThemePreference,
} from "./tokens";

export interface ThemeContextValue {
  readonly preference: ThemePreference;
  readonly mode: ResolvedThemeMode;
  readonly colors: ThemeColors;
  readonly setPreference: (next: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export interface ThemeProviderProps {
  readonly children: ReactNode;
  readonly initialPreference?: ThemePreference;
  readonly onPreferenceChange?: (next: ThemePreference) => void;
}

export function ThemeProvider({
  children,
  initialPreference = "system",
  onPreferenceChange,
}: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] =
    useState<ThemePreference>(initialPreference);
  const [prevInitialPreference, setPrevInitialPreference] =
    useState<ThemePreference>(initialPreference);

  if (initialPreference !== prevInitialPreference) {
    setPrevInitialPreference(initialPreference);
    setPreferenceState(initialPreference);
  }

  const value = useMemo<ThemeContextValue>(() => {
    const normalizedScheme =
      systemScheme === "dark" || systemScheme === "light"
        ? systemScheme
        : "light";
    return {
      preference,
      mode: resolveThemeMode(preference, normalizedScheme),
      colors: resolvePalette(preference, normalizedScheme),
      setPreference(next) {
        setPreferenceState(next);
        onPreferenceChange?.(next);
      },
    };
  }, [preference, systemScheme, onPreferenceChange]);

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return context;
}
