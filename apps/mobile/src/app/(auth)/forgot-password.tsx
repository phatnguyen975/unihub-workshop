import { useRouter, type Href } from "expo-router";
import { ForgotPasswordScreen } from "@/features/auth";

export default function ForgotPasswordRoute() {
  const router = useRouter();
  return (
    <ForgotPasswordScreen
      onBackToLogin={() => router.replace("/(auth)/login" as Href)}
    />
  );
}
