import { useRouter, type Href } from "expo-router";
import { LoginScreen } from "@/features/auth";

export default function LoginRoute() {
  const router = useRouter();
  return (
    <LoginScreen
      onForgotPassword={() => router.push("/(auth)/forgot-password" as Href)}
    />
  );
}
