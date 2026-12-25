import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "@/features/auth";
import { WorkshopWorkspaceScreen } from "@/features/workshops";

export default function WorkshopWorkspaceRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state } = useAuth();
  const ownerUserId = state.status === "authenticated" ? state.user.id : null;

  return (
    <WorkshopWorkspaceScreen
      ownerUserId={ownerUserId}
      workshopId={id}
      onBack={() => router.back()}
    />
  );
}
