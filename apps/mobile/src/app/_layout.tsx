import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Stack, useRouter, useSegments, type Href } from "expo-router";
import { useTheme } from "@/shared/theme";
import { BrandLogo } from "@/shared/ui";
import { useAuth } from "@/features/auth";
import { AppProviders } from "@/bootstrap/providers";

function AuthNavigationGate() {
  const { state } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const { colors } = useTheme();

  useEffect(() => {
    if (state.status === "initializing") {
      return;
    }

    const routeSegments = segments as readonly string[];
    const inAuthGroup = routeSegments[0] === "(auth)";

    if (state.status === "unauthenticated") {
      if (
        !inAuthGroup ||
        (routeSegments[1] !== "login" && routeSegments[1] !== "forgot-password")
      ) {
        router.replace("/(auth)/login" as Href);
      }
      return;
    }

    if (state.status === "temporary-password-required") {
      if (!inAuthGroup || routeSegments[1] !== "temporary-password") {
        router.replace("/(auth)/temporary-password" as Href);
      }
      return;
    }

    if (inAuthGroup || routeSegments.length === 0) {
      router.replace("/(tabs)/workshops" as Href);
    }
  }, [router, segments, state.status]);

  if (state.status === "initializing") {
    return (
      <View style={[styles.splash, { backgroundColor: colors.canvas }]}>
        <BrandLogo size={52} />
        <ActivityIndicator color={colors.brand} size="small" />
      </View>
    );
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return (
    <AppProviders>
      <AuthNavigationGate />
    </AppProviders>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
  },
});
