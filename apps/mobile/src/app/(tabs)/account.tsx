import { useCallback, useState } from "react";
import { useFocusEffect, useRouter, type Href } from "expo-router";
import { useNetworkStatus } from "@/shared/platform";
import { useAttendanceServices } from "@/features/attendance";
import { AccountScreen, useAuth } from "@/features/auth";
import { useWorkshopsServices } from "@/features/workshops";

export default function AccountRoute() {
  const router = useRouter();
  const { state, refreshProfile, uploadAvatar, signOut } = useAuth();
  const { syncQueueLocalStore } = useAttendanceServices();
  const { localStore: workshopsLocalStore } = useWorkshopsServices();
  const { isOnline } = useNetworkStatus();
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [organizationName, setOrganizationName] = useState<string | null>(null);

  const user = state.status === "authenticated" ? state.user : null;
  const userId = user?.id ?? null;

  useFocusEffect(
    useCallback(() => {
      if (!userId) {
        return;
      }
      let active = true;
      void Promise.all([
        syncQueueLocalStore.countPendingForUser(userId).catch(() => 0),
        workshopsLocalStore
          .listCached(userId, { preset: "all", search: "" })
          .then((result) => result.items[0]?.organizationName ?? null)
          .catch(() => null),
      ]).then(([count, orgName]) => {
        if (!active) {
          return;
        }
        setPendingSyncCount(count);
        setOrganizationName(orgName);
      });
      return () => {
        active = false;
      };
    }, [syncQueueLocalStore, userId, workshopsLocalStore]),
  );

  if (!user) {
    return null;
  }

  return (
    <AccountScreen
      user={user}
      organizationName={organizationName}
      isOnline={isOnline}
      pendingSyncCount={pendingSyncCount}
      onRefresh={async () => {
        await refreshProfile();
      }}
      onUploadAvatar={uploadAvatar}
      onEditProfile={() => router.push("/account/edit-profile" as Href)}
      onChangePassword={() => router.push("/account/change-password" as Href)}
      onOpenSessions={() => router.push("/account/sessions" as Href)}
      onGoToWorkshops={() => router.replace("/(tabs)/workshops" as Href)}
      onSignOut={signOut}
    />
  );
}
