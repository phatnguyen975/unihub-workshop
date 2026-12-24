import type {
  MarkAllReadResult,
  MarkNotificationReadResult,
  NotificationFailure,
  NotificationFilter,
  NotificationPage,
} from "../model/notification";

export type NotificationResult<T> =
  | { kind: "ok"; data: T }
  | { kind: "error"; error: NotificationFailure };

export interface ListNotificationsParams {
  filter?: NotificationFilter;
  cursor?: string;
  size?: number;
}

export interface NotificationService {
  getUnreadCount(signal?: AbortSignal): Promise<NotificationResult<number>>;
  listNotifications(
    params?: ListNotificationsParams,
    signal?: AbortSignal,
  ): Promise<NotificationResult<NotificationPage>>;
  markAsRead(
    id: string,
    signal?: AbortSignal,
  ): Promise<NotificationResult<MarkNotificationReadResult>>;
  markAllAsRead(
    signal?: AbortSignal,
  ): Promise<NotificationResult<MarkAllReadResult>>;
}
