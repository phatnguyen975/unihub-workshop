import { StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "@/shared/i18n";
import { spacing, typography, useTheme } from "@/shared/theme";
import { BrandLogo, Card, StatusBadge } from "@/shared/ui";

export default function HomeScreen() {
  const { colors, mode } = useTheme();
  const { t } = useI18n();

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.canvas }]}
    >
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <View style={styles.content}>
        <BrandLogo size={48} badgeText={t("app.staffBadge")} />
        <Card style={styles.card}>
          <StatusBadge label="Foundation Ready" tone="brand" />
          <Text style={[styles.title, { color: colors.ink }]}>
            {t("app.name")}
          </Text>
          <Text style={[styles.subtitle, { color: colors.muted }]}>
            {t("app.foundationSubtitle")}
          </Text>
        </Card>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    gap: spacing.xxl,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    gap: spacing.sm,
  },
  title: {
    ...typography.title,
  },
  subtitle: {
    ...typography.meta,
  },
});
