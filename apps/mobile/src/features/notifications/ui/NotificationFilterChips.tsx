import { Pressable, StyleSheet, Text, View } from "react-native";
import { useI18n } from "@/shared/i18n";
import { radii, spacing, typography, useTheme } from "@/shared/theme";
import type { NotificationFilter } from "../model/notificationTypes";

export interface NotificationFilterChipsProps {
  readonly filter: NotificationFilter;
  readonly unreadCount: number;
  readonly onChange: (next: NotificationFilter) => void;
}

export function NotificationFilterChips({
  filter,
  unreadCount,
  onChange,
}: NotificationFilterChipsProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const unreadLabel =
    unreadCount > 0
      ? t("notifications.filter.unreadCount").replace(
          "{{count}}",
          unreadCount > 99 ? "99+" : String(unreadCount),
        )
      : t("notifications.filter.unread");

  const options: ReadonlyArray<{
    readonly value: NotificationFilter;
    readonly label: string;
  }> = [
    { value: "all", label: t("notifications.filter.all") },
    { value: "unread", label: unreadLabel },
  ];

  return (
    <View style={styles.row} accessibilityRole="tablist">
      {options.map((option) => {
        const selected = filter === option.value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: selected ? colors.tint : colors.surface,
                borderColor: selected ? colors.brand : colors.line,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.label,
                { color: selected ? colors.brand : colors.ink },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    ...typography.caption,
    fontVariant: ["tabular-nums"],
  },
});
