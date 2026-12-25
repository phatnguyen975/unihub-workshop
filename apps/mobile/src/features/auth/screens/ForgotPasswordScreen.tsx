import { useEffect, useMemo, useState } from "react";
import {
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
import { BrandLogo, Button, Card, TextInputField } from "@/shared/ui";
import { formatAuthErrorMessage, mapAuthError } from "../model/authErrorMapper";
import {
  evaluatePasswordPolicy,
  forgotPasswordEmailSchema,
  resetPasswordSchema,
} from "../model/authSchemas";
import { useAuth } from "../services/AuthProvider";
import { InlineNotice } from "../ui/InlineNotice";
import { PasswordInputField } from "../ui/PasswordInputField";

export interface ForgotPasswordScreenProps {
  readonly onBackToLogin: () => void;
}

const RESEND_COOLDOWN_SECONDS = 60;

export function ForgotPasswordScreen({
  onBackToLogin,
}: ForgotPasswordScreenProps) {
  const { colors, mode } = useTheme();
  const { t } = useI18n();
  const { requestPasswordResetOtp, resetPassword } = useAuth();

  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [emailError, setEmailError] = useState<string | undefined>();
  const [otpError, setOtpError] = useState<string | undefined>();
  const [newPasswordError, setNewPasswordError] = useState<
    string | undefined
  >();
  const [confirmError, setConfirmError] = useState<string | undefined>();
  const [feedback, setFeedback] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    if (cooldownSeconds <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  function handleChangeEmail() {
    setStep("email");
    setOtp("");
    setOtpError(undefined);
    setNewPassword("");
    setNewPasswordError(undefined);
    setConfirmPassword("");
    setConfirmError(undefined);
    setFeedback(undefined);
    setSubmitError(undefined);
    setCooldownSeconds(0);
  }

  const policy = useMemo(
    () => evaluatePasswordPolicy(newPassword),
    [newPassword],
  );

  const policyItems = [
    { met: policy.minLength, label: t("auth.policy.minLength") },
    { met: policy.hasUpper, label: t("auth.policy.upper") },
    { met: policy.hasLower, label: t("auth.policy.lower") },
    { met: policy.hasDigit, label: t("auth.policy.digit") },
    { met: policy.hasSpecial, label: t("auth.policy.special") },
  ];

  async function handleSendOtp() {
    setSubmitError(undefined);
    setFeedback(undefined);
    setEmailError(undefined);

    const parsed = forgotPasswordEmailSchema.safeParse({ email });
    if (!parsed.success) {
      setEmailError(t("auth.validation.emailInvalid"));
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordResetOtp(parsed.data.email);
      setEmail(parsed.data.email);
      setFeedback(t("auth.forgot.otpSent"));
      setStep("reset");
      setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
    } catch (error) {
      const mapped = mapAuthError(error, "forgot-password");
      setSubmitError(formatAuthErrorMessage(mapped, t));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword() {
    setSubmitError(undefined);
    setFeedback(undefined);
    setOtpError(undefined);
    setNewPasswordError(undefined);
    setConfirmError(undefined);

    const parsed = resetPasswordSchema.safeParse({
      email,
      otp,
      newPassword,
      confirmPassword,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "otp") {
          setOtpError(t("auth.forgot.otpInvalid"));
        } else if (issue.path[0] === "confirmPassword") {
          setConfirmError(t("auth.validation.passwordMismatch"));
        } else if (issue.path[0] === "newPassword") {
          setNewPasswordError(t("auth.validation.passwordPolicy"));
        } else if (issue.path[0] === "email") {
          setEmailError(t("auth.validation.emailInvalid"));
        }
      }
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword({
        email: parsed.data.email,
        otp: parsed.data.otp,
        newPassword: parsed.data.newPassword,
      });
      onBackToLogin();
    } catch (error) {
      const mapped = mapAuthError(error, "forgot-password");
      setSubmitError(formatAuthErrorMessage(mapped, t));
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
              {t("auth.forgot.title")}
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              {step === "email"
                ? t("auth.forgot.subtitle")
                : t("auth.forgot.resetSubtitle")}
            </Text>

            {feedback ? (
              <InlineNotice tone="success" message={feedback} />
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
                if (submitError) setSubmitError(undefined);
              }}
              error={emailError}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
              editable={!submitting && step === "email"}
            />

            {step === "email" ? (
              <Button
                label={t("auth.forgot.sendOtp")}
                loading={submitting}
                onPress={() => void handleSendOtp()}
              />
            ) : (
              <>
                <TextInputField
                  label={t("auth.forgot.otpLabel")}
                  placeholder={t("auth.forgot.otpPlaceholder")}
                  value={otp}
                  onChangeText={(value) => {
                    setOtp(value.replace(/[^0-9]/g, "").slice(0, 6));
                    if (otpError) setOtpError(undefined);
                    if (submitError) setSubmitError(undefined);
                  }}
                  error={otpError}
                  keyboardType="number-pad"
                  maxLength={6}
                  editable={!submitting}
                />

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
                  label={t("auth.forgot.submit")}
                  loading={submitting}
                  onPress={() => void handleResetPassword()}
                />

                <Button
                  label={
                    cooldownSeconds > 0
                      ? t("auth.forgot.resendCooldown").replace(
                          "{{seconds}}",
                          String(cooldownSeconds),
                        )
                      : t("auth.forgot.resendOtp")
                  }
                  variant="secondary"
                  disabled={submitting || cooldownSeconds > 0}
                  onPress={() => void handleSendOtp()}
                />

                <Button
                  label={t("auth.forgot.changeEmail")}
                  variant="secondary"
                  disabled={submitting}
                  onPress={handleChangeEmail}
                />
              </>
            )}

            <Button
              label={t("auth.tempPassword.backToLogin")}
              variant="ghost"
              disabled={submitting}
              onPress={onBackToLogin}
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
