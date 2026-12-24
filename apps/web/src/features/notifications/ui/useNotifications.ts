import { createContext, useContext } from "react";
import type { SseStreamState } from "@/shared/transport/sse";
import type {
  MarkAllReadResult,
  MarkNotificationReadResult,
} from "../model/notification";
import type {
  NotificationResult,
  NotificationService,
} from "../services/notificationContract";

export interface NotificationReadSyncEvent {
  id: string | null;
  all: boolean;
  unreadCount: number;
  readAt: string | null;
  seq: number;
}

export interface NotificationsContextValue {
  unreadCount: number;
  setUnreadCount: (count: number) => void;
  streamState: SseStreamState;
  lastReadEvent: NotificationReadSyncEvent | null;
  readIds: ReadonlySet<string>;
  allReadAt: string | null;
  newEventSeq: number;
  refreshUnreadCount: () => Promise<void>;
  markAsRead: (
    id: string,
  ) => Promise<NotificationResult<MarkNotificationReadResult> | null>;
  markAllAsRead: () => Promise<NotificationResult<MarkAllReadResult> | null>;
  service: NotificationService | null;
}

export const NotificationsContext =
  createContext<NotificationsContextValue | null>(null);

const FALLBACK_CONTEXT: NotificationsContextValue = {
  unreadCount: 0,
  setUnreadCount: () => {},
  streamState: "manual",
  lastReadEvent: null,
  readIds: new Set<string>(),
  allReadAt: null,
  newEventSeq: 0,
  refreshUnreadCount: async () => {},
  markAsRead: async () => null,
  markAllAsRead: async () => null,
  service: null,
};

export function useNotifications(): NotificationsContextValue {
  return useContext(NotificationsContext) ?? FALLBACK_CONTEXT;
}
