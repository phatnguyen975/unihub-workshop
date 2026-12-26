import { useState } from "react";
import {
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { StatusBar } from "expo-status-bar";
import {
  ChevronRight,
  KeyRound,
  MonitorSmartphone,
  Pencil,
  ShieldCheck,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n, type Locale } from "@/shared/i18n";
import {
  radii,
  spacing,
  typography,
  useTheme,
  type ThemePreference,
} from "@/shared/theme";
import { Button, Card, StatusBadge } from "@/shared/ui";
import { validateAvatarAsset } from "../model/accountSchemas";
import { mapAccountError } from "../model/accountErrorMapper";
import type { AvatarFileInput } from "../model/accountTypes";
import type { AuthUser, CachedStaffUser } from "../model/authTypes";
import { AvatarPickerButton } from "../ui/AvatarPickerButton";
import { ConfirmActionModal } from "../ui/ConfirmActionModal";
import { InlineNotice } from "../ui/InlineNotice";
import { SegmentedControl } from "../ui/SegmentedControl";

export interface AccountScreenProps {
  readonly user: AuthUser | CachedStaffUser;
  readonly organizationName?: string | null;
  readonly isOnline: boolean;
  readonly pendingSyncCount: number;
  readonly onRefresh: () => Promise<void>;
  readonly onUploadAvatar: (file: AvatarFileInput) => Promise<AuthUser>;
  readonly onEditProfile: () => void;
  readonly onChangePassword: () => void;
  readonly onOpenSessions: () => void;
  readonly onGoToWorkshops: () => void;
  readonly onSignOut: () => Promise<void>;
}

type FeedbackState = {
  readonly tone: "success" | "danger" | "warning";
  readonly message: string;
} | null;

type PermissionDialog = "library" | "camera" | null;

export function AccountScreen({
  user,
  organizationName,
  isOnline,
  pendingSyncCount,
  onRefresh,
  onUploadAvatar,
  onEditProfile,
  onChangePassword,
  onOpenSessions,
  onGoToWorkshops,
  onSignOut,
}: AccountScreenProps) {
  const { colors, mode, preference, setPreference } = useTheme();
  const { t, locale, setLocale } = useI18n();
  const [refreshing, setRefreshing] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [showPhotoSheet, setShowPhotoSheet] = useState(false);
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [permissionDialog, setPermissionDialog] =
    useState<PermissionDialog>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  async function handleRefresh() {
    if (!isOnline) {
      return;
    }
    setRefreshing(true);
    setFeedback(null);
    try {
      await onRefresh();
    } catch (error) {
      const mapped = mapAccountError(error);
      setFeedback({ tone: "danger", message: t(mapped.messageKey) });
    } finally {
      setRefreshing(false);
    }
  }

  function handleThemeChange(next: ThemePreference) {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
      () => undefined,
    );
    setPreference(next);
  }

  function handleLocaleChange(next: Locale) {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
      () => undefined,
    );
    setLocale(next);
  }

  async function pickAvatar(source: "library" | "camera") {
    setShowPhotoSheet(false);
    setFeedback(null);

    const permission =
      source === "library"
        ? await ImagePicker.requestMediaLibraryPermissionsAsync()
        : await ImagePicker.requestCameraPermissionsAsync();

    if (!permission.granted) {
      setPermissionDialog(source);
      return;
    }

    const result =
      source === "library"
        ? await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.85,
          })
        : await ImagePicker.launchCameraAsync({
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.85,
          });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return;
    }

    const asset = result.assets[0];
    const fileName = asset.fileName ?? `avatar-${Date.now()}.jpg`;
    const mimeType = asset.mimeType ?? "image/jpeg";
    const validation = validateAvatarAsset({
      uri: asset.uri,
      fileName,
      mimeType,
      fileSize: asset.fileSize,
    });

    if (!validation.ok) {
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => undefined);
      setFeedback({
        tone: "danger",
        message:
          validation.reason === "too-large"
            ? t("account.avatar.errorTooLarge")
            : t("account.avatar.errorInvalidType"),
      });
      return;
    }

    setUploadingAvatar(true);
    try {
      await onUploadAvatar({
        uri: asset.uri,
        fileName,
        mimeType,
        fileSize: asset.fileSize,
      });
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => undefined);
      setFeedback({ tone: "success", message: t("account.avatar.updated") });
    } catch (error) {
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => undefined);
      const mapped = mapAccountError(error);
      setFeedback({ tone: "danger", message: t(mapped.messageKey) });
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function confirmSignOut() {
    setSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
      setShowSignOutModal(false);
    }
  }

  const pendingBody = t("account.signOut.pendingBody").replace(
    "{{count}}",
    String(pendingSyncCount),
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            enabled={isOnline}
            tintColor={colors.brand}
          />
        }
      >
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: colors.ink }]}>
              {t("account.title")}
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              {t("account.subtitle")}
            </Text>
          </View>
          {!isOnline ? (
            <StatusBadge label={t("common.offline")} tone="warning" />
          ) : null}
        </View>

        {!isOnline ? (
          <InlineNotice tone="warning" message={t("account.offlineNotice")} />
        ) : null}

        {feedback ? (
          <InlineNotice tone={feedback.tone} message={feedback.message} />
        ) : null}

        <Card style={styles.profileCard}>
          <View style={styles.profileTopRow}>
            <AvatarPickerButton
              fullName={user.fullName}
              avatarUrl={user.avatarUrl}
              loading={uploadingAvatar}
              disabled={!isOnline}
              accessibilityLabel={t("account.accessibility.editAvatar")}
              onPress={() => setShowPhotoSheet(true)}
            />
            <View style={styles.profileInfo}>
              <View style={styles.nameRow}>
                <Text
                  numberOfLines={1}
                  style={[styles.name, { color: colors.ink }]}
                >
                  {user.fullName}
                </Text>
                <StatusBadge label={t("app.staffBadge")} tone="brand" />
              </View>
              <Text
                numberOfLines={1}
                style={[styles.email, { color: colors.muted }]}
              >
                {user.email}
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.metaText, { color: colors.muted }]}
              >
                {user.phoneNumber ?? t("account.notProvided")}
              </Text>
              {organizationName ? (
                <View style={styles.orgRow}>
                  <ShieldCheck size={14} color={colors.brand} strokeWidth={2} />
                  <Text
                    numberOfLines={1}
                    style={[styles.orgText, { color: colors.ink }]}
                  >
                    {organizationName}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          <Button
            label={t("account.editProfile")}
            variant="secondary"
            disabled={!isOnline}
            onPress={onEditProfile}
            style={styles.editProfileBtn}
          />
          <Pressable
            accessibilityRole="button"
            disabled={!isOnline || uploadingAvatar}
            onPress={() => setShowPhotoSheet(true)}
            style={styles.changePhotoLink}
          >
            <Pencil size={14} color={isOnline ? colors.brand : colors.muted} />
            <Text
              style={[
                styles.changePhotoText,
                { color: isOnline ? colors.brand : colors.muted },
              ]}
            >
              {uploadingAvatar
                ? t("account.uploadingPhoto")
                : t("account.changePhoto")}
            </Text>
          </Pressable>
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>
            {t("account.preferences.title")}
          </Text>
          <View style={styles.prefGroup}>
            <Text style={[styles.prefLabel, { color: colors.muted }]}>
              {t("account.preferences.appearance")}
            </Text>
            <SegmentedControl<ThemePreference>
              accessibilityLabel={t("account.preferences.appearance")}
              value={preference}
              onChange={handleThemeChange}
              options={[
                {
                  value: "system",
                  label: t("account.preferences.themeSystem"),
                },
                { value: "light", label: t("account.preferences.themeLight") },
                { value: "dark", label: t("account.preferences.themeDark") },
              ]}
            />
          </View>
          <View style={styles.prefGroup}>
            <Text style={[styles.prefLabel, { color: colors.muted }]}>
              {t("account.preferences.language")}
            </Text>
            <SegmentedControl<Locale>
              accessibilityLabel={t("account.preferences.language")}
              value={locale}
              onChange={handleLocaleChange}
              options={[
                { value: "en", label: t("account.preferences.langEn") },
                { value: "vi", label: t("account.preferences.langVi") },
              ]}
            />
          </View>
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>
            {t("account.security.title")}
          </Text>

          <Pressable
            accessibilityRole="button"
            disabled={!isOnline}
            onPress={onChangePassword}
            style={({ pressed }) => [
              styles.rowItem,
              {
                borderBottomColor: colors.line,
                opacity: !isOnline ? 0.55 : pressed ? 0.75 : 1,
              },
            ]}
          >
            <View style={[styles.iconBox, { backgroundColor: colors.tint }]}>
              <KeyRound size={18} color={colors.brand} strokeWidth={2} />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.ink }]}>
                {t("account.security.changePassword")}
              </Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                {t("account.security.changePasswordDesc")}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={!isOnline}
            onPress={onOpenSessions}
            style={({ pressed }) => [
              styles.rowItemNoBorder,
              { opacity: !isOnline ? 0.55 : pressed ? 0.75 : 1 },
            ]}
          >
            <View style={[styles.iconBox, { backgroundColor: colors.tint }]}>
              <MonitorSmartphone
                size={18}
                color={colors.brand}
                strokeWidth={2}
              />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.ink }]}>
                {t("account.security.activeSessions")}
              </Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                {t("account.security.activeSessionsDesc")}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>
        </Card>

        <Button
          label={t("shell.account.signOut")}
          variant="danger"
          onPress={() => setShowSignOutModal(true)}
          accessibilityLabel={t("shell.account.signOut")}
          style={styles.signOutBtn}
        />
      </ScrollView>

      <Modal
        visible={showPhotoSheet}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPhotoSheet(false)}
      >
        <Pressable
          style={[
            styles.sheetBackdrop,
            { backgroundColor: colors.cameraScrim },
          ]}
          onPress={() => setShowPhotoSheet(false)}
        >
          <Pressable
            style={[
              styles.sheetCard,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.line,
              },
            ]}
            onPress={() => undefined}
          >
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>
              {t("account.avatar.sheetTitle")}
            </Text>
            <Button
              label={t("account.avatar.chooseGallery")}
              variant="secondary"
              onPress={() => void pickAvatar("library")}
            />
            <Button
              label={t("account.avatar.takePhoto")}
              variant="secondary"
              onPress={() => void pickAvatar("camera")}
            />
            <Button
              label={t("common.cancel")}
              variant="ghost"
              onPress={() => setShowPhotoSheet(false)}
            />
          </Pressable>
        </Pressable>
      </Modal>

      <ConfirmActionModal
        visible={permissionDialog !== null}
        title={t("account.avatar.permissionTitle")}
        body={
          permissionDialog === "camera"
            ? t("account.avatar.permissionCameraBody")
            : t("account.avatar.permissionLibraryBody")
        }
        confirmLabel={t("account.avatar.openSettings")}
        confirmVariant="primary"
        cancelLabel={t("common.close")}
        onConfirm={() => {
          setPermissionDialog(null);
          void Linking.openSettings();
        }}
        onCancel={() => setPermissionDialog(null)}
      />

      <ConfirmActionModal
        visible={showSignOutModal}
        title={
          pendingSyncCount > 0
            ? t("account.signOut.pendingTitle")
            : t("account.signOut.confirmTitle")
        }
        body={
          pendingSyncCount > 0 ? pendingBody : t("account.signOut.confirmBody")
        }
        secondaryLabel={
          pendingSyncCount > 0 ? t("account.signOut.goToWorkshops") : undefined
        }
        onSecondary={
          pendingSyncCount > 0
            ? () => {
                setShowSignOutModal(false);
                onGoToWorkshops();
              }
            : undefined
        }
        confirmLabel={
          pendingSyncCount > 0
            ? t("account.signOut.confirmAnyway")
            : t("shell.account.signOut")
        }
        confirmVariant="danger"
        cancelLabel={t("common.cancel")}
        loading={signingOut}
        onConfirm={() => void confirmSignOut()}
        onCancel={() => setShowSignOutModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: { ...typography.title },
  subtitle: { ...typography.meta },
  profileCard: {
    gap: spacing.md,
  },
  profileTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },
  profileInfo: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  name: { ...typography.sectionTitle, flex: 1 },
  email: { ...typography.meta },
  metaText: {
    ...typography.meta,
    fontVariant: ["tabular-nums"],
  },
  orgRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: 2,
  },
  orgText: {
    ...typography.caption,
    flex: 1,
  },
  editProfileBtn: {
    marginTop: spacing.xs,
  },
  changePhotoLink: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
  },
  changePhotoText: {
    ...typography.meta,
    fontWeight: "600",
  },
  sectionCard: {
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.sectionTitle,
  },
  prefGroup: {
    gap: spacing.xs,
  },
  prefLabel: {
    ...typography.caption,
  },
  rowItem: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowItemNoBorder: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: radii.control,
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    ...typography.bodyStrong,
  },
  rowDesc: {
    ...typography.caption,
  },
  signOutBtn: {
    marginTop: spacing.xs,
  },
  sheetBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    padding: spacing.lg,
  },
  sheetCard: {
    borderRadius: radii.sheet,
    borderWidth: 1,
    padding: spacing.xl,
    gap: spacing.sm,
  },
});
