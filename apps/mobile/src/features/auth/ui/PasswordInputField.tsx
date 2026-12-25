import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { useI18n } from "@/shared/i18n";
import { spacing, useTheme } from "@/shared/theme";
import { TextInputField, type TextInputFieldProps } from "@/shared/ui";

export interface PasswordInputFieldProps extends Omit<
  TextInputFieldProps,
  "secureTextEntry"
> {
  readonly testID?: string;
}

export function PasswordInputField({
  style,
  ...rest
}: PasswordInputFieldProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.container}>
      <TextInputField
        {...rest}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={!visible}
        style={[styles.inputWithToggle, style]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          visible ? t("auth.login.hidePassword") : t("auth.login.showPassword")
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
        <Text style={styles.srOnly} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
  },
  inputWithToggle: {
    paddingRight: spacing.xxxl + spacing.md,
  },
  toggle: {
    position: "absolute",
    right: spacing.sm,
    top: 32,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  srOnly: {
    width: 0,
    height: 0,
  },
});
