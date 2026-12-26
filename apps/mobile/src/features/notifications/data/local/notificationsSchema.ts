import type { SqliteMigration } from "@/shared/platform";

export const notificationsCacheMigrationV5: SqliteMigration = {
  version: 5,
  async up(db) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS mobile_notifications (
        id TEXT NOT NULL,
        owner_user_id TEXT NOT NULL,
        event_key TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        is_read INTEGER NOT NULL DEFAULT 0,
        read_at TEXT NULL,
        action_url TEXT NULL,
        created_at TEXT NOT NULL,
        last_synced_at TEXT NOT NULL,
        PRIMARY KEY (owner_user_id, id)
      );
      CREATE INDEX IF NOT EXISTS idx_mobile_notifications_owner_created
        ON mobile_notifications (owner_user_id, created_at DESC, id DESC);
      CREATE TABLE IF NOT EXISTS mobile_notification_meta (
        owner_user_id TEXT PRIMARY KEY NOT NULL,
        unread_count INTEGER NOT NULL DEFAULT 0,
        last_synced_at TEXT NOT NULL
      );
    `);
  },
};
