export type NotificationFilter = "all" | "unread";

export type NotificationPayload = Readonly<Record<string, unknown>>;

export interface NotificationItem {
  readonly id: string;
  readonly eventKey: string;
  readonly payload: NotificationPayload;
  readonly isRead: boolean;
  readonly readAt?: string;
  readonly actionUrl?: string;
  readonly createdAt: string;
}

export interface NotificationsCursor {
  readonly nextCursor?: string;
  readonly hasMore: boolean;
}

export interface NotificationsPage {
  readonly items: readonly NotificationItem[];
  readonly unreadCount: number;
  readonly cursor: NotificationsCursor;
}

export interface NotificationsQuery {
  readonly cursor?: string;
  readonly size?: number;
  readonly isRead?: boolean;
}

export interface NotificationReadResult {
  readonly notification: NotificationItem;
  readonly unreadCount: number;
}

export interface MarkAllReadResult {
  readonly updatedCount: number;
  readonly unreadCount: number;
}

export interface UnreadCountResult {
  readonly unreadCount: number;
}

export interface NotificationNewEvent {
  readonly id: string;
  readonly title: string;
  readonly type: string;
  readonly linkUrl?: string;
  readonly createdAt: string;
}

export interface NotificationReadEvent {
  readonly id?: string;
  readonly all: boolean;
  readonly unreadCount: number;
  readonly readAt: string;
}
