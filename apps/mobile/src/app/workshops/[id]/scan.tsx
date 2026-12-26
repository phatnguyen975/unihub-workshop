import {
  Redirect,
  useLocalSearchParams,
  useRouter,
  type Href,
} from "expo-router";
import { useNetworkStatus } from "@/shared/platform";
import { QrScannerScreen } from "@/features/attendance";
import { useAuth } from "@/features/auth";

export default function QrScannerRoute() {
  const router = useRouter();
  const { id, stale } = useLocalSearchParams<{
    id?: string;
    stale?: string;
  }>();
  const { state } = useAuth();
  const { isOnline } = useNetworkStatus();

  if (state.status !== "authenticated") {
    return <Redirect href="/login" />;
  }

  return (
    <QrScannerScreen
      ownerUserId={state.user.id}
      workshopId={id}
      isOnline={isOnline}
      isStale={stale === "1"}
      onClose={() => router.back()}
      onOpenQueue={() => {
        if (!id) {
          router.back();
          return;
        }
        router.replace(
          `/workshops/${encodeURIComponent(id)}?tab=queue` as Href,
        );
      }}
    />
  );
}
