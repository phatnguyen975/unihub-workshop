import type { SseConnectionState } from "@/shared/transport";
import type {
  MarkAllReadResult,
  NotificationNewEvent,
  NotificationReadEvent,
  NotificationReadResult,
  NotificationsPage,
  NotificationsQuery,
  UnreadCountResult,
} from "../model/notificationTypes";

export interface NotificationsService {
  list(query: NotificationsQuery): Promise<NotificationsPage>;
  getUnreadCount(): Promise<UnreadCountResult>;
  markRead(notificationId: string): Promise<NotificationReadResult>;
  markAllRead(): Promise<MarkAllReadResult>;
}

export interface NotificationsStreamHandlers {
  readonly onNotificationNew?: (event: NotificationNewEvent) => void;
  readonly onNotificationRead?: (event: NotificationReadEvent) => void;
  readonly onConnectionStateChange?: (state: SseConnectionState) => void;
  readonly onUnauthorized?: () => void;
}

export interface NotificationsStreamService {
  subscribe(handlers: NotificationsStreamHandlers): () => void;
}
