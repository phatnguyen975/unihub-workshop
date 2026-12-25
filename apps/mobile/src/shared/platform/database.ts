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

let cachedDbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getAppDatabase(
  databaseName: string = DEFAULT_DATABASE_NAME,
): Promise<SQLite.SQLiteDatabase> {
  if (!cachedDbPromise) {
    cachedDbPromise = SQLite.openDatabaseAsync(databaseName);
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
