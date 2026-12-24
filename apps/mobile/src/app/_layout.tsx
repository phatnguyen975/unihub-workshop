import { Stack } from "expo-router";
import { AppProviders } from "@/bootstrap/providers";

export default function RootLayout() {
  return (
    <AppProviders>
      <Stack screenOptions={{ headerShown: false }} />
    </AppProviders>
  );
}
