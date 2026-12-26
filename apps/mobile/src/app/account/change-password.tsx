import { useRouter } from "expo-router";
import { useNetworkStatus } from "@/shared/platform";
import { ChangePasswordScreen, useAuth } from "@/features/auth";

export default function ChangePasswordRoute() {
  const router = useRouter();
  const { state, changePassword } = useAuth();
  const { isOnline } = useNetworkStatus();

  if (state.status !== "authenticated") {
    return null;
  }

  return (
    <ChangePasswordScreen
      isOnline={isOnline}
      onSubmit={changePassword}
      onBack={() => router.back()}
    />
  );
}
