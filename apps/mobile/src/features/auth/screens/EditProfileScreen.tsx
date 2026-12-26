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
import { ChevronLeft } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "@/shared/i18n";
import { spacing, typography, useTheme } from "@/shared/theme";
import { Button, Card, TextInputField } from "@/shared/ui";
import { mapAccountError } from "../model/accountErrorMapper";
import {
  buildUpdateProfilePayload,
  updateProfileSchema,
} from "../model/accountSchemas";
import type { UpdateProfileInput } from "../model/accountTypes";
import type { AuthUser, CachedStaffUser } from "../model/authTypes";
import { InlineNotice } from "../ui/InlineNotice";

export interface EditProfileScreenProps {
  readonly user: AuthUser | CachedStaffUser;
  readonly isOnline: boolean;
  readonly onSave: (input: UpdateProfileInput) => Promise<AuthUser>;
  readonly onBack: () => void;
}

export function EditProfileScreen({
  user,
  isOnline,
  onSave,
  onBack,
}: EditProfileScreenProps) {
  const { colors, mode } = useTheme();
  const { t } = useI18n();
  const [fullName, setFullName] = useState(user.fullName);
  const [phoneNumber, setPhoneNumber] = useState(user.phoneNumber ?? "");
  const [fullNameError, setFullNameError] = useState<string | undefined>();
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [banner, setBanner] = useState<{
    readonly tone: "success" | "danger";
    readonly message: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const pendingPayload = buildUpdateProfilePayload(
    { fullName: user.fullName, phoneNumber: user.phoneNumber },
    { fullName, phoneNumber },
  );

  async function handleSave() {
    setFullNameError(undefined);
    setPhoneError(undefined);
    setBanner(null);

    const parsed = updateProfileSchema.safeParse({ fullName, phoneNumber });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "fullName") {
          setFullNameError(
            fullName.trim().length === 0
              ? t("account.profile.validation.fullNameRequired")
              : t("account.profile.validation.fullNameTooLong"),
          );
        } else if (issue.path[0] === "phoneNumber") {
          setPhoneError(t("account.profile.validation.phoneInvalid"));
        }
      }
      return;
    }

    const payload = buildUpdateProfilePayload(
      { fullName: user.fullName, phoneNumber: user.phoneNumber },
      parsed.data,
    );
    if (!payload) {
      setBanner({
        tone: "danger",
        message: t("account.profile.validation.noChanges"),
      });
      return;
    }

    setSaving(true);
    try {
      await onSave(payload);
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => undefined);
      setBanner({ tone: "success", message: t("account.profile.updated") });
    } catch (error) {
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => undefined);
      const mapped = mapAccountError(error);
      if (mapped.field === "fullName") {
        setFullNameError(t(mapped.messageKey));
      } else if (mapped.field === "phoneNumber") {
        setPhoneError(t(mapped.messageKey));
      } else {
        setBanner({ tone: "danger", message: t(mapped.messageKey) });
      }
    } finally {
      setSaving(false);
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
            {t("account.profile.title")}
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
            <TextInputField
              label={t("account.profile.emailLabel")}
              value={user.email}
              editable={false}
              accessibilityState={{ disabled: true }}
            />

            <TextInputField
              label={t("account.profile.fullNameLabel")}
              placeholder={t("account.profile.fullNamePlaceholder")}
              value={fullName}
              onChangeText={(text) => {
                setFullName(text);
                if (fullNameError) {
                  setFullNameError(undefined);
                }
              }}
              error={fullNameError}
              editable={isOnline && !saving}
              autoCapitalize="words"
            />

            <TextInputField
              label={t("account.profile.phoneLabel")}
              placeholder={t("account.profile.phonePlaceholder")}
              value={phoneNumber}
              onChangeText={(text) => {
                setPhoneNumber(text);
                if (phoneError) {
                  setPhoneError(undefined);
                }
              }}
              error={phoneError}
              editable={isOnline && !saving}
              keyboardType="phone-pad"
            />
            <Text style={[styles.hint, { color: colors.muted }]}>
              {t("account.profile.phoneHint")}
            </Text>
          </Card>

          <Button
            label={t("account.profile.save")}
            loading={saving}
            disabled={!isOnline || !pendingPayload}
            onPress={() => void handleSave()}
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
  hint: {
    ...typography.caption,
  },
});
