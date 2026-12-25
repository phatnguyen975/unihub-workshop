import { useRouter, type Href } from "expo-router";
import { useAuth } from "@/features/auth";
import { AssignedWorkshopsScreen } from "@/features/workshops";

export default function WorkshopsRoute() {
  const router = useRouter();
  const { state } = useAuth();
  const ownerUserId = state.status === "authenticated" ? state.user.id : null;
  const isOfflineRestored =
    state.status === "authenticated" && state.isOfflineRestored;

  return (
    <AssignedWorkshopsScreen
      ownerUserId={ownerUserId}
      isOfflineRestored={isOfflineRestored}
      onSelectWorkshop={(workshop) => {
        router.push(`/workshops/${workshop.id}` as Href);
      }}
    />
  );
}
