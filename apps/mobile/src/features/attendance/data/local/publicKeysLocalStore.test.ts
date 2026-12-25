import type { DatabaseExecutor, SqliteRunResult } from "@/shared/platform";
import { createPublicKeysLocalStore } from "./publicKeysLocalStore";

function createInMemoryExecutor(): DatabaseExecutor & {
  rows: Map<
    string,
    { key_id: string; public_key_pem: string; issued_at: string }
  >;
  userVersion: number;
} {
  const rows = new Map<
    string,
    { key_id: string; public_key_pem: string; issued_at: string }
  >();
  let userVersion = 0;

  return {
    rows,
    get userVersion() {
      return userVersion;
    },
    async execAsync(source: string) {
      const match = /PRAGMA\s+user_version\s*=\s*(\d+)/i.exec(source);
      if (match) {
        userVersion = Number(match[1]);
      }
    },
    async getFirstAsync<T>(source: string, ...params: unknown[]) {
      if (source.includes("PRAGMA user_version")) {
        return { user_version: userVersion } as T;
      }
      if (source.includes("WHERE key_id = ?")) {
        const keyId = String(params[0]);
        return (rows.get(keyId) ?? null) as T | null;
      }
      if (source.includes("ORDER BY issued_at DESC LIMIT 1")) {
        const sorted = [...rows.values()].sort((a, b) =>
          b.issued_at.localeCompare(a.issued_at),
        );
        return (sorted[0] ?? null) as T | null;
      }
      return null;
    },
    async getAllAsync<T>() {
      return [...rows.values()] as T[];
    },
    async runAsync(
      source: string,
      ...params: unknown[]
    ): Promise<SqliteRunResult> {
      if (source.includes("INSERT OR REPLACE INTO mobile_public_keys")) {
        const key_id = String(params[0]);
        const public_key_pem = String(params[1]);
        const issued_at = String(params[2]);
        rows.set(key_id, { key_id, public_key_pem, issued_at });
        return { changes: 1, lastInsertRowId: rows.size };
      }
      return { changes: 0, lastInsertRowId: 0 };
    },
    async withTransactionAsync(task: () => Promise<void>) {
      await task();
    },
  };
}

describe("createPublicKeysLocalStore", () => {
  const keyV1 = {
    keyId: "key-v1",
    publicKeyPem:
      "-----BEGIN PUBLIC KEY-----\nKEY_V1\n-----END PUBLIC KEY-----",
    issuedAt: "2026-12-24T09:00:00Z",
  };
  const keyV2 = {
    keyId: "key-v2",
    publicKeyPem:
      "-----BEGIN PUBLIC KEY-----\nKEY_V2\n-----END PUBLIC KEY-----",
    issuedAt: "2026-12-25T09:00:00Z",
  };

  it("saves keys and returns the most recently issued key as active", async () => {
    const db = createInMemoryExecutor();
    const store = createPublicKeysLocalStore(async () => db);

    expect(await store.getActivePublicKey()).toBeNull();

    await store.savePublicKey(keyV1);
    await store.savePublicKey(keyV2);

    expect(db.userVersion).toBe(2);
    expect(await store.getActivePublicKey()).toEqual(keyV2);
  });

  it("retains historical keys keyed by keyId across key rotation", async () => {
    const db = createInMemoryExecutor();
    const store = createPublicKeysLocalStore(async () => db);

    await store.savePublicKey(keyV1);
    await store.savePublicKey(keyV2);

    expect(await store.getPublicKeyById("key-v1")).toEqual(keyV1);
    expect(await store.getPublicKeyById("key-v2")).toEqual(keyV2);
    expect(await store.getPublicKeyById("missing")).toBeNull();
  });
});
