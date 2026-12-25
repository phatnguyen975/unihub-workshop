import { useEffect, useMemo, useState } from "react";
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { Check, Circle } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "@/shared/i18n";
import { spacing, typography, useTheme } from "@/shared/theme";
import { BrandLogo, Button, Card } from "@/shared/ui";
import { formatAuthErrorMessage, mapAuthError } from "../model/authErrorMapper";
import {
  evaluatePasswordPolicy,
  temporaryPasswordSchema,
} from "../model/authSchemas";
import { useAuth } from "../services/AuthProvider";
import { InlineNotice } from "../ui/InlineNotice";
import { PasswordInputField } from "../ui/PasswordInputField";

export function TemporaryPasswordScreen() {
  const { colors, mode } = useTheme();
  const { t } = useI18n();
  const { state, submitTemporaryPassword, cancelTemporaryPassword } = useAuth();

  const currentPassword =
    state.status === "temporary-password-required" ? state.currentPassword : "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newPasswordError, setNewPasswordError] = useState<
    string | undefined
  >();
  const [confirmError, setConfirmError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [backToLoginSuggested, setBackToLoginSuggested] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        cancelTemporaryPassword();
        return true;
      },
    );
    return () => subscription.remove();
  }, [cancelTemporaryPassword]);

  const policy = useMemo(
    () => evaluatePasswordPolicy(newPassword, currentPassword),
    [currentPassword, newPassword],
  );

  const policyItems = [
    { met: policy.minLength, label: t("auth.policy.minLength") },
    { met: policy.hasUpper, label: t("auth.policy.upper") },
    { met: policy.hasLower, label: t("auth.policy.lower") },
    { met: policy.hasDigit, label: t("auth.policy.digit") },
    { met: policy.hasSpecial, label: t("auth.policy.special") },
    { met: policy.differsFromCurrent, label: t("auth.policy.different") },
  ];

  async function handleSubmit() {
    setSubmitError(undefined);
    setBackToLoginSuggested(false);
    setNewPasswordError(undefined);
    setConfirmError(undefined);

    const parsed = temporaryPasswordSchema(currentPassword).safeParse({
      newPassword,
      confirmPassword,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "confirmPassword") {
          setConfirmError(t("auth.validation.passwordMismatch"));
        } else {
          setNewPasswordError(t("auth.validation.passwordPolicy"));
        }
      }
      return;
    }

    setSubmitting(true);
    try {
      await submitTemporaryPassword({ newPassword: parsed.data.newPassword });
    } catch (error) {
      const mapped = mapAuthError(error, "temporary-password");
      setSubmitError(formatAuthErrorMessage(mapped, t));
      setBackToLoginSuggested(mapped.action === "back-to-login");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <BrandLogo size={40} badgeText={t("app.staffBadge")} />
          </View>

          <Card elevated style={styles.card}>
            <Text style={[styles.title, { color: colors.ink }]}>
              {t("auth.tempPassword.title")}
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              {t("auth.tempPassword.subtitle")}
            </Text>

            {submitError ? (
              <InlineNotice tone="danger" message={submitError} />
            ) : null}

            <PasswordInputField
              label={t("auth.tempPassword.newPasswordLabel")}
              value={newPassword}
              onChangeText={(value) => {
                setNewPassword(value);
                if (newPasswordError) setNewPasswordError(undefined);
                if (submitError) setSubmitError(undefined);
              }}
              error={newPasswordError}
              textContentType="newPassword"
              editable={!submitting}
            />

            <View style={styles.policyList}>
              {policyItems.map((item) => {
                const color = item.met ? colors.success : colors.muted;
                return (
                  <View key={item.label} style={styles.policyRow}>
                    {item.met ? (
                      <Check size={14} color={color} />
                    ) : (
                      <Circle size={14} color={color} />
                    )}
                    <Text style={[styles.policyText, { color }]}>
                      {item.label}
                    </Text>
                  </View>
                );
              })}
            </View>

            <PasswordInputField
              label={t("auth.tempPassword.confirmPasswordLabel")}
              value={confirmPassword}
              onChangeText={(value) => {
                setConfirmPassword(value);
                if (confirmError) setConfirmError(undefined);
                if (submitError) setSubmitError(undefined);
              }}
              error={confirmError}
              textContentType="newPassword"
              editable={!submitting}
            />

            <Button
              label={t("auth.tempPassword.submit")}
              loading={submitting}
              onPress={() => void handleSubmit()}
            />

            <Button
              label={t("auth.tempPassword.backToLogin")}
              variant={backToLoginSuggested ? "secondary" : "ghost"}
              disabled={submitting}
              onPress={cancelTemporaryPassword}
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xxl,
    gap: spacing.xl,
  },
  header: {
    alignItems: "center",
  },
  card: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    gap: spacing.md,
  },
  title: {
    ...typography.title,
  },
  subtitle: {
    ...typography.meta,
  },
  policyList: {
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  policyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  policyText: {
    ...typography.caption,
  },
});
