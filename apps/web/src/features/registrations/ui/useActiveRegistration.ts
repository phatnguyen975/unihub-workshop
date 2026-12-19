import { useEffect, useState } from "react";
import type { RegistrationDetail } from "../model/wallet";
import type { WalletService } from "../services/contract";

interface ActiveRegistrationLookup {
  service: WalletService;
  studentId: string;
  workshopId: string;
  registration: RegistrationDetail | null;
}

/**
 * Loads the current student's active registration for one workshop.
 * A keyed result prevents a previous student's/workshop's state from flashing
 * while the next lookup is pending; callers share the same service contract.
 */
export function useActiveRegistration(
  service: WalletService,
  studentId: string,
  workshopId: string,
): {
  activeRegistration: RegistrationDetail | null;
  isLoading: boolean;
  setActiveRegistration: (registration: RegistrationDetail) => void;
} {
  const [lookup, setLookup] = useState<ActiveRegistrationLookup | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    void service
      .findActiveRegistrationForWorkshop(
        studentId,
        workshopId,
        controller.signal,
      )
      .then(
        (registration) => {
          if (!cancelled) {
            setLookup({ service, studentId, workshopId, registration });
          }
        },
        () => {
          if (!cancelled) {
            setLookup({ service, studentId, workshopId, registration: null });
          }
        },
      );

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [service, studentId, workshopId]);

  const isCurrentLookup =
    lookup?.service === service &&
    lookup.studentId === studentId &&
    lookup.workshopId === workshopId;

  return {
    activeRegistration: isCurrentLookup ? lookup.registration : null,
    isLoading: !isCurrentLookup,
    setActiveRegistration: (registration) =>
      setLookup({ service, studentId, workshopId, registration }),
  };
}
