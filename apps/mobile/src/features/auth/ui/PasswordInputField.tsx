import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { useI18n } from "@/shared/i18n";
import { radii, spacing, typography, useTheme } from "@/shared/theme";
import type { TextInputFieldProps } from "@/shared/ui";

export interface PasswordInputFieldProps extends Omit<
  TextInputFieldProps,
  "secureTextEntry"
> {
  readonly testID?: string;
}

export function PasswordInputField({
  label,
  error,
  helperText,
  onFocus,
  onBlur,
  style,
  ...rest
}: PasswordInputFieldProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);

  const borderColor = error
    ? colors.danger
    : focused
      ? colors.brand
      : colors.fieldLine;

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          {...rest}
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={!visible}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            {
              backgroundColor: colors.surface,
              color: colors.ink,
              borderColor,
              borderWidth: focused || error ? 2 : 1,
            },
            style,
          ]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            visible
              ? t("auth.login.hidePassword")
              : t("auth.login.showPassword")
          }
          hitSlop={8}
          onPress={() => setVisible((prev) => !prev)}
          style={styles.toggle}
        >
          {visible ? (
            <EyeOff size={20} color={colors.muted} />
          ) : (
            <Eye size={20} color={colors.muted} />
          )}
        </Pressable>
      </View>
      {error ? (
        <Text
          accessibilityRole="alert"
          style={[styles.feedback, { color: colors.danger }]}
        >
          {error}
        </Text>
      ) : helperText ? (
        <Text style={[styles.feedback, { color: colors.muted }]}>
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs + 2,
  },
  label: {
    ...typography.meta,
    fontWeight: "600",
  },
  inputRow: {
    position: "relative",
    justifyContent: "center",
  },
  input: {
    minHeight: 48,
    borderRadius: radii.control,
    paddingLeft: spacing.md,
    paddingRight: spacing.xxxl + spacing.md,
    ...typography.body,
  },
  toggle: {
    position: "absolute",
    right: spacing.xs,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  feedback: {
    ...typography.caption,
  },
});
