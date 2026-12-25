import type { SqliteMigration } from "@/shared/platform";

export const workshopsMigrationV1: SqliteMigration = {
  version: 1,
  async up(db) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS mobile_assigned_workshops (
        id TEXT NOT NULL,
        owner_user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        slug TEXT NOT NULL DEFAULT '',
        description TEXT,
        cover_image_url TEXT,
        location TEXT NOT NULL,
        starts_at TEXT NOT NULL,
        ends_at TEXT NOT NULL,
        timezone TEXT,
        status TEXT NOT NULL,
        organization_name TEXT NOT NULL,
        assigned_at TEXT NOT NULL,
        last_synced_at TEXT NOT NULL,
        PRIMARY KEY (owner_user_id, id)
      );
    `);
    await db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_assigned_workshops_owner_starts
      ON mobile_assigned_workshops (owner_user_id, starts_at ASC, id ASC);
    `);
  },
};
