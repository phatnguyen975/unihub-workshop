export type ThemePreference = "system" | "light" | "dark";
export type ResolvedThemeMode = "light" | "dark";

export interface ThemeColors {
  readonly brand: string;
  readonly brandHover: string;
  readonly onBrand: string;
  readonly accent: string;
  readonly onAccent: string;
  readonly ink: string;
  readonly muted: string;
  readonly surface: string;
  readonly surfaceElevated: string;
  readonly canvas: string;
  readonly line: string;
  readonly fieldLine: string;
  readonly tint: string;
  readonly success: string;
  readonly successSurface: string;
  readonly warning: string;
  readonly warningSurface: string;
  readonly danger: string;
  readonly dangerSurface: string;
  readonly cameraScrim: string;
}

export const lightColors: ThemeColors = {
  brand: "#234BEB",
  brandHover: "#1838BB",
  onBrand: "#FFFFFF",
  accent: "#DBF76A",
  onAccent: "#162142",
  ink: "#162142",
  muted: "#55617B",
  surface: "#FFFFFF",
  surfaceElevated: "#FFFFFF",
  canvas: "#F6F8FC",
  line: "#DCE2EF",
  fieldLine: "#7A859C",
  tint: "#EDF1FF",
  success: "#166345",
  successSurface: "#E8F7F0",
  warning: "#9A5B00",
  warningSurface: "#FFF6E5",
  danger: "#B42335",
  dangerSurface: "#FDECEE",
  cameraScrim: "rgba(11,18,34,0.72)",
};

export const darkColors: ThemeColors = {
  brand: "#9CADFF",
  brandHover: "#B9C5FF",
  onBrand: "#162142",
  accent: "#DBF76A",
  onAccent: "#162142",
  ink: "#EDF1FF",
  muted: "#B2BDD6",
  surface: "#111A2E",
  surfaceElevated: "#18243E",
  canvas: "#0B1222",
  line: "#33415B",
  fieldLine: "#7F8DA8",
  tint: "#27365A",
  success: "#8EE0B3",
  successSurface: "#123326",
  warning: "#FFD17A",
  warningSurface: "#38280E",
  danger: "#FFABBA",
  dangerSurface: "#3D161E",
  cameraScrim: "rgba(11,18,34,0.78)",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radii = {
  control: 12,
  card: 16,
  sheet: 24,
  pill: 999,
} as const;

export const typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: "700" as const },
  title: { fontSize: 22, lineHeight: 28, fontWeight: "700" as const },
  sectionTitle: { fontSize: 18, lineHeight: 24, fontWeight: "600" as const },
  body: { fontSize: 16, lineHeight: 24, fontWeight: "400" as const },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: "600" as const },
  meta: { fontSize: 14, lineHeight: 20, fontWeight: "400" as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "500" as const },
} as const;

export function resolveThemeMode(
  preference: ThemePreference,
  systemScheme: "light" | "dark" | null | undefined,
): ResolvedThemeMode {
  if (preference === "light" || preference === "dark") {
    return preference;
  }
  return systemScheme === "dark" ? "dark" : "light";
}

export function resolvePalette(
  preference: ThemePreference,
  systemScheme: "light" | "dark" | null | undefined,
): ThemeColors {
  return resolveThemeMode(preference, systemScheme) === "dark"
    ? darkColors
    : lightColors;
}
