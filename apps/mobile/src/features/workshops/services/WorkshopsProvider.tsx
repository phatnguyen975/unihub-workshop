import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { WorkshopsLocalStore } from "../data/local";
import type { WorkshopsService } from "./workshopsService";

export interface WorkshopsContextValue {
  readonly workshopsService: WorkshopsService;
  readonly localStore: WorkshopsLocalStore;
}

const WorkshopsContext = createContext<WorkshopsContextValue | null>(null);

export interface WorkshopsProviderProps {
  readonly workshopsService: WorkshopsService;
  readonly localStore: WorkshopsLocalStore;
  readonly children: ReactNode;
}

export function WorkshopsProvider({
  workshopsService,
  localStore,
  children,
}: WorkshopsProviderProps) {
  const value = useMemo<WorkshopsContextValue>(
    () => ({ workshopsService, localStore }),
    [localStore, workshopsService],
  );

  return (
    <WorkshopsContext.Provider value={value}>
      {children}
    </WorkshopsContext.Provider>
  );
}

export function useWorkshopsServices(): WorkshopsContextValue {
  const ctx = useContext(WorkshopsContext);
  if (!ctx) {
    throw new Error(
      "useWorkshopsServices must be used within WorkshopsProvider",
    );
  }
  return ctx;
}
