import { StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "@/shared/i18n";
import { spacing, typography, useTheme } from "@/shared/theme";
import { Card, StatusBadge } from "@/shared/ui";
import { useAuth } from "@/features/auth";

export default function WorkshopsPlaceholderRoute() {
  const { colors, mode } = useTheme();
  const { t } = useI18n();
  const { state } = useAuth();
  const isOffline = state.status === "authenticated" && state.isOfflineRestored;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.ink }]}>
          {t("shell.workshopsPlaceholderTitle")}
        </Text>
        {isOffline ? (
          <StatusBadge label={t("auth.offlineRestored")} tone="warning" />
        ) : null}
        <Card style={styles.card}>
          <Text style={[styles.body, { color: colors.muted }]}>
            {t("shell.workshopsPlaceholderBody")}
          </Text>
        </Card>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    gap: spacing.md,
  },
  title: { ...typography.title },
  card: { gap: spacing.sm },
  body: { ...typography.meta },
});
