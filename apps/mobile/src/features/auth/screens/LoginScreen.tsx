import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "@/shared/i18n";
import { spacing, typography, useTheme } from "@/shared/theme";
import { BrandLogo, Button, Card, TextInputField } from "@/shared/ui";
import { formatAuthErrorMessage, mapAuthError } from "../model/authErrorMapper";
import { loginSchema } from "../model/authSchemas";
import { useAuth } from "../services/AuthProvider";
import { InlineNotice } from "../ui/InlineNotice";
import { PasswordInputField } from "../ui/PasswordInputField";

export interface LoginScreenProps {
  readonly onForgotPassword?: () => void;
}

export function LoginScreen({ onForgotPassword }: LoginScreenProps) {
  const { colors, mode } = useTheme();
  const { t } = useI18n();
  const { state, signIn, clearNotice } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [canRetry, setCanRetry] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const notice = state.status === "unauthenticated" ? state.notice : undefined;

  async function handleSubmit() {
    clearNotice();
    setSubmitError(undefined);
    setCanRetry(false);
    setEmailError(undefined);
    setPasswordError(undefined);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "email") {
          setEmailError(t("auth.validation.emailInvalid"));
        }
        if (issue.path[0] === "password") {
          setPasswordError(t("auth.validation.passwordRequired"));
        }
      }
      return;
    }

    setSubmitting(true);
    try {
      await signIn(parsed.data);
    } catch (error) {
      const mapped = mapAuthError(error, "login");
      setSubmitError(formatAuthErrorMessage(mapped, t));
      setCanRetry(mapped.canRetry);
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
            <BrandLogo size={48} badgeText={t("app.staffBadge")} />
          </View>

          <Card elevated style={styles.card}>
            <Text style={[styles.title, { color: colors.ink }]}>
              {t("auth.login.title")}
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              {t("auth.login.subtitle")}
            </Text>

            {notice ? (
              <InlineNotice
                tone={
                  notice.kind === "unsupported-role"
                    ? "danger"
                    : notice.kind === "password-reset-success"
                      ? "success"
                      : "warning"
                }
                message={t(
                  notice.kind === "unsupported-role"
                    ? "auth.notice.unsupportedRole"
                    : notice.kind === "logout-server-failed"
                      ? "auth.notice.logoutServerFailed"
                      : notice.kind === "password-reset-success"
                        ? "auth.notice.passwordResetSuccess"
                        : "auth.notice.sessionExpired",
                )}
              />
            ) : null}

            {submitError ? (
              <InlineNotice tone="danger" message={submitError} />
            ) : null}

            <TextInputField
              label={t("auth.login.emailLabel")}
              placeholder={t("auth.login.emailPlaceholder")}
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                if (emailError) setEmailError(undefined);
                if (submitError) {
                  setSubmitError(undefined);
                  setCanRetry(false);
                }
              }}
              error={emailError}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
              editable={!submitting}
            />

            <PasswordInputField
              label={t("auth.login.passwordLabel")}
              placeholder={t("auth.login.passwordPlaceholder")}
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                if (passwordError) setPasswordError(undefined);
                if (submitError) {
                  setSubmitError(undefined);
                  setCanRetry(false);
                }
              }}
              error={passwordError}
              textContentType="password"
              editable={!submitting}
            />

            <Button
              label={canRetry ? t("common.retry") : t("auth.login.submit")}
              loading={submitting}
              onPress={() => void handleSubmit()}
            />

            <Button
              label={t("auth.login.forgotPassword")}
              variant="ghost"
              disabled={submitting}
              onPress={onForgotPassword}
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
    gap: spacing.xxl,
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
});
