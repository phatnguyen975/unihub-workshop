export type NotificationFilter = "all" | "unread";

export type NotificationCategory =
  | "workshop"
  | "registration"
  | "staff"
  | "account"
  | "file"
  | "system";

export interface NotificationItem {
  id: string;
  eventKey: string;
  payload: Record<string, unknown>;
  isRead: boolean;
  readAt?: string | null;
  actionUrl?: string | null;
  createdAt: string;
}

export interface NotificationCursor {
  nextCursor?: string | null;
  hasMore: boolean;
}

export interface NotificationPage {
  items: NotificationItem[];
  unreadCount: number;
  cursor: NotificationCursor;
}

export interface MarkNotificationReadResult {
  notification: NotificationItem;
  unreadCount: number;
}

export interface MarkAllReadResult {
  updatedCount: number;
  unreadCount: number;
}

export type NotificationErrorKind =
  | "bad-request"
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "rate-limited"
  | "unavailable"
  | "offline";

export interface NotificationFailure {
  kind: NotificationErrorKind;
  message?: string;
  retryAfterSeconds?: number | null;
}

export function formatUnreadBadge(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  if (count > 99) return "99+";
  return String(Math.floor(count));
}
