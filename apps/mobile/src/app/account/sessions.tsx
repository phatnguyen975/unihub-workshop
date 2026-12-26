import { useRouter } from "expo-router";
import { useNetworkStatus } from "@/shared/platform";
import { ActiveSessionsScreen, useAuth } from "@/features/auth";

export default function ActiveSessionsRoute() {
  const router = useRouter();
  const { state, listSessions, revokeSession, revokeOtherSessions } = useAuth();
  const { isOnline } = useNetworkStatus();

  if (state.status !== "authenticated") {
    return null;
  }

  return (
    <ActiveSessionsScreen
      isOnline={isOnline}
      onListSessions={listSessions}
      onRevokeSession={revokeSession}
      onRevokeOtherSessions={revokeOtherSessions}
      onBack={() => router.back()}
    />
  );
}
