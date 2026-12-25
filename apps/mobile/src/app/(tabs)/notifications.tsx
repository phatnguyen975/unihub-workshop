import { StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "@/shared/i18n";
import { spacing, typography, useTheme } from "@/shared/theme";
import { Card } from "@/shared/ui";

export default function NotificationsPlaceholderRoute() {
  const { colors, mode } = useTheme();
  const { t } = useI18n();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.ink }]}>
          {t("shell.notificationsPlaceholderTitle")}
        </Text>
        <Card style={styles.card}>
          <Text style={[styles.body, { color: colors.muted }]}>
            {t("shell.notificationsPlaceholderBody")}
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
