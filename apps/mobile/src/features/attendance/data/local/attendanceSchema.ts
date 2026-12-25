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
