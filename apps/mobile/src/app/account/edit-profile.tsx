import { useRouter } from "expo-router";
import { useNetworkStatus } from "@/shared/platform";
import { EditProfileScreen, useAuth } from "@/features/auth";

export default function EditProfileRoute() {
  const router = useRouter();
  const { state, updateProfile } = useAuth();
  const { isOnline } = useNetworkStatus();

  if (state.status !== "authenticated") {
    return null;
  }

  return (
    <EditProfileScreen
      user={state.user}
      isOnline={isOnline}
      onSave={updateProfile}
      onBack={() => router.back()}
    />
  );
}
