import { runMigrations, type DatabaseExecutor } from "@/shared/platform";
import type {
  NotificationFilter,
  NotificationItem,
  NotificationPayload,
} from "../../model/notificationTypes";
import { notificationsCacheMigrationV5 } from "./notificationsSchema";

export interface CachedNotificationsResult {
  readonly items: readonly NotificationItem[];
  readonly unreadCount: number;
  readonly lastSyncedAt: string | null;
}

export interface NotificationsLocalStore {
  replaceSnapshot(
    ownerUserId: string,
    items: readonly NotificationItem[],
    unreadCount: number,
    syncedAt: string,
  ): Promise<void>;
  upsertItems(
    ownerUserId: string,
    items: readonly NotificationItem[],
    unreadCount: number,
    syncedAt: string,
  ): Promise<void>;
  saveUnreadCount(
    ownerUserId: string,
    unreadCount: number,
    syncedAt: string,
  ): Promise<void>;
  getUnreadCount(ownerUserId: string): Promise<number>;
  listCached(
    ownerUserId: string,
    filter: NotificationFilter,
  ): Promise<CachedNotificationsResult>;
  markRead(
    ownerUserId: string,
    notificationId: string,
    readAt: string,
    unreadCount: number,
  ): Promise<void>;
  markAllRead(ownerUserId: string, readAt: string): Promise<void>;
}

interface NotificationRow {
  readonly id: string;
  readonly owner_user_id: string;
  readonly event_key: string;
  readonly payload_json: string;
  readonly is_read: number;
  readonly read_at: string | null;
  readonly action_url: string | null;
  readonly created_at: string;
  readonly last_synced_at: string;
}

interface NotificationMetaRow {
  readonly owner_user_id: string;
  readonly unread_count: number;
  readonly last_synced_at: string;
}

function parsePayload(raw: string): NotificationPayload {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as NotificationPayload;
    }
    return {};
  } catch {
    return {};
  }
}

function mapRow(row: NotificationRow): NotificationItem {
  return {
    id: row.id,
    eventKey: row.event_key,
    payload: parsePayload(row.payload_json),
    isRead: row.is_read === 1,
    createdAt: row.created_at,
    ...(row.read_at !== null ? { readAt: row.read_at } : {}),
    ...(row.action_url !== null ? { actionUrl: row.action_url } : {}),
  };
}

export function createNotificationsLocalStore(
  getDb: () => Promise<DatabaseExecutor>,
): NotificationsLocalStore {
  let migrated = false;

  async function ensureDb(): Promise<DatabaseExecutor> {
    const db = await getDb();
    if (!migrated) {
      await runMigrations(db, [notificationsCacheMigrationV5]);
      migrated = true;
    }
    return db;
  }

  async function insertItem(
    db: DatabaseExecutor,
    ownerUserId: string,
    item: NotificationItem,
    syncedAt: string,
  ): Promise<void> {
    await db.runAsync(
      `INSERT OR REPLACE INTO mobile_notifications (
        id, owner_user_id, event_key, payload_json, is_read,
        read_at, action_url, created_at, last_synced_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      item.id,
      ownerUserId,
      item.eventKey,
      JSON.stringify(item.payload),
      item.isRead ? 1 : 0,
      item.readAt ?? null,
      item.actionUrl ?? null,
      item.createdAt,
      syncedAt,
    );
  }

  async function upsertMeta(
    db: DatabaseExecutor,
    ownerUserId: string,
    unreadCount: number,
    syncedAt: string,
  ): Promise<void> {
    await db.runAsync(
      `INSERT OR REPLACE INTO mobile_notification_meta (
        owner_user_id, unread_count, last_synced_at
      ) VALUES (?, ?, ?)`,
      ownerUserId,
      unreadCount,
      syncedAt,
    );
  }

  return {
    async replaceSnapshot(ownerUserId, items, unreadCount, syncedAt) {
      const db = await ensureDb();
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          "DELETE FROM mobile_notifications WHERE owner_user_id = ?",
          ownerUserId,
        );
        for (const item of items) {
          await insertItem(db, ownerUserId, item, syncedAt);
        }
        await upsertMeta(db, ownerUserId, unreadCount, syncedAt);
      });
    },

    async upsertItems(ownerUserId, items, unreadCount, syncedAt) {
      const db = await ensureDb();
      await db.withTransactionAsync(async () => {
        for (const item of items) {
          await insertItem(db, ownerUserId, item, syncedAt);
        }
        await upsertMeta(db, ownerUserId, unreadCount, syncedAt);
      });
    },

    async saveUnreadCount(ownerUserId, unreadCount, syncedAt) {
      const db = await ensureDb();
      await upsertMeta(db, ownerUserId, unreadCount, syncedAt);
    },

    async getUnreadCount(ownerUserId) {
      const db = await ensureDb();
      const row = await db.getFirstAsync<NotificationMetaRow>(
        "SELECT owner_user_id, unread_count, last_synced_at FROM mobile_notification_meta WHERE owner_user_id = ? LIMIT 1",
        ownerUserId,
      );
      return row?.unread_count ?? 0;
    },

    async listCached(ownerUserId, filter) {
      const db = await ensureDb();
      const whereClause =
        filter === "unread"
          ? "WHERE owner_user_id = ? AND is_read = 0"
          : "WHERE owner_user_id = ?";
      const rows = await db.getAllAsync<NotificationRow>(
        `SELECT * FROM mobile_notifications ${whereClause} ORDER BY created_at DESC, id DESC`,
        ownerUserId,
      );
      const metaRow = await db.getFirstAsync<NotificationMetaRow>(
        "SELECT owner_user_id, unread_count, last_synced_at FROM mobile_notification_meta WHERE owner_user_id = ? LIMIT 1",
        ownerUserId,
      );
      return {
        items: rows.map(mapRow),
        unreadCount: metaRow?.unread_count ?? 0,
        lastSyncedAt: metaRow?.last_synced_at ?? null,
      };
    },

    async markRead(ownerUserId, notificationId, readAt, unreadCount) {
      const db = await ensureDb();
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          "UPDATE mobile_notifications SET is_read = 1, read_at = ? WHERE owner_user_id = ? AND id = ?",
          readAt,
          ownerUserId,
          notificationId,
        );
        await upsertMeta(db, ownerUserId, unreadCount, readAt);
      });
    },

    async markAllRead(ownerUserId, readAt) {
      const db = await ensureDb();
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          "UPDATE mobile_notifications SET is_read = 1, read_at = ? WHERE owner_user_id = ? AND is_read = 0",
          readAt,
          ownerUserId,
        );
        await upsertMeta(db, ownerUserId, 0, readAt);
      });
    },
  };
}
