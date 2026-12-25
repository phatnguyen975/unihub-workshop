import { runMigrations, type DatabaseExecutor } from "@/shared/platform";
import type { PublicKeyRecord } from "../../model/publicKeyTypes";
import { attendancePublicKeysMigrationV2 } from "./attendanceSchema";

interface PublicKeyRow {
  readonly key_id: string;
  readonly public_key_pem: string;
  readonly issued_at: string;
}

export interface PublicKeysLocalStore {
  savePublicKey(record: PublicKeyRecord): Promise<void>;
  getActivePublicKey(): Promise<PublicKeyRecord | null>;
  getPublicKeyById(keyId: string): Promise<PublicKeyRecord | null>;
  listPublicKeys(): Promise<readonly PublicKeyRecord[]>;
}

function mapRow(row: PublicKeyRow): PublicKeyRecord {
  return {
    keyId: row.key_id,
    publicKeyPem: row.public_key_pem,
    issuedAt: row.issued_at,
  };
}

export function createPublicKeysLocalStore(
  getDb: () => Promise<DatabaseExecutor>,
): PublicKeysLocalStore {
  let migrated = false;

  async function ensureDb(): Promise<DatabaseExecutor> {
    const db = await getDb();
    if (!migrated) {
      await runMigrations(db, [attendancePublicKeysMigrationV2]);
      migrated = true;
    }
    return db;
  }

  return {
    async savePublicKey(record) {
      const db = await ensureDb();
      await db.runAsync(
        `INSERT OR REPLACE INTO mobile_public_keys (
          key_id, public_key_pem, issued_at
        ) VALUES (?, ?, ?)`,
        record.keyId,
        record.publicKeyPem,
        record.issuedAt,
      );
    },

    async getActivePublicKey() {
      const db = await ensureDb();
      const row = await db.getFirstAsync<PublicKeyRow>(
        `SELECT key_id, public_key_pem, issued_at
         FROM mobile_public_keys
         ORDER BY issued_at DESC LIMIT 1`,
      );
      return row ? mapRow(row) : null;
    },

    async getPublicKeyById(keyId) {
      const db = await ensureDb();
      const row = await db.getFirstAsync<PublicKeyRow>(
        `SELECT key_id, public_key_pem, issued_at
         FROM mobile_public_keys
         WHERE key_id = ?`,
        keyId,
      );
      return row ? mapRow(row) : null;
    },

    async listPublicKeys() {
      const db = await ensureDb();
      const rows = await db.getAllAsync<PublicKeyRow>(
        `SELECT key_id, public_key_pem, issued_at
         FROM mobile_public_keys
         ORDER BY issued_at DESC`,
      );
      return rows.map(mapRow);
    },
  };
}
