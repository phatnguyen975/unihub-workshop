import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { NotificationsLocalStore } from "../data/local/notificationsLocalStore";
import type {
  NotificationsService,
  NotificationsStreamService,
} from "./notificationsService";

export interface NotificationsContextValue {
  readonly notificationsService: NotificationsService;
  readonly notificationsLocalStore: NotificationsLocalStore;
  readonly notificationsStreamService: NotificationsStreamService;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(
  null,
);

export interface NotificationsProviderProps {
  readonly notificationsService: NotificationsService;
  readonly notificationsLocalStore: NotificationsLocalStore;
  readonly notificationsStreamService: NotificationsStreamService;
  readonly children: ReactNode;
}

export function NotificationsProvider({
  notificationsService,
  notificationsLocalStore,
  notificationsStreamService,
  children,
}: NotificationsProviderProps) {
  const value = useMemo<NotificationsContextValue>(
    () => ({
      notificationsService,
      notificationsLocalStore,
      notificationsStreamService,
    }),
    [notificationsService, notificationsLocalStore, notificationsStreamService],
  );

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotificationsServices(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext);
  if (!ctx) {
    throw new Error(
      "useNotificationsServices must be used inside NotificationsProvider",
    );
  }
  return ctx;
}
