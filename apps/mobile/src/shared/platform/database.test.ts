import {
  runMigrations,
  serializeTransactions,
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

describe("serializeTransactions", () => {
  it("runs concurrent withTransactionAsync calls sequentially without overlap", async () => {
    let active = 0;
    let maxConcurrent = 0;
    const order: string[] = [];

    const fake: DatabaseExecutor = {
      async execAsync() {},
      async getFirstAsync() {
        return null;
      },
      async getAllAsync() {
        return [];
      },
      async runAsync() {
        return { changes: 0, lastInsertRowId: 0 };
      },
      async withTransactionAsync(task) {
        active += 1;
        maxConcurrent = Math.max(maxConcurrent, active);
        if (active > 1) {
          throw new Error("cannot commit - no transaction is active");
        }
        try {
          await task();
        } finally {
          active -= 1;
        }
      },
    };

    const db = serializeTransactions(fake);

    await Promise.all([
      db.withTransactionAsync(async () => {
        order.push("start-1");
        await new Promise((resolve) => setTimeout(resolve, 20));
        order.push("end-1");
      }),
      db.withTransactionAsync(async () => {
        order.push("start-2");
        await new Promise((resolve) => setTimeout(resolve, 5));
        order.push("end-2");
      }),
    ]);

    expect(maxConcurrent).toBe(1);
    expect(order).toEqual(["start-1", "end-1", "start-2", "end-2"]);
  });

  it("releases the queue lock even when a transaction throws", async () => {
    const fake = createFakeDb(0);
    const db = serializeTransactions(fake.db);

    await expect(
      db.withTransactionAsync(async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");

    let ran = false;
    await db.withTransactionAsync(async () => {
      ran = true;
    });
    expect(ran).toBe(true);
  });
});
