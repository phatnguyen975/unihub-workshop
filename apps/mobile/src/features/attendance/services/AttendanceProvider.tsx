import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { PublicKeysLocalStore } from "../data/local/publicKeysLocalStore";
import type { PublicKeyService } from "./publicKeyService";

export interface AttendanceContextValue {
  readonly publicKeyService: PublicKeyService;
  readonly publicKeysLocalStore: PublicKeysLocalStore;
}

const AttendanceContext = createContext<AttendanceContextValue | null>(null);

export interface AttendanceProviderProps extends AttendanceContextValue {
  readonly children: ReactNode;
}

export function AttendanceProvider({
  publicKeyService,
  publicKeysLocalStore,
  children,
}: AttendanceProviderProps) {
  const value = useMemo<AttendanceContextValue>(
    () => ({ publicKeyService, publicKeysLocalStore }),
    [publicKeyService, publicKeysLocalStore],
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
