import type { SqliteMigration } from "@/shared/platform";

export const attendancePublicKeysMigrationV2: SqliteMigration = {
  version: 2,
  async up(db) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS mobile_public_keys (
        key_id TEXT PRIMARY KEY NOT NULL,
        public_key_pem TEXT NOT NULL,
        issued_at TEXT NOT NULL
      );
    `);
  },
};

export const attendanceSyncQueueMigrationV3: SqliteMigration = {
  version: 3,
  async up(db) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS mobile_sync_queue (
        sync_id TEXT PRIMARY KEY NOT NULL,
        owner_user_id TEXT NOT NULL,
        workshop_id TEXT NOT NULL,
        registration_id TEXT NOT NULL,
        scanned_at TEXT NOT NULL,
        sync_status TEXT NOT NULL,
        UNIQUE (owner_user_id, workshop_id, registration_id)
      );
      CREATE INDEX IF NOT EXISTS idx_sync_queue_owner_workshop_status
        ON mobile_sync_queue (owner_user_id, workshop_id, sync_status);
    `);
  },
};

export const attendanceSummaryCacheMigrationV4: SqliteMigration = {
  version: 4,
  async up(db) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS mobile_attendance_summaries (
        owner_user_id TEXT NOT NULL,
        workshop_id TEXT NOT NULL,
        capacity INTEGER NOT NULL,
        confirmed_count INTEGER NOT NULL,
        checked_in_count INTEGER NOT NULL,
        check_in_percentage REAL NOT NULL,
        recent_scans_json TEXT NOT NULL,
        fetched_at TEXT NOT NULL,
        PRIMARY KEY (owner_user_id, workshop_id)
      );
    `);
  },
};
