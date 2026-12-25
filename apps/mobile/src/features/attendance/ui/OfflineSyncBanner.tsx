import { Pressable, StyleSheet, Text } from "react-native";
import { CloudOff, UploadCloud } from "lucide-react-native";
import { useI18n } from "@/shared/i18n";
import { radii, spacing, typography, useTheme } from "@/shared/theme";

export interface OfflineSyncBannerProps {
  readonly isOnline: boolean;
  readonly pendingSyncCount: number;
  readonly onPress?: () => void;
}

export function OfflineSyncBanner({
  isOnline,
  pendingSyncCount,
  onPress,
}: OfflineSyncBannerProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  if (isOnline && pendingSyncCount === 0) {
    return null;
  }

  const label = !isOnline
    ? pendingSyncCount > 0
      ? t("attendance.capture.offlineBanner").replace(
          "{{count}}",
          String(pendingSyncCount),
        )
      : t("attendance.capture.offlineOnlyBanner")
    : t("attendance.capture.pendingBanner").replace(
        "{{count}}",
        String(pendingSyncCount),
      );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      style={[
        styles.banner,
        {
          backgroundColor: colors.warningSurface,
          borderColor: colors.warning,
        },
      ]}
    >
      {!isOnline ? (
        <CloudOff size={16} color={colors.warning} />
      ) : (
        <UploadCloud size={16} color={colors.warning} />
      )}
      <Text style={[styles.text, { color: colors.warning }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.control,
    borderWidth: 1,
  },
  text: {
    ...typography.caption,
    fontWeight: "600",
    flex: 1,
    fontVariant: ["tabular-nums"],
  },
});
