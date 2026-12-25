import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "@/shared/i18n";
import { useNetworkStatus } from "@/shared/platform";
import { spacing, typography, useTheme } from "@/shared/theme";
import { Button, Card, StatusBadge } from "@/shared/ui";
import { useAuth } from "@/features/auth";

export default function AccountPlaceholderRoute() {
  const { colors, mode } = useTheme();
  const { t } = useI18n();
  const { state, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const user = state.status === "authenticated" ? state.user : null;
  const { isOnline } = useNetworkStatus();
  const isOffline =
    !isOnline || (state.status === "authenticated" && state.isOfflineRestored);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <View style={styles.content}>
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: colors.ink }]}>
            {t("shell.account.title")}
          </Text>
          {isOffline ? (
            <StatusBadge label={t("auth.offlineRestored")} tone="warning" />
          ) : null}
        </View>
        <Card style={styles.card}>
          {user ? (
            <>
              <Text style={[styles.label, { color: colors.muted }]}>
                {t("shell.account.signedInAs")}
              </Text>
              <View style={styles.nameRow}>
                <Text style={[styles.name, { color: colors.ink }]}>
                  {user.fullName}
                </Text>
                <StatusBadge label={t("app.staffBadge")} tone="brand" />
              </View>
              <Text style={[styles.email, { color: colors.muted }]}>
                {user.email}
              </Text>
            </>
          ) : null}
        </Card>
        <Button
          label={t("shell.account.signOut")}
          variant="danger"
          loading={signingOut}
          onPress={() => void handleSignOut()}
        />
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
    gap: spacing.lg,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  title: { ...typography.title, flex: 1 },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  card: { gap: spacing.xs + 2 },
  label: { ...typography.caption },
  name: { ...typography.sectionTitle, flex: 1 },
  email: { ...typography.meta },
});
