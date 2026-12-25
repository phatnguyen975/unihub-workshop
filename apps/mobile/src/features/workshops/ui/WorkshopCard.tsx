import { Pressable, StyleSheet, Text, View } from "react-native";
import { Building2, Calendar, MapPin } from "lucide-react-native";
import { useI18n } from "@/shared/i18n";
import { radii, spacing, typography, useTheme } from "@/shared/theme";
import { StatusBadge } from "@/shared/ui";
import { formatWorkshopSchedule } from "../model/workshopDateFormat";
import type { AssignedWorkshopSummary } from "../model/workshopTypes";

export interface WorkshopCardProps {
  readonly workshop: AssignedWorkshopSummary;
  readonly onPress: (workshop: AssignedWorkshopSummary) => void;
}

export function WorkshopCard({ workshop, onPress }: WorkshopCardProps) {
  const { colors } = useTheme();
  const { locale, t } = useI18n();

  const isPublished = workshop.status === "PUBLISHED";
  const statusLabel = isPublished
    ? t("workshops.status.published")
    : t("workshops.status.completed");

  const scheduleText = formatWorkshopSchedule(
    workshop.startsAt,
    workshop.endsAt,
    workshop.timezone,
    locale,
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={workshop.title}
      onPress={() => onPress(workshop)}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.line,
          opacity: pressed ? 0.88 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.stripe,
          { backgroundColor: isPublished ? colors.brand : colors.muted },
        ]}
      />
      <View style={styles.body}>
        <View style={styles.topRow}>
          <Text
            numberOfLines={2}
            style={[styles.title, { color: colors.ink }]}
          >
            {workshop.title}
          </Text>
          <StatusBadge
            label={statusLabel}
            tone={isPublished ? "brand" : "neutral"}
          />
        </View>

        <View style={styles.metaRow}>
          <Calendar size={14} color={colors.muted} />
          <Text
            numberOfLines={1}
            style={[styles.metaText, { color: colors.muted }]}
          >
            {scheduleText}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <MapPin size={14} color={colors.muted} />
          <Text
            numberOfLines={1}
            style={[styles.metaText, { color: colors.muted }]}
          >
            {workshop.location}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Building2 size={14} color={colors.muted} />
          <Text
            numberOfLines={1}
            style={[styles.metaText, { color: colors.muted }]}
          >
            {workshop.organizationName}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    borderRadius: radii.card,
    borderWidth: 1,
    overflow: "hidden",
  },
  stripe: {
    width: 4,
  },
  body: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  title: {
    ...typography.sectionTitle,
    flex: 1,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  metaText: {
    ...typography.meta,
    flex: 1,
    fontVariant: ["tabular-nums"],
  },
});
