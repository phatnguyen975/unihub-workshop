import { StyleSheet, Text, View } from "react-native";
import { radii, spacing, typography, useTheme } from "../theme";

export type StatusBadgeTone =
  "neutral" | "brand" | "success" | "warning" | "danger";

export interface StatusBadgeProps {
  readonly label: string;
  readonly tone?: StatusBadgeTone;
}

export function StatusBadge({ label, tone = "neutral" }: StatusBadgeProps) {
  const { colors } = useTheme();

  const palette = {
    neutral: { bg: colors.canvas, fg: colors.muted, border: colors.line },
    brand: { bg: colors.tint, fg: colors.brand, border: colors.tint },
    success: {
      bg: colors.successSurface,
      fg: colors.success,
      border: colors.successSurface,
    },
    warning: {
      bg: colors.warningSurface,
      fg: colors.warning,
      border: colors.warningSurface,
    },
    danger: {
      bg: colors.dangerSurface,
      fg: colors.danger,
      border: colors.dangerSurface,
    },
  }[tone];

  return (
    <View
      accessibilityRole="text"
      style={[
        styles.badge,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      <Text style={[styles.label, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
  },
  label: {
    ...typography.caption,
    fontWeight: "600",
  },
});
