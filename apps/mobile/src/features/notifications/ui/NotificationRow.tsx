import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { useI18n } from "@/shared/i18n";
import { radii, spacing, typography, useTheme } from "@/shared/theme";
import {
  formatNotificationContent,
  formatNotificationTimestamp,
  resolveNotificationWorkshopId,
} from "../model/notificationFormatter";
import type { NotificationItem } from "../model/notificationTypes";

export interface NotificationRowProps {
  readonly item: NotificationItem;
  readonly onPress: (item: NotificationItem, workshopId: string | null) => void;
}

export function NotificationRow({ item, onPress }: NotificationRowProps) {
  const { colors } = useTheme();
  const { locale, t } = useI18n();
  const content = formatNotificationContent(item, t);
  const workshopId = resolveNotificationWorkshopId(item);
  const formattedTime = formatNotificationTimestamp(item.createdAt, locale);
  const stateLabel = item.isRead
    ? t("notifications.badge.read")
    : t("notifications.badge.unread");
  const actionHint = workshopId
    ? `, ${t("notifications.accessibility.openWorkshop")}`
    : "";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${content.title}, ${stateLabel}, ${formattedTime}${actionHint}`}
      accessibilityState={{ selected: !item.isRead }}
      onPress={() => onPress(item, workshopId)}
      style={({ pressed }) => [
        styles.container,
        {
          backgroundColor: item.isRead ? colors.surface : colors.tint,
          borderColor: item.isRead ? colors.line : colors.brand,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={styles.indicatorColumn}>
        {!item.isRead ? (
          <View style={[styles.dot, { backgroundColor: colors.brand }]} />
        ) : (
          <View style={styles.dotPlaceholder} />
        )}
      </View>

      <View style={styles.contentColumn}>
        <View style={styles.headerRow}>
          <Text
            style={[
              item.isRead ? typography.body : typography.bodyStrong,
              styles.title,
              { color: colors.ink },
            ]}
            numberOfLines={2}
          >
            {content.title}
          </Text>
          <Text style={[styles.timestamp, { color: colors.muted }]}>
            {formattedTime}
          </Text>
        </View>
        <Text style={[styles.body, { color: colors.muted }]} numberOfLines={3}>
          {content.body}
        </Text>
      </View>

      {workshopId ? (
        <View style={styles.chevronColumn}>
          <ChevronRight size={18} color={colors.muted} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-start",
    minHeight: 72,
    borderRadius: radii.card,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
  },
  indicatorColumn: {
    paddingTop: spacing.xs + 2,
    width: 10,
    alignItems: "center",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
  },
  dotPlaceholder: {
    width: 8,
    height: 8,
  },
  contentColumn: {
    flex: 1,
    gap: spacing.xs,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  title: {
    flex: 1,
  },
  timestamp: {
    ...typography.caption,
    lineHeight: typography.body.lineHeight,
    fontVariant: ["tabular-nums"],
  },
  body: {
    ...typography.meta,
  },
  chevronColumn: {
    justifyContent: "center",
    alignSelf: "center",
    paddingLeft: spacing.xs,
  },
});
