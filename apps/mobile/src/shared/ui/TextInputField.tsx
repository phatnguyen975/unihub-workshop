import { useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { radii, spacing, typography, useTheme } from "../theme";

export interface TextInputFieldProps extends TextInputProps {
  readonly label: string;
  readonly error?: string;
  readonly helperText?: string;
}

export function TextInputField({
  label,
  error,
  helperText,
  onFocus,
  onBlur,
  style,
  ...rest
}: TextInputFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error
    ? colors.danger
    : focused
      ? colors.brand
      : colors.fieldLine;

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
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
        {...rest}
      />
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
  input: {
    minHeight: 48,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    ...typography.body,
  },
  feedback: {
    ...typography.caption,
  },
});
