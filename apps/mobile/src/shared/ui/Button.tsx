import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type ViewStyle,
} from "react-native";
import { radii, spacing, typography, useTheme } from "../theme";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface ButtonProps extends Omit<
  PressableProps,
  "style" | "children"
> {
  readonly label: string;
  readonly variant?: ButtonVariant;
  readonly loading?: boolean;
  readonly style?: ViewStyle;
}

export function Button({
  label,
  variant = "primary",
  loading = false,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const { colors } = useTheme();
  const isDisabled = Boolean(disabled || loading);

  const backgroundColor =
    variant === "primary"
      ? colors.brand
      : variant === "secondary"
        ? colors.surface
        : variant === "danger"
          ? colors.dangerSurface
          : "transparent";

  const borderColor =
    variant === "secondary"
      ? colors.line
      : variant === "danger"
        ? colors.danger
        : "transparent";

  const textColor =
    variant === "primary"
      ? colors.onBrand
      : variant === "danger"
        ? colors.danger
        : variant === "ghost"
          ? colors.brand
          : colors.ink;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor,
          borderColor,
          borderWidth: variant === "secondary" || variant === "danger" ? 1 : 0,
          opacity: isDisabled ? 0.55 : pressed ? 0.85 : 1,
        },
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <Text style={[styles.label, { color: textColor }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: radii.control,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  label: {
    ...typography.bodyStrong,
  },
});
