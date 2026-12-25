import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { radii, spacing, typography, useTheme } from "@/shared/theme";
import type { WorkshopFilterPreset } from "../model/workshopTypes";

export interface FilterChipsProps {
  readonly value: WorkshopFilterPreset;
  readonly onChange: (next: WorkshopFilterPreset) => void;
}

const PRESETS: readonly {
  readonly id: WorkshopFilterPreset;
  readonly labelKey: TranslationKey;
}[] = [
  { id: "upcoming", labelKey: "workshops.filter.upcoming" },
  { id: "today", labelKey: "workshops.filter.today" },
  { id: "published", labelKey: "workshops.filter.published" },
  { id: "completed", labelKey: "workshops.filter.completed" },
  { id: "all", labelKey: "workshops.filter.all" },
];

export function FilterChips({ value, onChange }: FilterChipsProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {PRESETS.map((preset) => {
        const selected = value === preset.id;
        return (
          <Pressable
            key={preset.id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(preset.id)}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: selected ? colors.brand : colors.surface,
                borderColor: selected ? colors.brand : colors.line,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.label,
                { color: selected ? colors.onBrand : colors.ink },
              ]}
            >
              {t(preset.labelKey)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    ...typography.caption,
    fontWeight: "600",
  },
});
