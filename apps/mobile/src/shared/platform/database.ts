import * as SQLite from "expo-sqlite";

export type SqliteBindValue = string | number | null | Uint8Array;

export interface SqliteRunResult {
  readonly changes: number;
  readonly lastInsertRowId: number;
}

export interface DatabaseExecutor {
  execAsync(source: string): Promise<void>;
  getFirstAsync<T>(
    source: string,
    ...params: SqliteBindValue[]
  ): Promise<T | null>;
  getAllAsync<T>(source: string, ...params: SqliteBindValue[]): Promise<T[]>;
  runAsync(
    source: string,
    ...params: SqliteBindValue[]
  ): Promise<SqliteRunResult>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export interface SqliteMigration {
  readonly version: number;
  up(db: DatabaseExecutor): Promise<void>;
}

const DEFAULT_DATABASE_NAME = "unihub_mobile.db";

let cachedDbPromise: Promise<DatabaseExecutor> | null = null;

/**
 * Serializes `withTransactionAsync` calls on a shared SQLite connection so
 * concurrent callers (e.g. REST response + SSE event updating local cache)
 * cannot interleave BEGIN/COMMIT statements and trigger
 * "cannot commit - no transaction is active".
 */
export function serializeTransactions(db: DatabaseExecutor): DatabaseExecutor {
  let txQueue: Promise<void> = Promise.resolve();

  return {
    execAsync: (source) => db.execAsync(source),
    getFirstAsync: (source, ...params) => db.getFirstAsync(source, ...params),
    getAllAsync: (source, ...params) => db.getAllAsync(source, ...params),
    runAsync: (source, ...params) => db.runAsync(source, ...params),
    withTransactionAsync(task: () => Promise<void>): Promise<void> {
      const next = txQueue.then(() => db.withTransactionAsync(task));
      txQueue = next.catch(() => undefined);
      return next;
    },
  };
}

export function getAppDatabase(
  databaseName: string = DEFAULT_DATABASE_NAME,
): Promise<DatabaseExecutor> {
  if (!cachedDbPromise) {
    cachedDbPromise = SQLite.openDatabaseAsync(databaseName).then((rawDb) =>
      serializeTransactions(rawDb),
    );
  }
  return cachedDbPromise;
}

export async function runMigrations(
  db: DatabaseExecutor,
  migrations: readonly SqliteMigration[],
): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version;",
  );
  let currentVersion = row?.user_version ?? 0;

  const sorted = [...migrations].sort((a, b) => a.version - b.version);

  for (const migration of sorted) {
    if (migration.version <= currentVersion) {
      continue;
    }
    await db.withTransactionAsync(async () => {
      await migration.up(db);
      await db.execAsync(`PRAGMA user_version = ${migration.version};`);
    });
    currentVersion = migration.version;
  }

  return currentVersion;
}
