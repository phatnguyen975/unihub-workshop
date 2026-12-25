import {
  runMigrations,
  type DatabaseExecutor,
  type SqliteMigration,
} from "./database";

function createFakeDb(initialVersion = 0) {
  let userVersion = initialVersion;
  const statements: string[] = [];

  const db: DatabaseExecutor = {
    async execAsync(sql: string) {
      statements.push(sql);
      const match = /PRAGMA\s+user_version\s*=\s*(\d+)/i.exec(sql);
      if (match) {
        userVersion = Number.parseInt(match[1], 10);
      }
    },
    async getFirstAsync<T>(sql: string) {
      if (/PRAGMA\s+user_version/i.test(sql)) {
        return { user_version: userVersion } as T;
      }
      return null;
    },
    async getAllAsync<T>() {
      return [] as T[];
    },
    async runAsync(sql: string) {
      statements.push(sql);
      return { changes: 0, lastInsertRowId: 0 };
    },
    async withTransactionAsync(task: () => Promise<void>) {
      await task();
    },
  };

  return {
    db,
    getVersion: () => userVersion,
    statements,
  };
}

describe("runMigrations", () => {
  it("applies pending migrations in ascending version order", async () => {
    const fake = createFakeDb(0);
    const migrations: SqliteMigration[] = [
      {
        version: 2,
        async up(db) {
          await db.execAsync("CREATE TABLE second (id TEXT PRIMARY KEY);");
        },
      },
      {
        version: 1,
        async up(db) {
          await db.execAsync("CREATE TABLE first (id TEXT PRIMARY KEY);");
        },
      },
    ];

    const finalVersion = await runMigrations(fake.db, migrations);

    expect(finalVersion).toBe(2);
    expect(fake.getVersion()).toBe(2);
    expect(fake.statements).toEqual([
      "CREATE TABLE first (id TEXT PRIMARY KEY);",
      "PRAGMA user_version = 1;",
      "CREATE TABLE second (id TEXT PRIMARY KEY);",
      "PRAGMA user_version = 2;",
    ]);
  });

  it("skips migrations already applied", async () => {
    const fake = createFakeDb(1);
    const migrations: SqliteMigration[] = [
      {
        version: 1,
        async up(db) {
          await db.execAsync("CREATE TABLE first (id TEXT PRIMARY KEY);");
        },
      },
      {
        version: 2,
        async up(db) {
          await db.execAsync("CREATE TABLE second (id TEXT PRIMARY KEY);");
        },
      },
    ];

    const finalVersion = await runMigrations(fake.db, migrations);

    expect(finalVersion).toBe(2);
    expect(fake.statements).toEqual([
      "CREATE TABLE second (id TEXT PRIMARY KEY);",
      "PRAGMA user_version = 2;",
    ]);
  });
});
