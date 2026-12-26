import type { DatabaseExecutor, SqliteRunResult } from "@/shared/platform";
import {
  appDatabaseMigrations,
  initializeAppDatabase,
} from "./databaseMigrations";

function createFakeDb(initialVersion: number): DatabaseExecutor & {
  executedSql: string[];
  userVersion: number;
} {
  const executedSql: string[] = [];
  let userVersion = initialVersion;

  return {
    executedSql,
    get userVersion() {
      return userVersion;
    },
    async execAsync(source: string) {
      executedSql.push(source);
      const match = /PRAGMA\s+user_version\s*=\s*(\d+)/i.exec(source);
      if (match) {
        userVersion = Number(match[1]);
      }
    },
    async getFirstAsync<T>(source: string) {
      if (source.includes("PRAGMA user_version")) {
        return { user_version: userVersion } as T;
      }
      return null;
    },
    async getAllAsync<T>() {
      return [] as T[];
    },
    async runAsync(): Promise<SqliteRunResult> {
      return { changes: 0, lastInsertRowId: 0 };
    },
    async withTransactionAsync(task: () => Promise<void>) {
      await task();
    },
  };
}

describe("initializeAppDatabase", () => {
  it("runs v1, v2, v3, v4 and v5 migrations in order on a fresh database", async () => {
    const db = createFakeDb(0);
    await initializeAppDatabase(async () => db, appDatabaseMigrations);

    expect(db.userVersion).toBe(5);
    expect(
      db.executedSql.some((sql) => sql.includes("mobile_assigned_workshops")),
    ).toBe(true);
    expect(
      db.executedSql.some((sql) => sql.includes("mobile_public_keys")),
    ).toBe(true);
    expect(
      db.executedSql.some((sql) => sql.includes("mobile_sync_queue")),
    ).toBe(true);
    expect(
      db.executedSql.some((sql) => sql.includes("mobile_attendance_summaries")),
    ).toBe(true);
    expect(
      db.executedSql.some((sql) => sql.includes("mobile_notifications")),
    ).toBe(true);
    expect(
      db.executedSql.some((sql) => sql.includes("mobile_notification_meta")),
    ).toBe(true);
  });

  it("upgrades an existing v4 database to v5 without re-running v1 through v4", async () => {
    const db = createFakeDb(4);
    await initializeAppDatabase(async () => db, appDatabaseMigrations);

    expect(db.userVersion).toBe(5);
    expect(
      db.executedSql.some((sql) => sql.includes("mobile_assigned_workshops")),
    ).toBe(false);
    expect(
      db.executedSql.some((sql) => sql.includes("mobile_public_keys")),
    ).toBe(false);
    expect(
      db.executedSql.some((sql) => sql.includes("mobile_sync_queue")),
    ).toBe(false);
    expect(
      db.executedSql.some((sql) => sql.includes("mobile_attendance_summaries")),
    ).toBe(false);
    expect(
      db.executedSql.some((sql) => sql.includes("mobile_notifications")),
    ).toBe(true);
  });

  it("is idempotent when already at v5", async () => {
    const db = createFakeDb(5);
    await initializeAppDatabase(async () => db, appDatabaseMigrations);

    expect(db.userVersion).toBe(5);
    expect(db.executedSql).toHaveLength(0);
  });
});
