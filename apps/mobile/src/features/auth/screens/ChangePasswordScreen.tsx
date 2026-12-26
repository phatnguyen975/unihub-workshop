import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { StatusBar } from "expo-status-bar";
import { Check, ChevronLeft, Circle } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "@/shared/i18n";
import { spacing, typography, useTheme } from "@/shared/theme";
import { Button, Card } from "@/shared/ui";
import { mapAccountError } from "../model/accountErrorMapper";
import { changePasswordSchema } from "../model/accountSchemas";
import type { ChangePasswordInput } from "../model/accountTypes";
import { evaluatePasswordPolicy } from "../model/authSchemas";
import { InlineNotice } from "../ui/InlineNotice";
import { PasswordInputField } from "../ui/PasswordInputField";

export interface ChangePasswordScreenProps {
  readonly isOnline: boolean;
  readonly onSubmit: (input: ChangePasswordInput) => Promise<void>;
  readonly onBack: () => void;
}

export function ChangePasswordScreen({
  isOnline,
  onSubmit,
  onBack,
}: ChangePasswordScreenProps) {
  const { colors, mode } = useTheme();
  const { t } = useI18n();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [currentError, setCurrentError] = useState<string | undefined>();
  const [newError, setNewError] = useState<string | undefined>();
  const [confirmError, setConfirmError] = useState<string | undefined>();
  const [banner, setBanner] = useState<{
    readonly tone: "success" | "danger";
    readonly message: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const policy = evaluatePasswordPolicy(newPassword, currentPassword);

  const policyItems = [
    { ok: policy.minLength, label: t("auth.policy.minLength") },
    { ok: policy.hasUpper, label: t("auth.policy.upper") },
    { ok: policy.hasLower, label: t("auth.policy.lower") },
    { ok: policy.hasDigit, label: t("auth.policy.digit") },
    { ok: policy.hasSpecial, label: t("auth.policy.special") },
    {
      ok: policy.differsFromCurrent,
      label: t("account.password.policyDifferent"),
    },
  ];

  async function handleSubmit() {
    setCurrentError(undefined);
    setNewError(undefined);
    setConfirmError(undefined);
    setBanner(null);

    if (currentPassword.length === 0) {
      setCurrentError(t("account.password.validation.currentRequired"));
      return;
    }

    const parsed = changePasswordSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "newPassword") {
          setNewError(
            issue.message === "same_as_current"
              ? t("account.password.error.sameAsCurrent")
              : t("auth.validation.passwordPolicy"),
          );
        } else if (issue.path[0] === "confirmPassword") {
          setConfirmError(t("auth.validation.passwordMismatch"));
        }
      }
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({ currentPassword, newPassword });
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => undefined);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setBanner({
        tone: "success",
        message: t("account.password.updated"),
      });
    } catch (error) {
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => undefined);
      const mapped = mapAccountError(error);
      const baseMessage = t(mapped.messageKey);
      const message = mapped.retryAfterSeconds
        ? `${baseMessage} ${t("account.error.retryAfter").replace(
            "{{seconds}}",
            String(mapped.retryAfterSeconds),
          )}`
        : baseMessage;
      if (mapped.field === "currentPassword") {
        setCurrentError(message);
      } else if (mapped.field === "newPassword") {
        setNewError(message);
      } else {
        setBanner({ tone: "danger", message });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("common.close")}
            onPress={onBack}
            style={styles.backBtn}
          >
            <ChevronLeft size={24} color={colors.ink} />
          </Pressable>
          <Text style={[styles.title, { color: colors.ink }]}>
            {t("account.password.title")}
          </Text>
          <View style={styles.backBtn} />
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {!isOnline ? (
            <InlineNotice tone="warning" message={t("account.offlineNotice")} />
          ) : null}

          {banner ? (
            <InlineNotice tone={banner.tone} message={banner.message} />
          ) : null}

          <Card style={styles.card}>
            <PasswordInputField
              label={t("account.password.currentLabel")}
              placeholder={t("account.password.currentPlaceholder")}
              value={currentPassword}
              onChangeText={(text) => {
                setCurrentPassword(text);
                if (currentError) {
                  setCurrentError(undefined);
                }
              }}
              error={currentError}
              editable={isOnline && !submitting}
            />

            <PasswordInputField
              label={t("account.password.newLabel")}
              placeholder={t("account.password.newPlaceholder")}
              value={newPassword}
              onChangeText={(text) => {
                setNewPassword(text);
                if (newError) {
                  setNewError(undefined);
                }
              }}
              error={newError}
              editable={isOnline && !submitting}
            />

            <View style={styles.policyList}>
              {policyItems.map((item) => (
                <View key={item.label} style={styles.policyRow}>
                  {item.ok ? (
                    <Check size={14} color={colors.success} strokeWidth={2.5} />
                  ) : (
                    <Circle size={12} color={colors.muted} strokeWidth={2} />
                  )}
                  <Text
                    style={[
                      styles.policyText,
                      { color: item.ok ? colors.success : colors.muted },
                    ]}
                  >
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>

            <PasswordInputField
              label={t("account.password.confirmLabel")}
              placeholder={t("account.password.confirmPlaceholder")}
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                if (confirmError) {
                  setConfirmError(undefined);
                }
              }}
              error={confirmError}
              editable={isOnline && !submitting}
            />
          </Card>

          <Button
            label={t("account.password.submit")}
            loading={submitting}
            disabled={!isOnline}
            onPress={() => void handleSubmit()}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    ...typography.sectionTitle,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  card: {
    gap: spacing.md,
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
