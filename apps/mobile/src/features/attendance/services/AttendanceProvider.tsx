import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { PublicKeysLocalStore } from "../data/local/publicKeysLocalStore";
import type { SyncQueueLocalStore } from "../data/local/syncQueueLocalStore";
import type { PublicKeyService } from "./publicKeyService";

export interface AttendanceContextValue {
  readonly publicKeyService: PublicKeyService;
  readonly publicKeysLocalStore: PublicKeysLocalStore;
  readonly syncQueueLocalStore: SyncQueueLocalStore;
}

const AttendanceContext = createContext<AttendanceContextValue | null>(null);

export interface AttendanceProviderProps extends AttendanceContextValue {
  readonly children: ReactNode;
}

export function AttendanceProvider({
  publicKeyService,
  publicKeysLocalStore,
  syncQueueLocalStore,
  children,
}: AttendanceProviderProps) {
  const value = useMemo<AttendanceContextValue>(
    () => ({ publicKeyService, publicKeysLocalStore, syncQueueLocalStore }),
    [publicKeyService, publicKeysLocalStore, syncQueueLocalStore],
  );

  return (
    <AttendanceContext.Provider value={value}>
      {children}
    </AttendanceContext.Provider>
  );
}

export function useAttendanceServices(): AttendanceContextValue {
  const value = useContext(AttendanceContext);
  if (!value) {
    throw new Error(
      "useAttendanceServices must be used within AttendanceProvider",
    );
  }
  return value;
}
